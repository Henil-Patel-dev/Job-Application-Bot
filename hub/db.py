"""Core SQLite storage (WAL), state machine, dedup/source merge, and memory provenance."""
from __future__ import annotations

import hashlib
import json
import os
import re
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

ROOT = Path(__file__).resolve().parent
DATA_DIR = ROOT / "data"
DB_PATH = Path(os.environ.get("APPJ_DB_PATH", str(DATA_DIR / "jobs.db")))

VALID_STATUSES = {
    "RECEIVED",
    "EXTRACTED",
    "VERIFIED",
    "RANKED",
    "AWAITING_APPROVAL",
    "APPROVED",
    "REJECTED",
    "INELIGIBLE",
    "EXPIRED",
    "APPLICATION_PREPARATION",
    "WAITING_FOR_INFO",
    "AWAITING_FINAL_REVIEW",
    "SUBMITTED",
    "CANCELLED",
    "FAILED",
}

SCHEMA = """
PRAGMA journal_mode=WAL;
PRAGMA foreign_keys=ON;

CREATE TABLE IF NOT EXISTS opportunities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dedup_key TEXT UNIQUE NOT NULL,
    company TEXT NOT NULL,
    role TEXT NOT NULL,
    description TEXT DEFAULT '',
    required_skills TEXT DEFAULT '',
    eligibility TEXT DEFAULT '',
    location TEXT DEFAULT '',
    work_mode TEXT DEFAULT 'unknown',
    compensation TEXT DEFAULT '',
    deadline TEXT DEFAULT '',
    official_url TEXT DEFAULT '',
    verification_status TEXT DEFAULT 'unverified',
    match_score INTEGER,
    match_label TEXT DEFAULT '',
    match_explanation TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'RECEIVED',
    decision_reason TEXT DEFAULT '',
    resume_variant TEXT DEFAULT 'fullstack',
    notes TEXT DEFAULT '',
    notified_at TEXT,
    first_discovered_at TEXT NOT NULL,
    last_verified_at TEXT
);

CREATE TABLE IF NOT EXISTS opportunity_sources (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
    source_channel TEXT NOT NULL,
    source_ref TEXT NOT NULL,
    raw_snippet TEXT DEFAULT '',
    received_at TEXT NOT NULL,
    UNIQUE(opportunity_id, source_channel, source_ref)
);

CREATE TABLE IF NOT EXISTS profile_facts (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    is_pii INTEGER NOT NULL DEFAULT 1,
    source TEXT NOT NULL CHECK(source IN ('resume', 'user_supplied', 'ai_inferred')),
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS answer_memory (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    question_norm TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL DEFAULT 'general',
    answer TEXT NOT NULL,
    source TEXT NOT NULL CHECK(source IN ('resume', 'user_supplied', 'ai_inferred')),
    approved INTEGER NOT NULL DEFAULT 0,
    reusable INTEGER NOT NULL DEFAULT 1,
    last_used_at TEXT,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS form_field_cache (
    ats_domain TEXT NOT NULL,
    field_key TEXT NOT NULL,
    css_selector TEXT NOT NULL,
    maps_to TEXT NOT NULL,
    success_count INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (ats_domain, field_key)
);

CREATE TABLE IF NOT EXISTS applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    opportunity_id INTEGER NOT NULL UNIQUE REFERENCES opportunities(id) ON DELETE CASCADE,
    resume_path TEXT DEFAULT '',
    filled_json TEXT DEFAULT '{}',
    uncertain_json TEXT DEFAULT '[]',
    screenshot_path TEXT DEFAULT '',
    report_path TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'APPLICATION_PREPARATION',
    submitted_at TEXT,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sync_state (
    source_name TEXT PRIMARY KEY,
    cursor TEXT DEFAULT '',
    health TEXT NOT NULL DEFAULT 'OK',
    last_error TEXT DEFAULT '',
    last_run_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS companies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    root_domain TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    source TEXT NOT NULL DEFAULT 'surat_it_db',
    company_type TEXT DEFAULT '',
    locality TEXT DEFAULT '',
    website_url TEXT DEFAULT '',
    linkedin_url TEXT DEFAULT '',
    generic_email TEXT DEFAULT '',
    tech_stack TEXT DEFAULT '',
    hiring_active INTEGER NOT NULL DEFAULT 0,
    mx_valid INTEGER NOT NULL DEFAULT 0,
    confidence_tier TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'ACTIVE',
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS outreach_drafts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL,
    opportunity_id INTEGER REFERENCES opportunities(id) ON DELETE SET NULL,
    channel TEXT NOT NULL DEFAULT 'email',
    recipient TEXT DEFAULT '',
    subject TEXT DEFAULT '',
    body TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'STAGED',
    dispatch_mode TEXT NOT NULL DEFAULT 'assisted',
    sent_at TEXT,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pinned_projects (
    project_key TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    github_url TEXT DEFAULT '',
    live_url TEXT DEFAULT '',
    tech_tags TEXT DEFAULT '',
    pinned_at TEXT NOT NULL
);
"""


