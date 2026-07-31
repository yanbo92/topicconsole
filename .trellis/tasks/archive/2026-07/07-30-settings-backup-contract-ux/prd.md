# Handle settings backup cancellation and no-op UX

## Goal

Complete the user-selected P2 slice after P0/P1: export cancellation must be explicit and silent,
and a completed import with zero imported profiles must not refresh profiles or report success.

## Background

- `ExportSettings` previously returned only an error, so native-dialog cancellation was
  indistinguishable from successful completion.
- `SettingsPage` therefore showed an export-success toast after cancellation.
- `runSettingsImport` reloaded profiles and showed success for every non-cancelled result, including
  `imported == 0`.

## Requirements

- P2-R1. `ExportSettings` returns a generated result DTO with `cancelled: true` when the save
  dialog is dismissed, without writing a file.
- P2-R2. Export cancellation produces no success or failure toast; successful export and errors
  retain their existing feedback.
- P2-R3. A completed import with `imported == 0` does not reload profiles or show success.
- P2-R4. Backend and frontend regression tests cover cancellation, success, failure, and zero
  imports; generated Wails bindings remain current.

## Deferred Issues

Recorded by explicit user decision and not part of this completed P2 scope:

- Add a versioned backup envelope and strict version/format dispatch while retaining legacy import.
- Report certificate-read failures and force private permissions when overwriting an export.
- Show localized imported/skipped counts and an explicit no-change message.
- Disable overlapping import/export actions while import is active.
- Explain that Avro schema and discovery SSH private-key paths remain machine-local.
- Add full secret-selection, version compatibility, and round-trip coverage plus durable docs.

## Constraints

- Preserve P0 import cancellation and P1 certificate restore behavior.
- Do not implement deferred issues in this slice.

## Acceptance Criteria

- [x] Export cancellation is explicit at the Go boundary and does not write a file.
- [x] Export cancellation shows no toast; export success and failure remain distinct.
- [x] Zero-import completion does not reload profiles or show success.
- [x] Generated bindings, regression tests, `make verify`, race coverage, and `git diff --check`
      pass.
