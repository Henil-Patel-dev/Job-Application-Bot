"""Tier 1 keyless JSON APIs: Greenhouse, Lever, Ashby, Remotive, Arbeitnow (stdlib only)."""
from __future__ import annotations

import json
import urllib.request
from pathlib import Path
from typing import Any

from db import ROOT, connect, load_env, set_sync_state, strip_html, upsert_opportunity


def _get_json(url: str, timeout: int = 20) -> Any:
    req = urllib.request.Request(url, headers={"User-Agent": "appj/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _infer_work_mode(text: str) -> str:
    t = (text or "").lower()
    if "remote" in t:
        return "remote"
    if "hybrid" in t:
        return "hybrid"
    if "onsite" in t or "on-site" in t or "in-office" in t:
        return "onsite"
    return "unknown"


def ingest_greenhouse(conn, slug: str) -> tuple[int, int]:
    data = _get_json(f"https://boards-api.greenhouse.io/v1/boards/{slug}/jobs?content=true")
    added = total = 0
    for j in data.get("jobs", []):
        loc = (j.get("location") or {}).get("name", "")
        desc = strip_html(j.get("content", ""))
        _, created = upsert_opportunity(
            conn,
            company=slug,
            role=j.get("title", ""),
            source_channel="greenhouse",
            source_ref=f"{slug}:{j.get('id', '')}",
            official_url=j.get("absolute_url", ""),
            description=desc,
            location=loc,
            work_mode=_infer_work_mode(loc),
            verification_status="verified",
        )
        total += 1
        added += int(created)
    return total, added


def ingest_lever(conn, slug: str) -> tuple[int, int]:
    data = _get_json(f"https://api.lever.co/v0/postings/{slug}?mode=json")
    added = total = 0
    for j in data if isinstance(data, list) else []:
        cats = j.get("categories") or {}
        loc = cats.get("location", "")
        mode = j.get("workplaceType") or _infer_work_mode(loc)
        desc = strip_html(j.get("descriptionPlain") or j.get("description", ""))
        _, created = upsert_opportunity(
            conn,
            company=slug,
            role=j.get("text", ""),
            source_channel="lever",
            source_ref=f"{slug}:{j.get('id', '')}",
            official_url=j.get("hostedUrl", ""),
            description=desc,
            location=loc,
            work_mode=str(mode).lower(),
            verification_status="verified",
        )
        total += 1
        added += int(created)
    return total, added


def ingest_ashby(conn, slug: str) -> tuple[int, int]:
    data = _get_json(f"https://api.ashbyhq.com/posting-api/job-board/{slug}?includeCompensation=true")
    added = total = 0
    for j in data.get("jobs", []):
        loc = j.get("location", "")
        comp = j.get("compensation") or {}
        comp_str = comp.get("compensationTierSummary", "") if isinstance(comp, dict) else ""
        mode = "remote" if j.get("isRemote") else _infer_work_mode(loc)
        _, created = upsert_opportunity(
            conn,
            company=slug,
            role=j.get("title", ""),
            source_channel="ashby",
            source_ref=f"{slug}:{j.get('id', '')}",
            official_url=j.get("jobUrl", ""),
            description=strip_html(j.get("descriptionHtml") or j.get("descriptionPlain", "")),
            location=loc,
            work_mode=mode,
            compensation=comp_str,
            verification_status="verified",
        )
        total += 1
        added += int(created)
    return total, added


def ingest_remotive(conn, category: str) -> tuple[int, int]:
    data = _get_json(f"https://remotive.com/api/remote-jobs?category={category}")
    added = total = 0
    for j in data.get("jobs", [])[:60]:
        _, created = upsert_opportunity(
            conn,
            company=j.get("company_name", ""),
            role=j.get("title", ""),
            source_channel="remotive",
            source_ref=str(j.get("id", "")),
            official_url=j.get("url", ""),
            description=strip_html(j.get("description", "")),
            location=j.get("candidate_required_location", "Remote"),
            work_mode="remote",
            compensation=j.get("salary", ""),
            verification_status="verified",
        )
        total += 1
        added += int(created)
    return total, added


def ingest_arbeitnow(conn) -> tuple[int, int]:
    data = _get_json("https://www.arbeitnow.com/api/job-board-api")
    added = total = 0
    for j in data.get("data", [])[:60]:
        mode = "remote" if j.get("remote") else _infer_work_mode(j.get("location", ""))
        _, created = upsert_opportunity(
            conn,
            company=j.get("company_name", ""),
            role=j.get("title", ""),
            source_channel="arbeitnow",
            source_ref=str(j.get("slug", "")),
            official_url=j.get("url", ""),
            description=strip_html(j.get("description", "")),
            location=j.get("location", ""),
            work_mode=mode,
            verification_status="verified",
        )
        total += 1
        added += int(created)
    return total, added


def main() -> None:
    load_env()
    cfg_path: Path = ROOT / "config" / "companies.json"
    cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
    conn = connect()
    grand_total = grand_added = 0

    for source_name, fn, items in [
        ("greenhouse", ingest_greenhouse, cfg.get("greenhouse", [])),
        ("lever", ingest_lever, cfg.get("lever", [])),
        ("ashby", ingest_ashby, cfg.get("ashby", [])),
        ("remotive", ingest_remotive, cfg.get("remotive_categories", [])),
    ]:
        for item in items:
            key = f"{source_name}:{item}"
            try:
                t, a = fn(conn, item)
                grand_total += t
                grand_added += a
                set_sync_state(conn, key, "", "OK", "")
                print(f"[OK] {key}: {t} seen, {a} new")
            except Exception as e:
                set_sync_state(conn, key, "", "FAILED", str(e))
                print(f"[ERR] {key}: {e}")

    if cfg.get("arbeitnow_enabled"):
        try:
            t, a = ingest_arbeitnow(conn)
            grand_total += t
            grand_added += a
            set_sync_state(conn, "arbeitnow", "", "OK", "")
            print(f"[OK] arbeitnow: {t} seen, {a} new")
        except Exception as e:
            set_sync_state(conn, "arbeitnow", "", "FAILED", str(e))
            print(f"[ERR] arbeitnow: {e}")

    print(f"Done Tier 1 ATS/feeds: {grand_total} seen, {grand_added} new.")


if __name__ == "__main__":
    main()