def now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def load_env(env_path: Path | None = None) -> None:
    """Minimal .env loader (stdlib only). Existing env vars win."""
    path = env_path or (ROOT / ".env")
    if not path.exists():
        return
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def _migrate(conn: sqlite3.Connection) -> None:
    """Idempotent schema migrations for existing SQLite databases."""
    cols = {r[1] for r in conn.execute("PRAGMA table_info(opportunities)")}
    for name, col_def in [
        ("resume_variant", "TEXT DEFAULT 'fullstack'"),
        ("notes", "TEXT DEFAULT ''"),
        ("notified_at", "TEXT"),
    ]:
        if name not in cols:
            conn.execute(f"ALTER TABLE opportunities ADD COLUMN {name} {col_def}")
    conn.execute("CREATE INDEX IF NOT EXISTS idx_opp_status_score ON opportunities(status, match_score DESC)")
    conn.execute("CREATE INDEX IF NOT EXISTS idx_comp_hiring ON companies(source, hiring_active DESC)")
    conn.commit()


def import_surat_companies_db(conn: sqlite3.Connection, surat_db_path: Path) -> tuple[int, int]:
    """Idempotently fold surat_it.db target_accounts into unified companies table."""
    if not surat_db_path.exists():
        return 0, 0
    src = sqlite3.connect(str(surat_db_path))
    src.row_factory = sqlite3.Row
    rows = src.execute("SELECT * FROM target_accounts").fetchall()
    src.close()
    ts = now_iso()
    added = 0
    for r in rows:
        dom = re.sub(r"^https?://", "", str(r["root_domain"] or "")).strip().strip("/").lower()
        if not dom:
            continue
        raw_url = str(r["website_url"] or "").strip()
        url = f"https://{dom}" if (not raw_url or "google.com/goto" in raw_url or "google.com/url" in raw_url) else raw_url
        hiring = 1 if str(r["hiring_active"] or "").lower() in ("1", "true", "yes") else 0
        mx = 1 if str(r["mx_valid"] or "").lower() in ("1", "true", "yes") else 0
        cur = conn.execute(
            """
            INSERT INTO companies (
                root_domain, name, source, company_type, locality, website_url,
                linkedin_url, generic_email, tech_stack, hiring_active, mx_valid,
                confidence_tier, status, updated_at
            ) VALUES (?, ?, 'surat_it_db', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(root_domain) DO UPDATE SET
                name=excluded.name,
                company_type=excluded.company_type,
                locality=excluded.locality,
                website_url=excluded.website_url,
                linkedin_url=CASE WHEN excluded.linkedin_url != '' THEN excluded.linkedin_url ELSE companies.linkedin_url END,
                generic_email=CASE WHEN excluded.generic_email != '' THEN excluded.generic_email ELSE companies.generic_email END,
                tech_stack=excluded.tech_stack,
                hiring_active=excluded.hiring_active,
                mx_valid=excluded.mx_valid,
                confidence_tier=excluded.confidence_tier,
                status=excluded.status,
                updated_at=excluded.updated_at
            """,
            (
                dom,
                str(r["company_name"] or dom).strip()[:200],
                str(r["company_type"] or ""),
                str(r["locality"] or ""),
                url,
                str(r["linkedin_url"] or ""),
                str(r["generic_email"] or ""),
                str(r["tech_stack"] or ""),
                hiring,
                mx,
                str(r["confidence_tier"] or ""),
                str(r["status"] or "ACTIVE"),
                ts,
            ),
        )
        added += int(cur.rowcount == 1)
    conn.commit()
    return len(rows), added


