"""Import verified Surat IT target accounts from cold mail's surat_it_pure.csv into appj."""
from __future__ import annotations

import csv
import re
from pathlib import Path

from db import connect, set_sync_state, upsert_opportunity

DEFAULT_CSV = Path("/Users/henil/Downloads/cold mail/surat_it_db/exports/surat_it_pure.csv")


def _clean_url(website_url: str, root_domain: str) -> str:
    url = (website_url or "").strip()
    # surat_it_pure.csv contains Google redirect wrappers; prefer root_domain.
    if not url or "google.com/goto" in url or "google.com/url" in url:
        dom = re.sub(r"^https?://", "", (root_domain or "").strip()).strip("/")
        return f"https://{dom}" if dom else ""
    return url


def import_surat_csv(conn, csv_path: Path = DEFAULT_CSV, only_hiring: bool = False) -> tuple[int, int]:
    if not csv_path.exists():
        raise FileNotFoundError(f"Missing CSV: {csv_path}")
    total = added = 0
    with csv_path.open(encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f):
            if (row.get("status") or "").upper() not in ("", "ACTIVE"):
                continue
            hiring = str(row.get("hiring_active") or "").lower() in ("1", "true", "yes")
            if only_hiring and not hiring:
                continue
            company = (row.get("company_name") or "").strip()
            if not company:
                continue
            tech = (row.get("tech_stack") or "").strip()
            root_dom = (row.get("root_domain") or "").strip()
            url = _clean_url(row.get("website_url", ""), root_dom)
            linkedin = (row.get("linkedin_url") or "").strip()
            locality = (row.get("locality") or "").strip()
            loc = f"{locality}, Surat, Gujarat, India" if locality else "Surat, Gujarat, India"
            elig = f"hiring: {'active' if hiring else 'check careers'}"
            desc_parts = [f"Surat IT {row.get('company_type') or 'company'} ({row.get('confidence_tier') or 'listed'})."]
            if tech:
                desc_parts.append(f"Tech stack: {tech}.")
            if hiring:
                desc_parts.append("Signal: active hiring detected on site.")
            if linkedin:
                desc_parts.append(f"LinkedIn: {linkedin}")
            if row.get("generic_email"):
                desc_parts.append(f"Email: {row['generic_email']}")

            role = "Software / Web Developer Intern (Careers / Outreach)" if hiring else "Software Developer Intern (Cold Outreach Target)"
            _, created = upsert_opportunity(
                conn,
                company=company,
                role=role,
                source_channel="surat_it_db",
                source_ref=f"surat:{row.get('id') or root_dom or company}",
                official_url=url or linkedin,
                description=" ".join(desc_parts),
                required_skills=tech,
                eligibility=elig,
                location=loc,
                work_mode="onsite",
                verification_status="partially_verified" if hiring else "unverified",
                raw_snippet=f"{company} | {tech} | {elig}",
            )
            total += 1
            added += int(created)
    return total, added


def main() -> None:
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("--csv", type=Path, default=DEFAULT_CSV)
    parser.add_argument("--all", action="store_true", help="Import inactive-hiring targets too (default: hiring_active only)")
    args = parser.parse_args()

    conn = connect()
    try:
        total, added = import_surat_csv(conn, args.csv, only_hiring=not args.all)
        set_sync_state(conn, "surat_it_db", str(total), "OK", "")
        print(f"[OK] surat_it_db: {total} seen, {added} new (only_hiring={not args.all})")
    except Exception as e:
        set_sync_state(conn, "surat_it_db", "", "FAILED", str(e))
        print(f"[ERR] surat_it_db: {e}")


if __name__ == "__main__":
    main()
