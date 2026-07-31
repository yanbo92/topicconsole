# Atomic Settings Import Design

## Boundaries

- `app.go` owns native dialog orchestration, event emission, and the RPC result DTO.
- `internal/settingsbackup` owns pure decode, validation, conflict classification, and import
  orchestration.
- `internal/profile.Store` owns unique IDs and atomic persistence.
- `SettingsPage` owns the P0 cancellation branch: stop the pending state without reloading profiles
  or showing a toast.

## Cancellation Contract

1. An empty native-dialog path returns `cancelled` without parsing or emitting an import event.
2. `SettingsPage` consumes `cancelled` as a silent user action: no `loadProfiles`, success toast,
   or failure toast.
3. Backend result and frontend side effects are both covered by focused regression tests.

## Import Transaction

1. Strictly decode and validate the complete legacy document.
2. Partition existing-ID conflicts from new profiles.
3. Translate validated entries while preserving the existing legacy certificate-data behavior.
4. Append all new profiles through one locked store operation and one atomic save.
5. On store failure, restore the prior in-memory store state.
6. Return imported/skipped counts and emit the event only when `imported > 0`.

## Store Invariant

Both `Create` and batch import enforce unique non-empty IDs under the store lock. The app may
prefilter known conflicts for skip semantics, but the store repeats the invariant to handle races.

## Compatibility

P0 reads the current legacy `connections` envelope. P1 extends this transaction with reliable
certificate artifact handling. P2 adds the versioned envelope without changing the validation,
conflict, persistence, or result semantics established here.
