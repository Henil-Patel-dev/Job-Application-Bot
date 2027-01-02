"""Local-first FastAPI hub for Project (branch local-hub).

Serves:
  - Unified SQLite (WAL) API: Inbox, Pipeline, Companies (639 Surat + ATS), Projects (424 hackathon), Profile/Memory/Health
  - SSE stream for live Intake & apply_once.js runner progress
  - Hardened security: exact-origin CORS, optional HUB_TOKEN auth for non-localhost, no auto-submit
  - Static React PWA build from ../frontend/dist
"""
from __future__ import annotations

import asyncio
import json
import os
import re
import smtplib
import sqlite3
import ssl
import subprocess
import sys
import tempfile
import threading
import time
from datetime import datetime, timezone
from email.message import EmailMessage
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles

HUB_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = HUB_DIR.parent
FRONTEND_DIST = PROJECT_ROOT / "frontend" / "dist"
WORKER_APPLY_SCRIPT = PROJECT_ROOT / "worker-service" / "apply_once.js"

sys.path.insert(0, str(HUB_DIR))
import db  # noqa: E402
import llm  # noqa: E402

db.load_env(HUB_DIR / ".env")

SURAT_DB_PATH = Path(os.environ.get("SURAT_DB_PATH", "/Users/henil/Downloads/cold mail/surat_it_db/data/surat_it.db"))
HACKATHON_JSON_PATH = Path(os.environ.get("HACKATHON_JSON_PATH", "/Users/henil/Downloads/cold mail/hackathon-dataset/projects.json"))
HUB_TOKEN = os.environ.get("HUB_TOKEN", "").strip()
HUB_ENFORCE_AUTH = os.environ.get("HUB_ENFORCE_AUTH", "").strip().lower() in ("1", "true", "yes")
LINKEDIN_DAILY_CAP = int(os.environ.get("LINKEDIN_DAILY_CAP", "10"))
SMTP_DAILY_CAP = int(os.environ.get("SMTP_DAILY_CAP", "20"))
SMTP_SEND_JITTER_SEC = float(os.environ.get("SMTP_SEND_JITTER_SEC", "2"))
DEFAULT_ORIGINS = [
    "http://127.0.0.1:8000",
    "http://localhost:8000",
    "http://127.0.0.1:5173",
    "http://localhost:5173",
]
ALLOWED_ORIGINS = [o.strip() for o in os.environ.get("HUB_CORS_ORIGINS", ",".join(DEFAULT_ORIGINS)).split(",") if o.strip()]

app = FastAPI(title="appj local-hub", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "X-Hub-Token"],
)

# Single in-memory broadcaster for live SSE events (ponytail: single-user local process).
_events: list[dict[str, Any]] = []
_events_lock = threading.Lock()
_runner_state: dict[str, Any] = {"busy": False, "kind": "", "opp_id": None, "step": "idle", "detail": ""}


def _emit(event_type: str, payload: dict[str, Any]) -> None:
    evt = {"id": len(_events) + 1, "type": event_type, "ts": db.now_iso(), **payload}
    with _events_lock:
        _events.append(evt)
        if len(_events) > 200:
            del _events[:100]


def _load_profile_file() -> dict[str, Any]:
    path = db.DATA_DIR / "profile.json"
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    ex = db.DATA_DIR / "profile.example.json"
    return json.loads(ex.read_text(encoding="utf-8")) if ex.exists() else {"facts": {}}


def _load_hackathons() -> list[dict[str, Any]]:
    if not HACKATHON_JSON_PATH.exists():
        return []
    try:
        data = json.loads(HACKATHON_JSON_PATH.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except Exception:
        return []


def _linkedin_runs_today(conn: sqlite3.Connection) -> int:
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    row = conn.execute(
        "SELECT COUNT(*) FROM sync_state WHERE source_name LIKE ? AND health = 'OK'",
        (f"linkedin_prep:{today}:%",),
    ).fetchone()
    return int(row[0] if row else 0)


def _smtp_status(conn: sqlite3.Connection) -> dict[str, Any]:
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    sent_today = conn.execute(
        "SELECT COUNT(*) FROM outreach_drafts WHERE dispatch_mode='smtp' AND status='SENT' AND sent_at LIKE ?",
        (f"{today}%",),
    ).fetchone()[0]
    cb = conn.execute("SELECT health, last_error FROM sync_state WHERE source_name='smtp_breaker'").fetchone()
    tripped = bool(cb and cb["health"] == "TRIPPED")
    return {
        "configured": bool(os.environ.get("GMAIL_USER") and os.environ.get("GMAIL_APP_PASSWORD")),
        "sent_today": int(sent_today),
        "daily_cap": SMTP_DAILY_CAP,
        "tripped": tripped,
        "last_error": cb["last_error"] if cb else "",
    }


def _save_profile_json_fact(key: str, value: str, is_pii: bool, source: str = "user_supplied") -> None:
    path = db.DATA_DIR / "profile.json"
    data = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {"facts": {}}
    data.setdefault("facts", {})[key] = {"value": value, "is_pii": bool(is_pii), "source": source}
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2), encoding="utf-8")


