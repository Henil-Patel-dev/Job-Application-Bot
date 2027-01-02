"""Tier 3 optional low-volume scraper via python-jobspy (Naukri, Indeed, LinkedIn, Glassdoor).

Keep isolated: scraping can hit IP blocks/CAPTCHAs or violate site ToS.
Run max once every 6-12h with small results_wanted.
"""
from __future__ import annotations

import json

from db import ROOT, connect, load_env, set_sync_state, strip_html, upsert_opportunity


def main() -> None:
    load_env()
    conn = connect()
    try:
        from jobspy import scrape_jobs  # type: ignore
    except ImportError:
        set_sync_state(conn, "jobspy", "", "NOT_INSTALLED", "pip install python-jobspy")
        print("[SKIP] python-jobspy not installed. Run: pip install python-jobspy")
        return

    cfg = json.loads((ROOT / "config" / "companies.json").read_text(encoding="utf-8"))
    sites = cfg.get("jobspy_sites", ["indeed", "linkedin", "naukri", "glassdoor"])
    queries = cfg.get("search_queries", ["software engineer intern"])
    locations = cfg.get("search_locations", ["India"])
    wanted = int(cfg.get("jobspy_results_per_query", 20))
    hours_old = int(cfg.get("jobspy_hours_old", 24))

    total = added = 0
    for q in queries:
        for loc in locations:
            key = f"jobspy:{q}:{loc}"
            try:
                # ponytail: sequential low-volume loop avoids instant rate-limit bans.
                df = scrape_jobs(
                    site_name=sites,
                    search_term=q,
                    location=loc,
                    results_wanted=wanted,
                    hours_old=hours_old,
                    country_indeed="India" if loc.lower() in ("india", "remote", "surat", "ahmedabad", "bengaluru", "bangalore", "pune", "mumbai", "hyderabad") else "USA",
                )
                for row in df.to_dict(orient="records"):
                    url = str(row.get("job_url") or "")
                    comp_min = row.get("min_amount") or ""
                    comp_max = row.get("max_amount") or ""
                    comp = f"{comp_min}-{comp_max}" if (comp_min or comp_max) else ""
                    site = str(row.get("site") or "jobspy")
                    _, created = upsert_opportunity(
                        conn,
                        company=str(row.get("company") or "Unknown"),
                        role=str(row.get("title") or ""),
                        source_channel=f"jobspy:{site}",
                        source_ref=str(row.get("id") or url),
                        official_url=url,
                        description=strip_html(str(row.get("description") or "")),
                        location=str(row.get("location") or loc),
                        work_mode="remote" if row.get("is_remote") else "unknown",
                        compensation=comp,
                        verification_status="unverified",
                    )
                    total += 1
                    added += int(created)
                set_sync_state(conn, key, "", "OK", "")
                print(f"[OK] {key}: {len(df)} fetched")
            except Exception as e:
                set_sync_state(conn, key, "", "BLOCKED", str(e))
                print(f"[BLOCKED/ERR] {key}: {e}")

    print(f"Done Tier 3 JobSpy: {total} seen, {added} new.")


if __name__ == "__main__":
    main()
