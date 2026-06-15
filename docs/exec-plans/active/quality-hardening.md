# Quality Hardening

## Goal

Drain the open validation and test-coverage debt that is independent of the Pulsar product decisions.

## Scope

- Focused Go tests for profile persistence, secret fallback behavior, and stream/search lifecycle teardown.
- Browser-driven smoke coverage for the main shell and settings workflows.
- CI coverage for `make harness-check`.
- Optional generated repo inventory under `docs/generated/` if the docs surface grows enough to justify it.

## Steps

1. Add focused Go coverage for persistence and lifecycle behavior.
   - Cover profile persistence, secret fallback behavior, stream session teardown, and search session teardown.
   - Verify: `make check`

2. Add a browser-driven smoke test for shell and settings workflows.
   - Keep it runnable against the Wails dev endpoint used by the existing self-test docs.
   - Verify: `make dev`, then the browser smoke command documented in `docs/SELF_TEST.md`

3. Run documentation harness checks in CI.
   - Add `make harness-check` to the repository CI workflow.
   - Verify: the CI workflow lint or a local equivalent plus `make harness-check`

4. Revisit generated repo inventory only if the docs surface grows.
   - Add a machine-readable artifact under `docs/generated/` only when it removes real maintenance cost.
   - Verify: `make harness-check`

## Decisions

- These items stay separate from Pulsar product decisions because they improve validation confidence rather than define product behavior.
- The generated inventory remains conditional; it should not be added until the docs surface needs it.

## Open Questions

- Which CI workflow should own `make harness-check` if multiple workflows exist?
- What browser smoke runner should become the durable command rather than a manual in-app browser flow?
