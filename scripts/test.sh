#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
(cd backend && ../.venv/bin/python -m pytest -q tests)
(cd frontend && npx tsc --noEmit -p .)
(cd backend && ../.venv/bin/python -m dfc accuracy)
