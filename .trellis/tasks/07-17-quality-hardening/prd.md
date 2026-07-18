# Quality hardening

## Goal

Close the remaining validation and test-automation gaps that are independent of Pulsar product
decisions. Update the honest scorecard (`.trellis/spec/guides/quality-scorecard.md`) only when
the corresponding checks are durable and repeatable.

## Background

Migrated from the legacy `docs/exec-plans/active/quality-hardening.md` and
`docs/exec-plans/tech-debt-tracker.md` by the docs→.trellis migration. These items improve
validation confidence rather than define product behavior, so they stay separate from Pulsar
product decisions.

## Current Baseline (reviewed 2026-07-19)

- `internal/profile/store_test.go` already covers persisted connection configuration, credential
  tokens, discovery metadata, Avro mappings, and profile ordering.
- `app_auth_test.go` already covers client/admin credential token resolution. The previous
  "secret fallback" wording is obsolete: current tokens are stored directly in the profile JSON.
- Stream and search smoke tests call `StopAll`, but there are no focused manager tests proving
  `Stop`, `StopProfile`, and `StopAll` stop owned sessions and clean their registries.
- `make harness-check` exists locally, while `.github/workflows/build.yml` does not run it.
- Browser smoke validation is documented in `.trellis/spec/guides/self-test-guide.md`, but it is
  still a manual in-app-browser flow rather than a durable command.

## Requirements

1. Add focused stream/search manager lifecycle tests for `Stop`, `StopProfile`, and `StopAll`,
   including registry cleanup. Add profile/auth tests only for concrete gaps found during the
   implementation audit; do not duplicate the baseline above.
2. Add browser-driven smoke coverage for the main shell and connection-settings workflows,
   runnable against the Wails dev endpoint (`.trellis/spec/guides/self-test-guide.md`).
3. Run `make harness-check` in CI so documentation/spec structure drift is caught automatically.
   Prefer a lightweight validation job over coupling it to tag-only packaging.
4. Update the quality scorecard and self-test guide to describe the commands that actually exist.

## Acceptance Criteria

- [ ] Focused stream and search lifecycle tests prove session shutdown and registry cleanup;
      `make check` is green.
- [ ] Existing profile persistence and credential-auth coverage is reviewed, with only identified
      gaps added.
- [ ] A durable browser smoke command covers shell + connection-settings boot/navigation (not
      only the manual in-app browser flow).
- [ ] `make harness-check` is wired into a CI workflow and passes.
- [ ] The quality scorecard and self-test guide match the resulting automation.
- [ ] `make verify` is green end to end.

## Open Questions

- What browser smoke runner should become the durable command rather than a manual in-app
  browser flow?
- Should the lightweight validation job run on pull requests and pushes to `main`, or only on pull
  requests? Decide when implementation starts.

## Notes

- Do not add a generated repository inventory as part of this task; the current doc surface does
  not justify it.
- Related: `.trellis/spec/guides/quality-scorecard.md`, `.trellis/spec/guides/self-test-guide.md`.
