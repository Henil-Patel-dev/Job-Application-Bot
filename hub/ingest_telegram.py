"""Independent WhatsApp-relay intake + Gate 1 button handler via official Telegram Bot API (stdlib only).

Usage:
  1. Forward college T&P WhatsApp messages to your private Telegram bot.
  2. Click [Approve] / [Reject] inline buttons sent by match_and_notify.py.
  3. After manually submitting an application, send: /submitted <opportunity_id>
  4. Run `python3 ingest_telegram.py` (long-poll catches up on wake).
"""
from __future__ import annotations

import json
import os
import re
import urllib.request
from typing import Any

from db import connect, get_sync_cursor, load_env, set_status, set_sync_state, upsert_opportunity
from llm import extract_opportunity


def tg_call(token: str, method: str, payload: dict[str, Any] | None = None) -> dict[str, Any]:
    url = f"https://api.telegram.org/bot{token}/{method}"
    data = json.dumps(payload or {}).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=25) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _first_url(text: str) -> str:
    m = re.search(r"https?://[^\s<>)\]]+", text or "")
    return m.group(0) if m else ""


def _handle_callback(conn, token: str, allowed_chat: str, cb: dict[str, Any]) -> None:
    msg = cb.get("message") or {}
    chat_id = str((msg.get("chat") or {}).get("id", ""))
    if allowed_chat and chat_id != allowed_chat:
        return
    data = str(cb.get("data") or "")
    if ":" not in data:
        return
    action, raw_id = data.split(":", 1)
    if not raw_id.isdigit():
        return
    opp_id = int(raw_id)
    if action == "approve":
        set_status(conn, opp_id, "APPROVED", "Approved via Telegram Gate 1")
        reply = f"#{opp_id} -> APPROVED. Ready for prepare_app.py {opp_id}"
    elif action == "reject":
        set_status(conn, opp_id, "REJECTED", "Rejected via Telegram Gate 1")
        reply = f"#{opp_id} -> REJECTED."
    else:
        return
    tg_call(token, "answerCallbackQuery", {"callback_query_id": cb["id"], "text": reply})
    tg_call(token, "sendMessage", {"chat_id": chat_id, "text": reply})


