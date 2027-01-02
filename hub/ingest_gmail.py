"""Independent Gmail read-only IMAP intake (stdlib only).

Works best with: College Gmail auto-forward -> personal Gmail + App Password.
Uses readonly=True and BODY.PEEK[] so messages are never marked read or modified.
"""
from __future__ import annotations

import email
import imaplib
import os
import re
from email.header import decode_header

from db import connect, get_sync_cursor, load_env, set_sync_state, strip_html, upsert_opportunity
from llm import extract_opportunity


def _decode(val: str | None) -> str:
    if not val:
        return ""
    parts = decode_header(val)
    out = []
    for chunk, enc in parts:
        if isinstance(chunk, bytes):
            out.append(chunk.decode(enc or "utf-8", errors="replace"))
        else:
            out.append(str(chunk))
    return "".join(out)


def _extract_body(msg: email.message.Message) -> str:
    plain, html = [], []
    if msg.is_multipart():
        for part in msg.walk():
            ctype = part.get_content_type()
            disp = str(part.get("Content-Disposition") or "")
            if "attachment" in disp.lower():
                continue
            payload = part.get_payload(decode=True)
            if not payload:
                continue
            text = payload.decode(part.get_content_charset() or "utf-8", errors="replace")
            if ctype == "text/plain":
                plain.append(text)
            elif ctype == "text/html":
                html.append(strip_html(text))
    else:
        payload = msg.get_payload(decode=True)
        if payload:
            text = payload.decode(msg.get_content_charset() or "utf-8", errors="replace")
            if msg.get_content_type() == "text/html":
                html.append(strip_html(text))
            else:
                plain.append(text)
    return "\n".join(plain or html).strip()


def _first_url(text: str) -> str:
    m = re.search(r"https?://[^\s<>)\]]+", text or "")
    return m.group(0) if m else ""


def main() -> None:
    load_env()
    conn = connect()
    user = os.environ.get("GMAIL_USER", "")
    pw = os.environ.get("GMAIL_APP_PASSWORD", "")
    folder = os.environ.get("GMAIL_IMAP_FOLDER", "INBOX")
    subj_filter = os.environ.get("GMAIL_FILTER_SUBJECT", "").lower().strip()

    if not (user and pw):
        set_sync_state(conn, "gmail_imap", "", "NOT_CONFIGURED", "Set GMAIL_USER and GMAIL_APP_PASSWORD in .env")
        print("[SKIP] Gmail IMAP not configured.")
        return

    last_uid = int(get_sync_cursor(conn, "gmail_imap") or "0")
    added = seen = 0
    max_uid = last_uid

    try:
        with imaplib.IMAP4_SSL("imap.gmail.com") as imap:
            imap.login(user, pw)
            imap.select(folder, readonly=True)
            criterion = f"UID {last_uid + 1}:*" if last_uid else "ALL"
            typ, data = imap.uid("search", None, criterion)
            if typ != "OK":
                raise RuntimeError(f"IMAP search failed: {typ}")
            uids = [int(u) for u in (data[0] or b"").split() if int(u) > last_uid][-40:]

            for uid in uids:
                max_uid = max(max_uid, uid)
                typ, msg_data = imap.uid("fetch", str(uid), "(BODY.PEEK[])")
                if typ != "OK" or not msg_data or not isinstance(msg_data[0], tuple):
                    continue
                msg = email.message_from_bytes(msg_data[0][1])
                subject = _decode(msg.get("Subject"))
                if subj_filter and subj_filter not in subject.lower():
                    continue
                body = _extract_body(msg)
                if not body:
                    continue
                seen += 1
                extracted = extract_opportunity(f"Subject: {subject}\n\n{body}", "gmail")
                if extracted and extracted.get("is_job") is False:
                    continue
                if extracted and extracted.get("company") and extracted.get("role"):
                    _, created = upsert_opportunity(
                        conn,
                        company=str(extracted.get("company", "")),
                        role=str(extracted.get("role", "")),
                        source_channel="gmail",
                        source_ref=f"uid:{uid}",
                        official_url=str(extracted.get("official_url") or _first_url(body)),
                        description=body[:4000],
                        required_skills=str(extracted.get("required_skills", "")),
                        eligibility=str(extracted.get("eligibility", "")),
                        location=str(extracted.get("location", "")),
                        work_mode=str(extracted.get("work_mode", "unknown")),
                        compensation=str(extracted.get("compensation", "")),
                        deadline=str(extracted.get("deadline", "")),
                        verification_status="unverified",
                        raw_snippet=subject,
                    )
                    added += int(created)
                else:
                    # Fallback without LLM key: store raw for human review.
                    _, created = upsert_opportunity(
                        conn,
                        company="Gmail (needs parse)",
                        role=subject or f"Email UID {uid}",
                        source_channel="gmail",
                        source_ref=f"uid:{uid}",
                        official_url=_first_url(body),
                        description=body[:4000],
                        verification_status="unverified",
                        raw_snippet=subject,
                    )
                    added += int(created)

        set_sync_state(conn, "gmail_imap", str(max_uid), "OK", "")
        print(f"[OK] gmail_imap: {seen} processed, {added} new (cursor={max_uid})")
    except Exception as e:
        set_sync_state(conn, "gmail_imap", str(last_uid), "FAILED", str(e))
        print(f"[ERR] gmail_imap: {e}")


if __name__ == "__main__":
    main()
