#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PY="${APPJ_PYTHON:-/Users/henil/Downloads/cold mail/.venv/bin/python}"
HOST="${HUB_HOST:-127.0.0.1}"
PORT="${HUB_PORT:-8000}"

if [ ! -d "$ROOT/frontend/dist" ]; then
  echo "[hub] Building frontend..."
  (cd "$ROOT/frontend" && npm run build)
fi

echo "[hub] Starting appj Hub at http://${HOST}:${PORT}"
if [ "$HOST" = "0.0.0.0" ] && [ -z "${HUB_TOKEN:-}" ] && ! grep -qE '^HUB_TOKEN=.+' "$ROOT/hub/.env" 2>/dev/null; then
  echo "[WARN] HUB_TOKEN is empty while binding 0.0.0.0. Set HUB_TOKEN in hub/.env for Tailscale/LAN protection."
fi

exec "$PY" -m uvicorn hub.api:app --host "$HOST" --port "$PORT"