@app.middleware("http")
async def hub_token_guard(request: Request, call_next):
    # Enforce HUB_TOKEN when configured. Set HUB_ENFORCE_AUTH=1 behind reverse proxies (nginx sends 127.0.0.1).
    if HUB_TOKEN and request.url.path.startswith("/api/"):
        host = (request.client.host if request.client else "") or ""
        if HUB_ENFORCE_AUTH or host not in ("127.0.0.1", "::1", "localhost"):
            if request.headers.get("X-Hub-Token", "") != HUB_TOKEN and request.query_params.get("token", "") != HUB_TOKEN:
                return JSONResponse({"detail": "Invalid or missing X-Hub-Token"}, status_code=401)
    return await call_next(request)


@app.on_event("startup")
def _startup() -> None:
    conn = db.connect()
    if SURAT_DB_PATH.exists():
        cnt = conn.execute("SELECT COUNT(*) FROM companies").fetchone()[0]
        if cnt == 0:
            total, added = db.import_surat_companies_db(conn, SURAT_DB_PATH)
            db.set_sync_state(conn, "surat_companies", str(total), "OK", "")
            print(f"[hub] Imported {added}/{total} Surat IT companies into unified SQLite.")
    conn.close()


@app.get("/api/health")
def api_health():
    conn = db.connect()
    opp_count = conn.execute("SELECT COUNT(*) FROM opportunities").fetchone()[0]
    comp_count = conn.execute("SELECT COUNT(*) FROM companies").fetchone()[0]
    li_today = _linkedin_runs_today(conn)
    conn.close()
    return {
        "ok": True,
        "opportunities": opp_count,
        "companies": comp_count,
        "hackathons": len(_load_hackathons()),
        "runner": _runner_state,
        "linkedin_daily_used": li_today,
        "linkedin_daily_cap": LINKEDIN_DAILY_CAP,
    }


@app.get("/api/stream")
async def api_stream(request: Request, since: int = 0):
    async def gen():
        cursor = since
        yield f"data: {json.dumps({'type': 'runner', **_runner_state})}\n\n"
        while not await request.is_disconnected():
            with _events_lock:
                pending = [e for e in _events if e["id"] > cursor]
            for e in pending:
                cursor = e["id"]
                yield f"data: {json.dumps(e)}\n\n"
            await asyncio.sleep(0.5)

    return StreamingResponse(gen(), media_type="text/event-stream", headers={"Cache-Control": "no-cache"})


@app.get("/api/summary")
def api_summary():
    conn = db.connect()
    counts = {r["status"]: r["n"] for r in conn.execute("SELECT status, COUNT(*) AS n FROM opportunities GROUP BY status")}
    strong = conn.execute(
        "SELECT COUNT(*) FROM opportunities WHERE status='AWAITING_APPROVAL' AND match_label='strong'"
    ).fetchone()[0]
    companies_hiring = conn.execute("SELECT COUNT(*) FROM companies WHERE hiring_active=1").fetchone()[0]
    companies_total = conn.execute("SELECT COUNT(*) FROM companies").fetchone()[0]
    sync = [dict(r) for r in conn.execute("SELECT * FROM sync_state ORDER BY source_name")]
    pinned = conn.execute("SELECT COUNT(*) FROM pinned_projects").fetchone()[0]
    conn.close()
    return {
        "counts": counts,
        "pending": counts.get("AWAITING_APPROVAL", 0),
        "strong": strong,
        "prepared": counts.get("AWAITING_FINAL_REVIEW", 0) + counts.get("WAITING_FOR_INFO", 0),
        "submitted": counts.get("SUBMITTED", 0),
        "companies_total": companies_total,
        "companies_hiring": companies_hiring,
        "pinned_projects": pinned,
        "runner": _runner_state,
        "sync_state": sync,
    }


