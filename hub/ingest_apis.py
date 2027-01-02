"""Tier 2 optional free-tier job APIs: Adzuna & Jooble (stdlib only)."""
from __future__ import annotations

import json
import os
import urllib.parse
import urllib.request

from db import ROOT, connect, load_env, set_sync_state, strip_html, upsert_opportunity


def ingest_adzuna(conn, queries: list[str]) -> tuple[int, int]:
    app_id = os.environ.get("ADZUNA_APP_ID", "")
    app_key = os.environ.get("ADZUNA_APP_KEY", "")
    country = os.environ.get("ADZUNA_COUNTRY", "in")
    if not (app_id and app_key):
        return 0, 0
    total = added = 0
    for q in queries:
        params = urllib.parse.urlencode(
            {"app_id": app_id, "app_key": app_key, "what": q, "results_per_page": 25, "content-type": "application/json"}
        )
        url = f"https://api.adzuna.com/v1/api/jobs/{country}/search/1?{params}"
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "appj/1.0"}), timeout=20) as r:
            data = json.loads(r.read().decode("utf-8"))
        for j in data.get("results", []):
            comp = ""
            if j.get("salary_min") or j.get("salary_max"):
                comp = f"{j.get('salary_min', '')}-{j.get('salary_max', '')}"
            _, created = upsert_opportunity(
                conn,
                company=(j.get("company") or {}).get("display_name", "Unknown"),
                role=j.get("title", ""),
                source_channel="adzuna",
                source_ref=str(j.get("id", "")),
                official_url=j.get("redirect_url", ""),
                description=strip_html(j.get("description", "")),
                location=(j.get("location") or {}).get("display_name", ""),
                compensation=comp,
                verification_status="partially_verified",
            )
            total += 1
            added += int(created)
    return total, added


def ingest_jooble(conn, queries: list[str], locations: list[str]) -> tuple[int, int]:
    key = os.environ.get("JOOBLE_API_KEY", "")
    if not key:
        return 0, 0
    total = added = 0
    for loc in (locations or ["India"]):
        for q in queries:
            req = urllib.request.Request(
                f"https://jooble.org/api/{key}",
                data=json.dumps({"keywords": q, "location": loc, "page": 1}).encode("utf-8"),
                headers={"Content-Type": "application/json", "User-Agent": "appj/1.0"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=20) as r:
                data = json.loads(r.read().decode("utf-8"))
            for j in data.get("jobs", []):
                _, created = upsert_opportunity(
                    conn,
                    company=j.get("company", "Unknown"),
                    role=j.get("title", ""),
                    source_channel="jooble",
                    source_ref=str(j.get("id", "")),
                    official_url=j.get("link", ""),
                    description=strip_html(j.get("snippet", "")),
                    location=j.get("location", ""),
                    compensation=j.get("salary", ""),
                    verification_status="partially_verified",
                )
                total += 1
                added += int(created)
    return total, added


def main() -> None:
    load_env()
    cfg = json.loads((ROOT / "config" / "companies.json").read_text(encoding="utf-8"))
    queries = cfg.get("search_queries", [])
    locations = cfg.get("search_locations", ["India"])
    conn = connect()

    for name, fn in [
        ("adzuna", lambda: ingest_adzuna(conn, queries)),
        ("jooble", lambda: ingest_jooble(conn, queries, locations)),
    ]:
        try:
            t, a = fn()
            status = "OK" if t or os.environ.get(f"{name.upper()}_API_KEY") or os.environ.get("ADZUNA_APP_ID") else "SKIPPED"
            set_sync_state(conn, name, "", status, "")
            print(f"[{status}] {name}: {t} seen, {a} new")
        except Exception as e:
            set_sync_state(conn, name, "", "FAILED", str(e))
            print(f"[ERR] {name}: {e}")


if __name__ == "__main__":
    main()