def connect(db_path: Path | None = None) -> sqlite3.Connection:
    target = db_path or DB_PATH
    target.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(target), timeout=15)
    conn.row_factory = sqlite3.Row
    conn.executescript(SCHEMA)
    _migrate(conn)
    return conn


def resolve_resume_path(profile: dict[str, str], variant: str = "fullstack") -> str:
    """Resolve configured resume PDF relative to ROOT; fall back cleanly to fullstack/default."""
    candidates = []
    if variant == "fullstack_ai" and profile.get("resume_pdf_ai"):
        candidates.append(profile["resume_pdf_ai"])
    for key in ("resume_pdf",):
        if profile.get(key):
            candidates.append(profile[key])
    candidates.append("data/resumes/default_resume.pdf")
    for raw in candidates:
        p = Path(raw)
        if not p.is_absolute():
            p = ROOT / p
        if p.exists():
            return str(p)
    return ""


def canonical_url(url: str) -> str:
    if not url:
        return ""
    parts = urlsplit(url.strip())
    if not parts.scheme:
        return url.strip().lower()
    kept = [
        (k, v)
        for k, v in parse_qsl(parts.query)
        if not k.lower().startswith(("utm_", "ref", "gh_src", "source", "fbclid"))
    ]
    return urlunsplit((parts.scheme.lower(), parts.netloc.lower(), parts.path.rstrip("/"), urlencode(kept), ""))


def _norm_token(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (text or "").lower()).strip()


def make_dedup_key(company: str, role: str, url: str) -> str:
    clean_url = canonical_url(url)
    base = clean_url if clean_url else f"{_norm_token(company)}|{_norm_token(role)}"
    return hashlib.sha256(base.encode("utf-8")).hexdigest()[:24]


def upsert_opportunity(
    conn: sqlite3.Connection,
    *,
    company: str,
    role: str,
    source_channel: str,
    source_ref: str,
    official_url: str = "",
    description: str = "",
    required_skills: str = "",
    eligibility: str = "",
    location: str = "",
    work_mode: str = "unknown",
    compensation: str = "",
    deadline: str = "",
    verification_status: str = "unverified",
    raw_snippet: str = "",
) -> tuple[int, bool]:
    """Insert or merge duplicate opportunity while preserving all source references."""
    company = str(company or "")
    role = str(role or "")
    official_url = str(official_url or "")
    description = str(description or "")
    required_skills = str(required_skills or "")
    eligibility = str(eligibility or "")
    location = str(location or "")
    work_mode = str(work_mode or "unknown")
    compensation = str(compensation or "")
    deadline = str(deadline or "")
    raw_snippet = str(raw_snippet or "")
    ts = now_iso()
    clean_url = canonical_url(official_url)
    dedup_key = make_dedup_key(company, role, clean_url)
    row = conn.execute("SELECT id FROM opportunities WHERE dedup_key = ?", (dedup_key,)).fetchone()
    if row is None and company and role:
        # ponytail: exact normalized (company, role) fallback; add fuzzy match if dupes slip through.
        c_norm, r_norm = _norm_token(company), _norm_token(role)
        for cand in conn.execute("SELECT id, company, role FROM opportunities"):
            if _norm_token(cand["company"]) == c_norm and _norm_token(cand["role"]) == r_norm:
                row = cand
                break

    if row is None:
        cur = conn.execute(
            """
            INSERT INTO opportunities (
                dedup_key, company, role, description, required_skills, eligibility,
                location, work_mode, compensation, deadline, official_url,
                verification_status, status, first_discovered_at, last_verified_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'EXTRACTED', ?, ?)
            """,
            (
                dedup_key,
                company.strip()[:200],
                role.strip()[:200],
                description[:8000],
                required_skills[:1000],
                eligibility[:1000],
                location[:300],
                work_mode[:40],
                compensation[:200],
                deadline[:100],
                clean_url,
                verification_status,
                ts,
                ts if verification_status == "verified" else None,
            ),
        )
        opp_id, created = int(cur.lastrowid), True
    else:
        opp_id, created = int(row["id"]), False
        # Fill missing fields without overwriting existing evidence.
        conn.execute(
            """
            UPDATE opportunities SET
                description = CASE WHEN description = '' THEN ? ELSE description END,
                required_skills = CASE WHEN required_skills = '' THEN ? ELSE required_skills END,
                eligibility = CASE WHEN eligibility = '' THEN ? ELSE eligibility END,
                location = CASE WHEN location = '' THEN ? ELSE location END,
                compensation = CASE WHEN compensation = '' THEN ? ELSE compensation END,
                deadline = CASE WHEN deadline = '' THEN ? ELSE deadline END,
                official_url = CASE WHEN official_url = '' THEN ? ELSE official_url END
            WHERE id = ?
            """,
            (
                description[:8000],
                required_skills[:1000],
                eligibility[:1000],
                location[:300],
                compensation[:200],
                deadline[:100],
                clean_url,
                opp_id,
            ),
        )

    conn.execute(
        """
        INSERT OR IGNORE INTO opportunity_sources
            (opportunity_id, source_channel, source_ref, raw_snippet, received_at)
        VALUES (?, ?, ?, ?, ?)
        """,
        (opp_id, source_channel, str(source_ref)[:300], raw_snippet[:1500], ts),
    )
    conn.commit()
    return opp_id, created


