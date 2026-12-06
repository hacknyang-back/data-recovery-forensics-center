#!/usr/bin/env bash
# Start DFC on 127.0.0.1:${DFC_PORT:-8760}. Override DFC_PORT / DFC_HOST / DFC_DATA_DIR as needed.
cd "$(dirname "$0")/../backend" && exec ../.venv/bin/python -m dfc serve
