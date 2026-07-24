#!/usr/bin/env sh
# Runs the lightweight, discoverable Trellis context checks.
set -eu

ROOT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$ROOT_DIR"

exec python3 "$ROOT_DIR/scripts/check-trellis-context.py"
