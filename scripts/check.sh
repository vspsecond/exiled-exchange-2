#!/usr/bin/env bash
# Checks for the lite branch. The same script runs locally, in Lite CI and in
# the upstream sync (see exile-lens/docs/CONVENTIONS.md).
set -euo pipefail
command -v npm >/dev/null || export PATH="/c/Program Files/nodejs:$PATH"
cd "$(dirname "$0")/../renderer"
if [ -n "${CI:-}" ] || [ ! -d node_modules ]; then npm ci --no-audit --no-fund; fi
npm run lint
npm run build
npx vitest run