def _handle_message(conn, token: str, allowed_chat: str, msg: dict[str, Any]) -> int:
    chat_id = str((msg.get("chat") or {}).get("id", ""))
    if allowed_chat and chat_id != allowed_chat:
        return 0
    text = (msg.get("text") or msg.get("caption") or "").strip()
    if not text:
        return 0

    m_sub = re.match(r"^/submitted\s+(\d+)\b", text, re.I)
    if m_sub:
        opp_id = int(m_sub.group(1))
        set_status(conn, opp_id, "SUBMITTED", "User confirmed manual submission via Telegram")
        conn.execute(
            "UPDATE applications SET status='SUBMITTED', submitted_at=datetime('now'), updated_at=datetime('now') WHERE opportunity_id=?",
            (opp_id,),
        )
        conn.commit()
        tg_call(token, "sendMessage", {"chat_id": chat_id, "text": f"Logged #{opp_id} as SUBMITTED."})
        return 0

    if text.startswith("/"):
        if text.startswith("/start"):
            tg_call(
                token,
                "sendMessage",
                {
                    "chat_id": chat_id,
                    "text": f"appj online (chat_id={chat_id})\nCommands: /stats | /top | /prep <id> | /submitted <id>\nForward any WhatsApp job text to ingest.",
                },
            )
        elif text.startswith("/stats"):
            counts = conn.execute("SELECT status, COUNT(*) AS n FROM opportunities GROUP BY status ORDER BY n DESC").fetchall()
            lines = [f"{r['status']}: {r['n']}" for r in counts] or ["empty"]
            tg_call(token, "sendMessage", {"chat_id": chat_id, "text": "Pipeline status:\n" + "\n".join(lines)})
        elif text.startswith("/top"):
            rows = conn.execute(
                "SELECT id, match_score, company, role, location FROM opportunities WHERE status='AWAITING_APPROVAL' ORDER BY match_score DESC, id DESC LIMIT 5"
            ).fetchall()
            if not rows:
                tg_call(token, "sendMessage", {"chat_id": chat_id, "text": "No AWAITING_APPROVAL roles right now."})
            else:
                lines = [f"#{r['id']} [{r['match_score']}] {r['company']} — {r['role']} ({r['location'] or 'n/a'})" for r in rows]
                tg_call(token, "sendMessage", {"chat_id": chat_id, "text": "\n".join(lines)})
        elif m_prep := re.match(r"^/prep\s+(\d+)\b", text, re.I):
            opp_id = int(m_prep.group(1))
            row = conn.execute("SELECT status FROM opportunities WHERE id=?", (opp_id,)).fetchone()
            if not row:
                tg_call(token, "sendMessage", {"chat_id": chat_id, "text": f"#{opp_id} not found."})
            elif row["status"] != "APPROVED":
                tg_call(token, "sendMessage", {"chat_id": chat_id, "text": f"#{opp_id} is {row['status']}. Approve it first (Gate 1)."})
            else:
                try:
                    import prepare_app

                    report = prepare_app.prepare(opp_id)
                    tg_call(token, "sendMessage", {"chat_id": chat_id, "text": f"Prepared #{opp_id}: {report.name}"})
                except Exception as e:
                    tg_call(token, "sendMessage", {"chat_id": chat_id, "text": f"Prep failed for #{opp_id}: {str(e)[:200]}"})
        return 0

    extracted = extract_opportunity(text, "whatsapp_relay")
    if extracted and extracted.get("is_job") is False:
        tg_call(token, "sendMessage", {"chat_id": chat_id, "text": "Ignored (not classified as a job/internship)."})
        return 0

    if extracted and extracted.get("company") and extracted.get("role"):
        opp_id, created = upsert_opportunity(
            conn,
            company=str(extracted.get("company", "")),
            role=str(extracted.get("role", "")),
            source_channel="whatsapp_relay",
            source_ref=f"tg:{msg.get('message_id', '')}",
            official_url=str(extracted.get("official_url") or _first_url(text)),
            description=text[:4000],
            required_skills=str(extracted.get("required_skills", "")),
            eligibility=str(extracted.get("eligibility", "")),
            location=str(extracted.get("location", "")),
            work_mode=str(extracted.get("work_mode", "unknown")),
            compensation=str(extracted.get("compensation", "")),
            deadline=str(extracted.get("deadline", "")),
            verification_status="unverified",
            raw_snippet=text[:400],
        )
    else:
        first_line = text.splitlines()[0][:120]
        opp_id, created = upsert_opportunity(
            conn,
            company="WhatsApp Relay",
            role=first_line,
            source_channel="whatsapp_relay",
            source_ref=f"tg:{msg.get('message_id', '')}",
            official_url=_first_url(text),
            description=text[:4000],
            verification_status="unverified",
            raw_snippet=text[:400],
        )
    label = "Added" if created else "Merged duplicate into"
    tg_call(token, "sendMessage", {"chat_id": chat_id, "text": f"{label} opportunity #{opp_id}."})
    return int(created)


def main() -> None:
    load_env()
    conn = connect()
    token = os.environ.get("TELEGRAM_BOT_TOKEN", "")
    allowed_chat = os.environ.get("TELEGRAM_CHAT_ID", "")
    if not token:
        set_sync_state(conn, "telegram", "", "NOT_CONFIGURED", "Set TELEGRAM_BOT_TOKEN in .env")
        print("[SKIP] TELEGRAM_BOT_TOKEN not configured.")
        return

    offset = int(get_sync_cursor(conn, "telegram") or "0")
    added = 0
    try:
        res = tg_call(token, "getUpdates", {"offset": offset, "timeout": 1})
        for upd in res.get("result", []):
            offset = max(offset, int(upd["update_id"]) + 1)
            if "callback_query" in upd:
                _handle_callback(conn, token, allowed_chat, upd["callback_query"])
            elif "message" in upd:
                added += _handle_message(conn, token, allowed_chat, upd["message"])
        set_sync_state(conn, "telegram", str(offset), "OK", "")
        print(f"[OK] telegram: offset={offset}, {added} new opportunities")
    except Exception as e:
        set_sync_state(conn, "telegram", str(offset), "FAILED", str(e))
        print(f"[ERR] telegram: {e}")


if __name__ == "__main__":
    main()
