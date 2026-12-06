#!/usr/bin/env bash
# Install into this checkout only.
set -euo pipefail
cd "$(dirname "$0")/.."

dfc_python=${DFC_PYTHON:-python3}
if ! command -v "$dfc_python" >/dev/null || ! "$dfc_python" -c 'import sys, venv; sys.exit(sys.version_info < (3, 12))'; then
    echo "Python 3.12+ with venv is required. Set DFC_PYTHON if needed. See docs/ADMIN_INSTALL.md." >&2
    exit 1
fi
if ! command -v npm >/dev/null || ! command -v node >/dev/null || ! node -e '
    const [major, minor] = process.versions.node.split(".").map(Number);
    process.exit(major >= 23 || (major === 22 && minor >= 12) || (major === 20 && minor >= 19) ? 0 : 1);
'; then
    echo "Node.js 22.12+ (or Node.js 20.19+) and npm are required. See docs/ADMIN_INSTALL.md." >&2
    exit 1
fi
if [[ -x .venv/bin/python ]] && ! .venv/bin/python -c 'import sys; sys.exit(sys.version_info < (3, 12))'; then
    echo "Move the old .venv aside before upgrading Python. See docs/ADMIN_INSTALL.md." >&2
    exit 1
fi
if ! "$dfc_python" -m venv .venv; then
    echo "Could not create .venv. On Ubuntu install python3-venv (see docs/ADMIN_INSTALL.md)." >&2
    exit 1
fi
.venv/bin/python -m pip install --no-input --upgrade "pip==26.2" "setuptools==84.1.0"
.venv/bin/python -m pip install --no-input -r backend/requirements.txt
.venv/bin/python -m pip check
(cd frontend && npm ci --no-audit --no-fund && npm run build)
(cd backend && ../.venv/bin/python -m dfc engines)
