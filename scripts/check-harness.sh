#!/usr/bin/env sh
# Validates the .trellis/-based doc/spec structure (existence + cross-links).
# Maintenance gotcha: when you change AGENTS.md, ARCHITECTURE.md, or the
# .trellis/spec topology (rename/add/remove a required file), update BOTH the
# existence list and the check_ref assertions below in the same change.
# Otherwise this harness fails silently — that is exactly how the Trellis
# adoption broke it before (AGENTS.md was rewritten and no longer contained
# the old `docs/...` strings this script used to require).
set -eu

ROOT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$ROOT_DIR"

missing=0

check_exists() {
  path="$1"
  if [ ! -e "$path" ]; then
    echo "missing required harness path: $path" >&2
    missing=1
  fi
}

check_ref() {
  file="$1"
  pattern="$2"
  if ! grep -Fq "$pattern" "$file"; then
    echo "missing required reference in $file: $pattern" >&2
    missing=1
  fi
}

while IFS= read -r path; do
  [ -n "$path" ] || continue
  check_exists "$path"
done <<'EOF'
AGENTS.md
ARCHITECTURE.md
.trellis/spec/frontend/index.md
.trellis/spec/frontend/avro-local-schema-ui.md
.trellis/spec/guides/index.md
.trellis/spec/guides/core-beliefs.md
.trellis/spec/guides/product-sense.md
.trellis/spec/guides/core-experience.md
.trellis/spec/guides/security-guidelines.md
.trellis/spec/guides/reliability-guidelines.md
.trellis/spec/guides/self-test-guide.md
.trellis/spec/guides/quality-scorecard.md
.trellis/spec/guides/pulsar-reference.md
.trellis/spec/guides/execution-plans.md
.trellis/tasks/07-17-quality-hardening/prd.md
EOF

check_ref AGENTS.md ".trellis/"
check_ref ARCHITECTURE.md "spec/guides/security-guidelines.md"
check_ref ARCHITECTURE.md "spec/guides/reliability-guidelines.md"
check_ref .trellis/spec/guides/index.md "core-beliefs.md"
check_ref .trellis/spec/guides/index.md "security-guidelines.md"
check_ref .trellis/spec/frontend/index.md "avro-local-schema-ui.md"

if [ "$missing" -ne 0 ]; then
  exit 1
fi

echo "harness docs OK"
