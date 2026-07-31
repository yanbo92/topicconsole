# Atomic Settings Import Plan

1. [x] Add profile normalization, duplicate-ID enforcement, and one-save batch import with rollback.
2. [x] Add strict legacy-document decoding and complete identity validation.
3. [x] Build the core import transaction while preserving legacy embedded-certificate compatibility.
4. [x] Return cancellation/imported/skipped results and regenerate Wails bindings.
5. [x] Make `SettingsPage` consume import cancellation without reload or toast.
6. [x] Add focused store, decode, conflict, rollback, no-op, backend/frontend cancellation, and success
   tests.
7. [x] Run focused P0 tests, `make generate`, `make check`, `make verify`, and `git diff --check`.

## Progress

- 2026-07-30: completed and pushed the end-to-end cancellation slice in commit `16294a3`.
- Backend coverage verifies a cancelled dialog returns `cancelled` with zero counts and emits no
  import event.
- Frontend coverage verifies cancellation performs no profile reload and shows neither success nor
  failure toast; completed and failed control paths are also covered.
- `make verify` and `git diff --check` passed for the cancellation slice.
- 2026-07-30: completed and pushed steps 1-2 in commit `0023d31`. `profile.Store` now rejects
  duplicate supplied IDs and provides a normalized, one-save batch import with in-memory rollback
  on persistence failure.
- Added `internal/settingsbackup.DecodeLegacy` to reject missing/null `connections`, unknown fields,
  trailing JSON, invalid profile identity, duplicate profile/credential IDs, and unresolved active
  credentials before returning a normalized document.
- Focused package tests, race tests, `make check`, `make verify`, and `git diff --check` pass. The
  core import transaction and its remaining P0 regression tests were still pending at this point.
- 2026-07-30: completed and pushed the core import transaction in commit `0138a25`.
  `app.go` now strictly decodes and classifies the complete legacy document before mutation,
  skips existing local IDs, preserves legacy embedded-certificate behavior, persists new profiles
  through one `ImportBatch`, propagates persistence failures, and emits `profiles:imported` only
  after profiles are added.
- Added backend regressions for invalid input without store/certificate mutation, conflict counts,
  empty and all-skipped no-ops, successful import with embedded certificate data, persistence
  rollback/error propagation, and event behavior.
- Focused package and race tests, `make generate`, `make check`, `make harness-check`, `make verify`,
  and `git diff --check` passed on the final P0 code.

## Rollback Points

- Store invariants and batch persistence are one review unit.
- Decode/import orchestration, the RPC result, and the minimal cancellation UI branch are a second
  review unit.
- Certificate path, permission, and artifact-cleanup changes remain in the P1 child.
