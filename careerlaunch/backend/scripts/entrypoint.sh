#!/usr/bin/env sh
set -eu

if [ "${RUN_MIGRATIONS_ON_STARTUP:-false}" = "true" ]; then
  echo "[entrypoint] Running safe pre-start database migrations..."
  python /app/scripts/migrate.py
fi

if [ "${SEED_INTERNSHIPS_ON_STARTUP:-false}" = "true" ]; then
  echo "[entrypoint] Checking idempotent internship seed..."
  python -m app.db.seed
fi

echo "[entrypoint] Starting CareerLaunch FastAPI server on port ${API_PORT:-8001}..."
exec uvicorn app.main:app \
  --host "${API_HOST:-0.0.0.0}" \
  --port "${API_PORT:-8001}" \
  --workers "${UVICORN_WORKERS:-1}" \
  --proxy-headers \
  --forwarded-allow-ips "${FORWARDED_ALLOW_IPS:-127.0.0.1,::1}" \
  --timeout-graceful-shutdown "${GRACEFUL_SHUTDOWN_TIMEOUT:-30}"
