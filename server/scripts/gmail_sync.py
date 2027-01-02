"""Read-only Gmail IMAP scanner for interview/rejection signals (stdlib only, 0 idle RAM)."""
from __future__ import annotations

import email
import imaplib
import json
import os
import re
import sys
from email.header import decode_header

INTERVIEW_RE = re.compile(r"\b(interview|assessment|coding\s+test|hackerrank|codility|technical\s+round|schedule\s+a\s+call)\b", re.I)
REJECT_RE = re.compile(r"\b(unfortunately|not\s+moving\s+forward|regret\s+to\s+inform|other\s+candidates|application\s+was\s+not\s+selected)\b", re.I)


def _decode(val: str | None) -> str:
    if not val:
        return ""
    out = []
    for chunk, enc in decode_header(val):
        out.append(chunk.decode(enc or "utf-8", errors="replace") if isinstance(chunk, bytes) else str(chunk))
    return "".join(out)


def main() -> None:
    user = os.environ.get("GMAIL_USER", "")
    pw = os.environ.get("GMAIL_APP_PASSWORD", "")
    if not (user and pw):
        print(json.dumps({"ok": False, "configured": False, "signals": []}))
        return

    companies = json.loads(sys.argv[1]) if len(sys.argv) > 1 else []
    comp_lower = [c.lower() for c in companies if c]
    signals = []

    with imaplib.IMAP4_SSL("imap.gmail.com") as imap:
        imap.login(user, pw)
        imap.select(os.environ.get("GMAIL_IMAP_FOLDER", "INBOX"), readonly=True)
        typ, data = imap.search(None, "ALL")
        if typ != "OK":
            raise RuntimeError("IMAP search failed")
        msg_ids = (data[0] or b"").split()[-50:]
        for mid in reversed(msg_ids):
            typ, msg_data = imap.fetch(mid, "(BODY.PEEK[HEADER.FIELDS (SUBJECT FROM DATE)])")
            if typ != "OK" or not msg_data or not isinstance(msg_data[0], tuple):
                continue
            msg = email.message_from_bytes(msg_data[0][1])
            subj = _decode(msg.get("Subject"))
            frm = _decode(msg.get("From"))
            hay = f"{subj} {frm}"
            suggested = None
            if INTERVIEW_RE.search(hay):
                suggested = "interviewing"
            elif REJECT_RE.search(hay):
                suggested = "rejected"
            if not suggested:
                continue
            matched_comp = next((c for c in comp_lower if c in hay.lower()), "")
            signals.append({"subject": subj[:140], "from": frm[:100], "suggestedStatus": suggested, "company": matched_comp})

    print(json.dumps({"ok": True, "configured": True, "signals": signals[:20]}))


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print(json.dumps({"ok": False, "configured": True, "error": str(e)[:200], "signals": []}))
        sys.exit(1)
