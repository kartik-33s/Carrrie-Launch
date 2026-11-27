#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

cleanup() {
  echo ""
  echo "Stopping CareerLaunch development servers..."
  kill 0 || true
}
trap cleanup EXIT INT TERM

echo "Starting FastAPI backend on http://localhost:8000..."
(
  cd "$ROOT_DIR/backend"
  if [ -d ".venv" ]; then
    # shellcheck disable=SC1091
    source .venv/bin/activate
  fi
  uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
) &

echo "Starting Vite frontend on http://localhost:5173..."
(
  cd "$ROOT_DIR/frontend"
  npm run dev
) &

wait
