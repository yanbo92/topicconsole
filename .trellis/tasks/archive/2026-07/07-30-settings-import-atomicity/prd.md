# Validate settings imports and persist profiles atomically

## Goal

Make the core restore workflow dependable: reject malformed or duplicate input before mutation,
avoid partially persisted profiles, expose a truthful result, and ensure cancelling the native
dialog produces no reload or misleading toast.

## Background

- `app.go:630` decodes directly into the legacy structure without full structural validation.
- `app.go:635` records only pre-existing IDs, allowing duplicates within one import document.
- `app.go:681` saves profiles one at a time, swallows create errors, and still returns success.
- `internal/profile/store.go:148` does not reject a caller-supplied duplicate ID and does not
  provide atomic batch append.

## Requirements

- P0-R1. Decode one JSON value and reject missing `connections`, unknown fields, trailing content,
  duplicate profile IDs, missing IDs/names, duplicate/empty credential IDs, and a selected
  credential ID that does not exist.
- P0-R2. Validate and classify the complete document before certificate or profile mutation.
- P0-R3. Skip existing local profile IDs without overwriting them and report the skipped count.
- P0-R4. Add a store-level atomic batch import that rejects empty/duplicate/conflicting IDs and
  restores in-memory state when persistence fails. `Create` must also reject duplicate supplied
  IDs.
- P0-R5. Return a Wails result that distinguishes cancellation and reports imported/skipped counts;
  emit the import event only when profiles were added. `SettingsPage` must consume cancellation by
  performing no profile reload and showing no success or failure toast.
- P0-R6. Preserve compatibility with embedded certificate data without expanding certificate path,
  permission, failure-propagation, or artifact-cleanup behavior; those guarantees belong to P1.
- P0-R7. Add focused tests for invalid identity, duplicates, conflicts, empty/no-op import, backend
  cancellation results, frontend cancellation behavior, store failure rollback, and successful
  batch import.

## Constraints

- Continue reading the legacy `connections` document; the format/version envelope belongs to P2.
- Do not add overwrite or conflict-resolution behavior.
- Do not implement completed-import count/no-change text, localization, busy-state changes, or
  portability guidance in this child; P0 frontend scope is limited to silent import cancellation.
- Do not broaden this child into certificate path, permission, or artifact-cleanup work; that is P1.
- Do not commit or push unless separately requested.

## Acceptance Criteria

- [x] Invalid input fails before filesystem or store mutation.
- [x] Existing IDs are skipped and counted; duplicate imported IDs cannot be persisted.
- [x] Batch persistence performs one save and restores the prior in-memory state on failure.
- [x] Cancellation, empty import, imported count, and skipped count are distinguishable in the RPC
      result.
- [x] Cancelling import causes no profile reload and no success or failure toast.
- [x] Focused P0 tests, generated bindings, `make check`, `make verify`, and `git diff --check`
      pass.