@app.get("/api/opportunities")
def api_opportunities(
    status: str = "AWAITING_APPROVAL",
    source: str = "ALL",
    label: str = "ALL",
    q: str = "",
    limit: int = Query(100, ge=1, le=500),
):
    conn = db.connect()
    where, args = [], []
    if status != "ALL":
        statuses = [s.strip().upper() for s in status.split(",") if s.strip()]
        where.append(f"o.status IN ({','.join('?' * len(statuses))})")
        args.extend(statuses)
    if label != "ALL":
        where.append("o.match_label = ?")
        args.append(label.lower())
    if source != "ALL":
        where.append("EXISTS (SELECT 1 FROM opportunity_sources s WHERE s.opportunity_id=o.id AND s.source_channel=?)")
        args.append(source)
    if q.strip():
        like = f"%{q.strip()}%"
        where.append("(o.company LIKE ? OR o.role LIKE ? OR o.location LIKE ? OR o.required_skills LIKE ?)")
        args.extend([like, like, like, like])

    sql = (
        f"SELECT o.* FROM opportunities o "
        f"{'WHERE ' + ' AND '.join(where) if where else ''} "
        f"ORDER BY COALESCE(o.match_score, 0) DESC, o.id DESC LIMIT ?"
    )
    args.append(limit)
    rows = conn.execute(sql, args).fetchall()
    out = []
    for r in rows:
        item = dict(r)
        item["sources"] = [
            s[0] for s in conn.execute("SELECT DISTINCT source_channel FROM opportunity_sources WHERE opportunity_id=?", (r["id"],))
        ]
        app_row = conn.execute("SELECT filled_json, uncertain_json, screenshot_path, report_path, status, submitted_at FROM applications WHERE opportunity_id=?", (r["id"],)).fetchone()
        if app_row:
            item["application"] = {
                "filled": json.loads(app_row["filled_json"] or "{}"),
                "uncertain": json.loads(app_row["uncertain_json"] or "[]"),
                "screenshot_url": f"/api/media/screenshots/{Path(app_row['screenshot_path']).name}" if app_row["screenshot_path"] else "",
                "report_url": f"/api/media/reports/{Path(app_row['report_path']).name}" if app_row["report_path"] else "",
                "status": app_row["status"],
                "submitted_at": app_row["submitted_at"],
            }
        out.append(item)
    conn.close()
    return {"items": out}


