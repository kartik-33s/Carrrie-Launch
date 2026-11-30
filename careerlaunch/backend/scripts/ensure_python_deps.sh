#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
VENV_DIR="${BACKEND_DIR}/.venv"
VENV_PYTHON="${VENV_DIR}/bin/python"
VENV_UVICORN="${VENV_DIR}/bin/uvicorn"
REQ_FILE="${BACKEND_DIR}/requirements.txt"

# Fast path: exit immediately if .venv already has uvicorn and required runtime packages
if [ -x "${VENV_UVICORN}" ] && [ -x "${VENV_PYTHON}" ]; then
  if "${VENV_PYTHON}" -c "import fastapi, uvicorn, sqlalchemy, psycopg2, alembic, bcrypt" >/dev/null 2>&1; then
    echo "[python-setup] Backend virtualenv already ready."
    exit 0
  fi
fi

echo "[python-setup] Bootstrapping FastAPI backend virtualenv..."

# Ensure python3-venv and python3-pip are available if missing
if ! python3 -m venv --help >/dev/null 2>&1 || ! python3 -m pip --version >/dev/null 2>&1; then
  if command -v apt-get >/dev/null 2>&1 && [ "$(id -u)" -eq 0 ]; then
    export DEBIAN_FRONTEND=noninteractive
    apt-get update -qq
    apt-get install -y -qq --no-install-recommends python3-pip python3-venv >/dev/null
    rm -rf /var/lib/apt/lists/*
  else
    echo "[python-setup] Error: python3-venv/python3-pip unavailable and cannot install via apt-get." >&2
    exit 1
  fi
fi

if [ ! -d "${VENV_DIR}" ]; then
  python3 -m venv "${VENV_DIR}"
fi

"${VENV_DIR}/bin/pip" install --no-cache-dir --prefer-binary -q -r "${REQ_FILE}"
echo "[python-setup] Backend dependencies installed successfully."
