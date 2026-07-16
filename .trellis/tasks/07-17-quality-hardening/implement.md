# Implement — Quality hardening

Ordered steps derived from the legacy `quality-hardening.md` plan. Verify after each.

## Step 1 — Focused Go coverage
- Cover profile persistence, secret fallback behavior, stream session teardown, search session
  teardown.
- Target packages: `internal/profile`, `internal/config`, `internal/stream`, `internal/search`.
- Verify: `make check`

## Step 2 — Browser-driven smoke test
- Add a runnable smoke test for the main shell + settings boot/navigation.
- Keep it against the Wails dev endpoint (`http://localhost:34115/`), per
  `.trellis/spec/guides/self-test-guide.md` — not the raw Vite watcher port.
- Verify: `make dev`, then the new smoke command.

## Step 3 — CI for harness-check
- Add `make harness-check` to the repository CI workflow (and a lint/local equivalent).
- Resolve the open question of which workflow owns it if several exist.
- Verify: the CI workflow run is green + local `make harness-check`.

## Step 4 — Conditional generated inventory
- Only revisit if the doc surface grows enough to remove real maintenance cost.
- If added, place a machine-readable artifact under `.trellis/`.
- Verify: `make harness-check`

## Decisions
- These items stay separate from Pulsar product decisions (validation confidence, not product
  behavior).
- The generated inventory remains conditional until justified.

## Rollback points
- Each step is independently revertible via git.
