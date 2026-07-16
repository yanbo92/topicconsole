# Quality hardening

## Goal

Drain the open validation and test-coverage debt that is independent of the Pulsar product
decisions. Raise the honest scorecard (`.trellis/spec/guides/quality-scorecard.md`) from
yellow/red to green on the items below.

## Background

Migrated from the legacy `docs/exec-plans/active/quality-hardening.md` and
`docs/exec-plans/tech-debt-tracker.md` by the docs→.trellis migration. These items improve
validation confidence rather than define product behavior, so they stay separate from Pulsar
product decisions.

## Requirements

1. Focused Go tests for profile persistence, secret fallback behavior, and stream/search
   lifecycle teardown.
2. Browser-driven smoke coverage for the main shell and settings workflows, runnable against
   the Wails dev endpoint (`.trellis/spec/guides/self-test-guide.md`).
3. `make harness-check` runs in CI so documentation/spec structure drift is caught
   automatically.
4. (Conditional) A generated repo inventory artifact, only if the doc surface grows enough to
   justify it.

## Acceptance Criteria

- [ ] Go coverage exists for profile persistence, secret fallback, stream session teardown,
      and search session teardown → `make check` green.
- [ ] A durable browser smoke command covers shell + settings boot/navigation (not only the
      manual in-app browser flow).
- [ ] `make harness-check` is wired into a CI workflow and passes.
- [ ] `make verify` is green end to end.

## Open Questions

- Which CI workflow should own `make harness-check` if multiple workflows exist?
- What browser smoke runner should become the durable command rather than a manual in-app
  browser flow?

## Notes

- The generated inventory remains conditional; do not add it until the doc surface needs it.
- Related: `.trellis/spec/guides/quality-scorecard.md`, `.trellis/spec/guides/self-test-guide.md`.