def set_status(conn: sqlite3.Connection, opp_id: int, status: str, reason: str = "") -> None:
    if status not in VALID_STATUSES:
        raise ValueError(f"Invalid status: {status}")
    conn.execute(
        "UPDATE opportunities SET status = ?, decision_reason = ? WHERE id = ?",
        (status, reason[:500], opp_id),
    )
    conn.commit()


def set_sync_state(conn: sqlite3.Connection, source: str, cursor: str, health: str = "OK", error: str = "") -> None:
    conn.execute(
        """
        INSERT INTO sync_state (source_name, cursor, health, last_error, last_run_at)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(source_name) DO UPDATE SET
            cursor = excluded.cursor,
            health = excluded.health,
            last_error = excluded.last_error,
            last_run_at = excluded.last_run_at
        """,
        (source, cursor, health, error[:500], now_iso()),
    )
    conn.commit()


def get_sync_cursor(conn: sqlite3.Connection, source: str) -> str:
    row = conn.execute("SELECT cursor FROM sync_state WHERE source_name = ?", (source,)).fetchone()
    return row["cursor"] if row else ""


def load_profile_facts(conn: sqlite3.Connection) -> dict[str, str]:
    return {r["key"]: r["value"] for r in conn.execute("SELECT key, value FROM profile_facts")}


def load_public_profile(conn: sqlite3.Connection) -> dict[str, str]:
    """Only non-PII facts allowed to leave the Mac for free cloud AI APIs."""
    return {r["key"]: r["value"] for r in conn.execute("SELECT key, value FROM profile_facts WHERE is_pii = 0")}


def seed_profile_from_json(conn: sqlite3.Connection, path: Path) -> int:
    data = json.loads(path.read_text(encoding="utf-8"))
    facts = data.get("facts", {})
    ts = now_iso()
    count = 0
    for key, meta in facts.items():
        if isinstance(meta, dict):
            val, is_pii, src = str(meta["value"]), int(bool(meta.get("is_pii", True))), meta.get("source", "user_supplied")
        else:
            val, is_pii, src = str(meta), 1, "user_supplied"
        conn.execute(
            """
            INSERT INTO profile_facts (key, value, is_pii, source, updated_at)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(key) DO UPDATE SET
                value = excluded.value, is_pii = excluded.is_pii, source = excluded.source, updated_at = excluded.updated_at
            """,
            (key, val, is_pii, src, ts),
        )
        count += 1
    conn.commit()
    return count


def strip_html(text: str) -> str:
    """Strip script/style/tags so external job HTML is treated strictly as plain data."""
    if not text:
        return ""
    text = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", text, flags=re.I | re.S)
    text = re.sub(r"<[^>]+>", " ", text)
    return re.sub(r"\s+", " ", text).strip()


if __name__ == "__main__":
    load_env()
    c = connect()
    prof = DATA_DIR / "profile.json"
    if prof.exists():
        n = seed_profile_from_json(c, prof)
        print(f"DB ready at {DB_PATH} (seeded {n} profile facts)")
    else:
        print(f"DB ready at {DB_PATH} (copy data/profile.example.json -> data/profile.json to seed profile)")
