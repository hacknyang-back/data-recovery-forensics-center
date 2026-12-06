#!/usr/bin/env bash
# Start the local DFC instance. Override DFC_PORT and DFC_DATA_DIR as needed.
set -euo pipefail
cd "$(dirname "$0")/../backend"
if [[ ! -x ../.venv/bin/python || ! -f ../frontend/dist/index.html ]]; then
    echo "Run ./scripts/install.sh from the checkout first." >&2
    exit 1
fi
umask 077
exec ../.venv/bin/python -m dfc serve