@app.post("/api/opportunities/{opp_id}/status")
async def api_set_status(opp_id: int, request: Request):
    body = await request.json()
    new_status = str(body.get("status", "")).upper()
    reason = str(body.get("reason", "Updated via Hub UI"))
    if new_status not in db.VALID_STATUSES:
        raise HTTPException(400, f"Invalid status: {new_status}")
    conn = db.connect()
    row = conn.execute("SELECT status FROM opportunities WHERE id=?", (opp_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, "Opportunity not found")
    prev_status = row["status"]
    db.set_status(conn, opp_id, new_status, reason)
    if new_status == "SUBMITTED":
        conn.execute(
            "UPDATE applications SET status='SUBMITTED', submitted_at=?, updated_at=? WHERE opportunity_id=?",
            (db.now_iso(), db.now_iso(), opp_id),
        )
        conn.commit()
    conn.close()
    _emit("status", {"opp_id": opp_id, "status": new_status, "prev_status": prev_status})
    return {"ok": True, "id": opp_id, "status": new_status, "prev_status": prev_status}


def _run_intake_bg() -> None:
    _runner_state.update({"busy": True, "kind": "intake", "opp_id": None, "step": "ingest_ats", "detail": "Fetching ATS boards"})
    _emit("runner", dict(_runner_state))
    py = sys.executable
    try:
        for script, args in [
            ("ingest_ats.py", []),
            ("match_and_notify.py", ["--no-notify"]),
        ]:
            _runner_state.update({"step": script, "detail": f"Running {script}"})
            _emit("runner", dict(_runner_state))
            subprocess.run([py, str(HUB_DIR / script), *args], cwd=str(HUB_DIR), timeout=180, check=False)
        _runner_state.update({"busy": False, "step": "done", "detail": "Intake finished"})
    except Exception as e:
        _runner_state.update({"busy": False, "step": "error", "detail": str(e)[:200]})
    _emit("runner", dict(_runner_state))


@app.post("/api/intake/run")
def api_run_intake():
    if _runner_state["busy"]:
        return {"ok": False, "detail": "Runner is busy", "runner": _runner_state}
    threading.Thread(target=_run_intake_bg, daemon=True).start()
    return {"ok": True, "started": True}


def _run_prepare_bg(opp_id: int, use_linkedin: bool, overrides: list[dict[str, Any]]) -> None:
    conn = db.connect()
    row = conn.execute("SELECT * FROM opportunities WHERE id=?", (opp_id,)).fetchone()
    if not row:
        conn.close()
        return
    opp = dict(row)
    profile = db.load_profile_facts(conn)
    resume_path = db.resolve_resume_path(profile, opp.get("resume_variant") or "fullstack")
    shots_dir = db.DATA_DIR / "screenshots"
    shots_dir.mkdir(parents=True, exist_ok=True)
    shot_file = shots_dir / f"opp_{opp_id}.png"

    _runner_state.update({"busy": True, "kind": "prep", "opp_id": opp_id, "step": "launching", "detail": f"Preparing #{opp_id}"})
    _emit("runner", dict(_runner_state))
    db.set_status(conn, opp_id, "APPLICATION_PREPARATION", "apply_once.js started")

    payload = {
        "url": opp["official_url"],
        "profile": profile,
        "resume_path": resume_path,
        "use_linkedin_profile": use_linkedin,
        "screenshot_path": str(shot_file),
        "field_overrides": overrides,
    }
    tmp_path = Path(tempfile.gettempdir()) / f"appj_task_{opp_id}.json"
    tmp_path.write_text(json.dumps(payload), encoding="utf-8")

    result_obj: dict[str, Any] = {"status": "FAILED", "error": "No result emitted"}
    try:
        proc = subprocess.Popen(
            ["node", str(WORKER_APPLY_SCRIPT), "--input", str(tmp_path)],
            cwd=str(PROJECT_ROOT / "worker-service"),
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
        )
        assert proc.stdout is not None
        for line in proc.stdout:
            line = line.strip()
            if not line:
                continue
            try:
                msg = json.loads(line)
                if msg.get("type") == "step":
                    _runner_state.update({"step": msg.get("step", ""), "detail": msg.get("detail", "")})
                    _emit("runner", dict(_runner_state))
                elif msg.get("type") == "result":
                    result_obj = msg
            except json.JSONDecodeError:
                _emit("log", {"opp_id": opp_id, "line": line[:200]})
        proc.wait(timeout=120)
    except Exception as e:
        result_obj = {"status": "FAILED", "error": str(e)}
    finally:
        tmp_path.unlink(missing_ok=True)

    next_status = result_obj.get("status", "FAILED")
    if next_status not in db.VALID_STATUSES:
        next_status = "FAILED"
    filled_dict = {f["label"]: {"value": f.get("value", ""), "source": "apply_once:tokenized"} for f in result_obj.get("filled_fields", []) if isinstance(f, dict) and f.get("label")}
    uncertain_list = [{"label": lbl, "reason": result_obj.get("blocked") or "required field missing"} for lbl in result_obj.get("missing_required", [])]

    db.set_status(conn, opp_id, next_status, result_obj.get("error") or f"{len(filled_dict)} fields mapped, {len(uncertain_list)} missing")
    conn.execute(
        """
        INSERT INTO applications (opportunity_id, resume_path, filled_json, uncertain_json, screenshot_path, report_path, status, updated_at)
        VALUES (?, ?, ?, ?, ?, '', ?, ?)
        ON CONFLICT(opportunity_id) DO UPDATE SET
            resume_path=excluded.resume_path, filled_json=excluded.filled_json,
            uncertain_json=excluded.uncertain_json, screenshot_path=excluded.screenshot_path,
            status=excluded.status, updated_at=excluded.updated_at
        """,
        (opp_id, resume_path, json.dumps(filled_dict), json.dumps(uncertain_list), str(shot_file) if shot_file.exists() else "", next_status, db.now_iso()),
    )
    if use_linkedin and next_status != "FAILED":
        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        db.set_sync_state(conn, f"linkedin_prep:{today}:{opp_id}", str(opp_id), "OK", "")
    conn.close()
    _runner_state.update({"busy": False, "step": "done", "detail": f"#{opp_id} -> {next_status}"})
    _emit("runner", dict(_runner_state))
    _emit("status", {"opp_id": opp_id, "status": next_status})


@app.post("/api/opportunities/{opp_id}/prepare")
async def api_prepare(opp_id: int, request: Request):
    if _runner_state["busy"]:
        raise HTTPException(409, "Runner is busy with another task")
    body = await request.json() if (await request.body()) else {}
    use_linkedin = bool(body.get("use_linkedin", False))
    overrides = body.get("field_overrides") or []
    conn = db.connect()
    row = conn.execute("SELECT status FROM opportunities WHERE id=?", (opp_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, "Opportunity not found")
    if row["status"] not in ("APPROVED", "WAITING_FOR_INFO", "AWAITING_FINAL_REVIEW"):
        # Explicit user Gate 1 approval allowed via approve_and_prep flag only.
        if body.get("approve_first"):
            db.set_status(conn, opp_id, "APPROVED", "Approved & queued via Inbox")
        else:
            conn.close()
            raise HTTPException(400, f"Gate 1: opportunity is {row['status']}; approve first.")
    if use_linkedin and _linkedin_runs_today(conn) >= LINKEDIN_DAILY_CAP:
        conn.close()
        raise HTTPException(429, f"LinkedIn soft daily cap reached ({LINKEDIN_DAILY_CAP}/day)")
    conn.close()
    threading.Thread(target=_run_prepare_bg, args=(opp_id, use_linkedin, overrides), daemon=True).start()
    return {"ok": True, "started": True, "opp_id": opp_id}


@app.get("/api/companies")
def api_companies(hiring_only: bool = False, q: str = "", locality: str = "", limit: int = Query(250, ge=1, le=1000)):
    conn = db.connect()
    where, args = [], []
    if hiring_only:
        where.append("hiring_active = 1")
    if locality.strip():
        where.append("locality LIKE ?")
        args.append(f"%{locality.strip()}%")
    if q.strip():
        like = f"%{q.strip()}%"
        where.append("(name LIKE ? OR tech_stack LIKE ? OR root_domain LIKE ? OR locality LIKE ?)")
        args.extend([like, like, like, like])
    sql = f"SELECT * FROM companies {'WHERE ' + ' AND '.join(where) if where else ''} ORDER BY hiring_active DESC, name ASC LIMIT ?"
    args.append(limit)
    rows = [dict(r) for r in conn.execute(sql, args).fetchall()]
    localities = [r[0] for r in conn.execute("SELECT DISTINCT locality FROM companies WHERE locality != '' ORDER BY locality")]
    conn.close()
    return {"items": rows, "localities": localities}


@app.post("/api/companies/{company_id}/track")
def api_track_company(company_id: int):
    conn = db.connect()
    r = conn.execute("SELECT * FROM companies WHERE id=?", (company_id,)).fetchone()
    if not r:
        conn.close()
        raise HTTPException(404, "Company not found")
    opp_id, created = db.upsert_opportunity(
        conn,
        company=r["name"],
        role="Software / Web Developer Intern (Careers / Outreach)" if r["hiring_active"] else "Software Developer Intern (Outreach Target)",
        source_channel="surat_it_db",
        source_ref=f"company:{r['id']}",
        official_url=r["website_url"] or r["linkedin_url"],
        description=f"Surat IT {r['company_type']}. Tech: {r['tech_stack']}.",
        required_skills=r["tech_stack"],
        eligibility="hiring: active" if r["hiring_active"] else "hiring: check careers",
        location=f"{r['locality']}, Surat, Gujarat, India" if r["locality"] else "Surat, Gujarat, India",
        work_mode="onsite",
        verification_status="partially_verified" if r["hiring_active"] else "unverified",
    )
    conn.close()
    return {"ok": True, "opportunity_id": opp_id, "created": created}


@app.get("/api/outreach")
def api_outreach_list(company_id: int | None = None, opportunity_id: int | None = None):
    conn = db.connect()
    where, args = [], []
    if company_id is not None:
        where.append("company_id = ?")
        args.append(company_id)
    if opportunity_id is not None:
        where.append("opportunity_id = ?")
        args.append(opportunity_id)
    sql = f"SELECT * FROM outreach_drafts {'WHERE ' + ' AND '.join(where) if where else ''} ORDER BY id DESC LIMIT 100"
    rows = [dict(r) for r in conn.execute(sql, args).fetchall()]
    smtp = _smtp_status(conn)
    conn.close()
    return {"items": rows, "smtp_configured": smtp["configured"], "smtp": smtp}


@app.patch("/api/outreach/{draft_id}")
async def api_outreach_update(draft_id: int, request: Request):
    body = await request.json()
    conn = db.connect()
    row = conn.execute("SELECT id FROM outreach_drafts WHERE id=?", (draft_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, "Draft not found")
    conn.execute(
        """
        UPDATE outreach_drafts
        SET recipient=COALESCE(?, recipient),
            subject=COALESCE(?, subject),
            body=COALESCE(?, body),
            status=COALESCE(?, status),
            updated_at=?
        WHERE id=?
        """,
        (body.get("recipient"), body.get("subject"), body.get("body"), body.get("status"), db.now_iso(), draft_id),
    )
    conn.commit()
    conn.close()
    return {"ok": True, "id": draft_id}


def send_staged_email_smtp(conn: sqlite3.Connection, draft_id: int) -> dict[str, Any]:
    """Explicit opt-in SMTP dispatch with daily quota & circuit breaker."""
    smtp = _smtp_status(conn)
    if not smtp["configured"]:
        raise HTTPException(400, "GMAIL_USER / GMAIL_APP_PASSWORD not configured in hub/.env")
    if smtp["tripped"]:
        raise HTTPException(423, f"SMTP circuit breaker tripped: {smtp['last_error']}")
    if smtp["sent_today"] >= smtp["daily_cap"]:
        raise HTTPException(429, f"SMTP daily cap reached ({smtp['sent_today']}/{smtp['daily_cap']})")

    row = conn.execute("SELECT * FROM outreach_drafts WHERE id=?", (draft_id,)).fetchone()
    if not row:
        raise HTTPException(404, "Draft not found")
    recipient = str(row["recipient"] or "").strip()
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", recipient):
        raise HTTPException(400, "Valid recipient email required before SMTP send")
    if row["status"] == "SENT":
        return {"ok": True, "status": "SENT", "already_sent": True}

    user = os.environ["GMAIL_USER"]
    pw = os.environ["GMAIL_APP_PASSWORD"]
    msg = EmailMessage()
    msg["From"] = user
    msg["To"] = recipient
    msg["Subject"] = str(row["subject"] or "Application Inquiry")
    msg.set_content(str(row["body"] or ""))

    try:
        if SMTP_SEND_JITTER_SEC > 0:
            time.sleep(min(SMTP_SEND_JITTER_SEC, 5.0))
        with smtplib.SMTP_SSL("smtp.gmail.com", 465, context=ssl.create_default_context(), timeout=20) as server:
            server.login(user, pw)
            server.send_message(msg)
    except Exception as e:
        db.set_sync_state(conn, "smtp_breaker", "", "TRIPPED", str(e)[:300])
        conn.execute("UPDATE outreach_drafts SET status='FAILED', updated_at=? WHERE id=?", (db.now_iso(), draft_id))
        conn.commit()
        raise HTTPException(502, f"SMTP send failed — circuit breaker tripped: {e}")

    ts = db.now_iso()
    conn.execute(
        "UPDATE outreach_drafts SET status='SENT', dispatch_mode='smtp', sent_at=?, updated_at=? WHERE id=?",
        (ts, ts, draft_id),
    )
    db.set_sync_state(conn, "smtp_breaker", "", "OK", "")
    conn.commit()
    return {"ok": True, "status": "SENT", "sent_at": ts}


@app.post("/api/outreach/{draft_id}/send")
def api_outreach_send(draft_id: int):
    conn = db.connect()
    try:
        return send_staged_email_smtp(conn, draft_id)
    finally:
        conn.close()


@app.post("/api/smtp/reset")
def api_smtp_reset():
    conn = db.connect()
    db.set_sync_state(conn, "smtp_breaker", "", "OK", "")
    conn.close()
    return {"ok": True}


@app.post("/api/outreach/draft")
async def api_outreach_draft(request: Request):
    body = await request.json()
    company_name = str(body.get("company_name") or "").strip()
    role = str(body.get("role") or "Software Developer Intern").strip()
    tech = str(body.get("tech_stack") or "").strip()
    recipient = str(body.get("recipient") or "").strip()
    channel = str(body.get("channel") or "email").strip()
    conn = db.connect()
    pub = db.load_public_profile(conn)
    pinned = [dict(r) for r in conn.execute("SELECT title, github_url, live_url, tech_tags FROM pinned_projects LIMIT 3")]

    fenced_target = llm.fence_untrusted(f"Company: {company_name}\nRole: {role}\nTech: {tech}", "target_context", 800)
    generated = llm.chat(
        "Write a concise, genuine 4-sentence cold outreach message from a CS/IT student using ONLY the non-PII facts and pinned projects provided. Never invent metrics, employers, or URLs. Return JSON: {\"subject\": \"...\", \"body\": \"...\"}.",
        f"Candidate (non-PII): {json.dumps(pub)}\nPinned proof-of-work: {json.dumps(pinned)}\n{fenced_target}",
        json_mode=True,
    )
    subject = f"Interest in {role} at {company_name}"
    draft_body = (
        f"Hi {company_name} team,\n\nI'm a B.Tech IT student interested in {role}. "
        f"My stack aligns with {tech or 'full-stack web and AI development'}. "
        f"Happy to share relevant projects and resume if you're hiring interns.\n\nBest,"
    )
    if generated:
        try:
            parsed = json.loads(generated.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip())
            subject = str(parsed.get("subject") or subject)
            draft_body = str(parsed.get("body") or draft_body)
        except Exception:
            pass

    cur = conn.execute(
        """
        INSERT INTO outreach_drafts (company_id, opportunity_id, channel, recipient, subject, body, status, dispatch_mode, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, 'STAGED', 'assisted', ?)
        """,
        (body.get("company_id"), body.get("opportunity_id"), channel, recipient, subject, draft_body, db.now_iso()),
    )
    conn.commit()
    draft_id = int(cur.lastrowid)
    conn.close()
    return {"ok": True, "id": draft_id, "subject": subject, "body": draft_body, "status": "STAGED", "dispatch_mode": "assisted"}


@app.get("/api/projects")
def api_projects(q: str = "", tier: str = "ALL", pinned_only: bool = False, shortlist: bool = False):
    conn = db.connect()
    pinned_keys = {r[0] for r in conn.execute("SELECT project_key FROM pinned_projects")}
    conn.close()
    junior_kw = ("react", "next", "typescript", "javascript", "python", "fastapi", "node", "express", "postgres", "mongodb", "docker", "ai", "llm", "rag", "agent")
    items = []
    ql = q.strip().lower()
    for p in _load_hackathons():
        key = str(p.get("github_url") or p.get("url") or p.get("title") or "")
        if not key:
            continue
        is_pinned = key in pinned_keys
        if pinned_only and not is_pinned:
            continue
        tags_l = " ".join(p.get("tech_tags") or []).lower()
        if shortlist and sum(1 for kw in junior_kw if kw in tags_l) < 2:
            continue
        p_tier = str(p.get("hackathon_tier") or "")
        if tier != "ALL" and tier.lower() not in f"{p_tier} {p.get('award_text','')}".lower():
            continue
        hay = f"{p.get('title','')} {tags_l} {p.get('hackathon_name','')} {p.get('award_text','')}".lower()
        if ql and ql not in hay:
            continue
        items.append({**p, "project_key": key, "pinned": is_pinned})
    return {"items": items[:150], "total": len(items), "pinned_count": len(pinned_keys)}


@app.post("/api/projects/pin")
async def api_pin_project(request: Request):
    body = await request.json()
    key = str(body.get("project_key") or "").strip()
    if not key:
        raise HTTPException(400, "Missing project_key")
    conn = db.connect()
    exists = conn.execute("SELECT 1 FROM pinned_projects WHERE project_key=?", (key,)).fetchone()
    if exists:
        conn.execute("DELETE FROM pinned_projects WHERE project_key=?", (key,))
        pinned = False
    else:
        conn.execute(
            "INSERT INTO pinned_projects (project_key, title, github_url, live_url, tech_tags, pinned_at) VALUES (?, ?, ?, ?, ?, ?)",
            (key, str(body.get("title") or ""), str(body.get("github_url") or ""), str(body.get("live_url") or ""), str(body.get("tech_tags") or ""), db.now_iso()),
        )
        pinned = True
    conn.commit()
    conn.close()
    return {"ok": True, "pinned": pinned}


@app.get("/api/profile")
def api_get_profile():
    conn = db.connect()
    facts = [dict(r) for r in conn.execute("SELECT key, value, is_pii, source, updated_at FROM profile_facts ORDER BY is_pii DESC, key ASC")]
    memory = [dict(r) for r in conn.execute("SELECT * FROM answer_memory ORDER BY updated_at DESC LIMIT 100")]
    sync = [dict(r) for r in conn.execute("SELECT * FROM sync_state ORDER BY source_name")]
    li_today = _linkedin_runs_today(conn)
    smtp = _smtp_status(conn)
    conn.close()
    if not facts:
        raw = _load_profile_file().get("facts", {})
        facts = [{"key": k, "value": v.get("value", "") if isinstance(v, dict) else str(v), "is_pii": int(bool(v.get("is_pii", True))) if isinstance(v, dict) else 1, "source": v.get("source", "user_supplied") if isinstance(v, dict) else "user_supplied", "updated_at": ""} for k, v in raw.items()]
    resumes_dir = db.DATA_DIR / "resumes"
    resumes = sorted([p.name for p in resumes_dir.glob("*.pdf")]) if resumes_dir.exists() else []
    return {
        "facts": facts,
        "memory": memory,
        "sync_state": sync,
        "resumes": resumes,
        "linkedin_daily_used": li_today,
        "linkedin_daily_cap": LINKEDIN_DAILY_CAP,
        "smtp": smtp,
        "smtp_configured": smtp["configured"],
        "telegram_configured": bool(os.environ.get("TELEGRAM_BOT_TOKEN") and os.environ.get("TELEGRAM_CHAT_ID")),
    }


@app.post("/api/profile/fact")
async def api_save_profile_fact(request: Request):
    body = await request.json()
    key = re.sub(r"[^a-z0-9_]", "_", str(body.get("key") or "").strip().lower()).strip("_")
    value = str(body.get("value") if body.get("value") is not None else "").strip()
    is_pii = bool(body.get("is_pii", True))
    if not key:
        raise HTTPException(400, "fact key required")
    conn = db.connect()
    conn.execute(
        """
        INSERT INTO profile_facts (key, value, is_pii, source, updated_at)
        VALUES (?, ?, ?, 'user_supplied', ?)
        ON CONFLICT(key) DO UPDATE SET
            value=excluded.value, is_pii=excluded.is_pii, source='user_supplied', updated_at=excluded.updated_at
        """,
        (key, value, int(is_pii), db.now_iso()),
    )
    conn.commit()
    conn.close()
    _save_profile_json_fact(key, value, is_pii)
    return {"ok": True, "key": key, "is_pii": is_pii}


ALLOWED_SOURCES = {
    "ingest_ats": ("ingest_ats.py", []),
    "ingest_surat": ("ingest_surat.py", []),
    "ingest_gmail": ("ingest_gmail.py", []),
    "ingest_telegram": ("ingest_telegram.py", []),
    "ingest_apis": ("ingest_apis.py", []),
    "rescore": ("match_and_notify.py", ["--rescore", "--no-notify"]),
}


@app.post("/api/sources/{source_name}/run")
def api_run_source(source_name: str):
    if source_name not in ALLOWED_SOURCES:
        raise HTTPException(404, f"Unknown source: {source_name}")
    if _runner_state["busy"]:
        return {"ok": False, "detail": "Runner is busy", "runner": _runner_state}
    script, args = ALLOWED_SOURCES[source_name]

    def _run():
        _runner_state.update({"busy": True, "kind": "source", "opp_id": None, "step": source_name, "detail": f"Running {script}"})
        _emit("runner", dict(_runner_state))
        try:
            subprocess.run([sys.executable, str(HUB_DIR / script), *args], cwd=str(HUB_DIR), timeout=180, check=False)
            _runner_state.update({"busy": False, "step": "done", "detail": f"Finished {source_name}"})
        except Exception as e:
            _runner_state.update({"busy": False, "step": "error", "detail": str(e)[:200]})
        _emit("runner", dict(_runner_state))

    threading.Thread(target=_run, daemon=True).start()
    return {"ok": True, "started": True, "source": source_name}


@app.post("/api/memory")
async def api_save_memory(request: Request):
    body = await request.json()
    q = str(body.get("question") or "").strip()
    a = str(body.get("answer") or "").strip()
    if not q or not a:
        raise HTTPException(400, "question and answer required")
    conn = db.connect()
    q_norm = re.sub(r"[^a-z0-9]+", " ", q.lower()).strip()
    conn.execute(
        """
        INSERT INTO answer_memory (question_norm, category, answer, source, approved, reusable, updated_at)
        VALUES (?, ?, ?, 'user_supplied', 1, ?, ?)
        ON CONFLICT(question_norm) DO UPDATE SET
            answer=excluded.answer, approved=1, reusable=excluded.reusable, updated_at=excluded.updated_at
        """,
        (q_norm, str(body.get("category") or "general"), a, int(bool(body.get("reusable", True))), db.now_iso()),
    )
    conn.commit()
    conn.close()
    return {"ok": True}


@app.delete("/api/memory/{mem_id}")
def api_delete_memory(mem_id: int):
    conn = db.connect()
    conn.execute("DELETE FROM answer_memory WHERE id=?", (mem_id,))
    conn.commit()
    conn.close()
    return {"ok": True}


@app.get("/api/media/{folder}/{filename}")
def api_media(folder: str, filename: str):
    if folder not in ("screenshots", "reports") or not re.fullmatch(r"[A-Za-z0-9_.-]+", filename):
        raise HTTPException(404, "Not found")
    target = (db.DATA_DIR / folder / filename).resolve()
    root = (db.DATA_DIR / folder).resolve()
    if root not in target.parents or not target.is_file():
        raise HTTPException(404, "Not found")
    return FileResponse(target)


@app.post("/api/linkedin/login")
def api_linkedin_login():
    subprocess.Popen(["node", str(WORKER_APPLY_SCRIPT), "--login-linkedin"], cwd=str(PROJECT_ROOT / "worker-service"))
    return {"ok": True, "detail": "Opened local Chromium window (~/.appj-browser). Sign in once, then close it."}


if FRONTEND_DIST.exists():
    assets = FRONTEND_DIST / "assets"
    if assets.exists():
        app.mount("/assets", StaticFiles(directory=str(assets)), name="assets")

    @app.get("/{full_path:path}")
    def spa_fallback(full_path: str):
        candidate = (FRONTEND_DIST / full_path).resolve()
        if full_path and FRONTEND_DIST.resolve() in candidate.parents and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(FRONTEND_DIST / "index.html")
