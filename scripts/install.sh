#!/usr/bin/env bash
# Reproducible user-level install: no sudo, no global changes. Optional system engines are listed, not installed.
set -euo pipefail
cd "$(dirname "$0")/.."
python3 -m venv .venv
.venv/bin/pip install -q --upgrade pip
.venv/bin/pip install -q -r backend/requirements.txt
(cd frontend && npm ci --silent && npm run build --silent)
echo "== engines =="
(cd backend && ../.venv/bin/python -m dfc engines)
echo "Optional (needs sudo, adds features): sudo apt install testdisk gddrescue smartmontools libimage-exiftool-perl"
