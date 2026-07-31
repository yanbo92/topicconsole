# Harden settings import and restore

## Goal

Coordinate a prioritized set of independently deliverable fixes that make Settings import safe,
atomic, accurately reported, compatible, and understandable. This is the parent task and does not
own product-code implementation.

## Scope Resolution

On 2026-07-31 the user explicitly closed this task tree after the delivered P0 atomic import, P1
certificate restore safety, and the P2 export-cancellation/zero-import slice. The following original
requirements remain recorded but are deferred and do not block completion: backup versioning,
strict certificate export, localized counts/no-change feedback, import/export busy state,
cross-machine path guidance, documentation, and full round-trip coverage.

## Confirmed Problems

- `frontend/src/pages/settings/ui/SettingsPage.tsx:110` treats every nil backend error as a
  successful import, including native-dialog cancellation.
- `app.go:616` decodes arbitrary JSON into the export structure without a format marker, version,
  required-field check, or unknown-field rejection.
- `app.go:635` snapshots existing IDs but does not add newly imported IDs, so duplicate IDs inside
  one file can be persisted.
- `app.go:672` writes certificate material before profile persistence, ignores write errors, and
  derives the destination directory from the untrusted imported profile ID.
- `app.go:681` logs profile creation errors and returns success, allowing partial imports and
  misleading UI feedback.
- Avro schema paths and discovery SSH private-key paths are machine-local references; importing
  them on another machine does not copy the referenced files.
- There are no import/export regression tests.

## Source Requirements

- R1. New exports identify the document as a PulsarDesk settings backup and include an explicit
  supported format version.
- R2. Import accepts the current legacy `connections` envelope while rejecting missing
  `connections`, unsupported versions, unknown fields, trailing JSON, duplicate profile IDs,
  missing profile IDs/names, and inconsistent credential selection.
- R3. Existing local profile IDs remain authoritative. Matching imported profiles are skipped,
  never overwritten, and reported in the result.
- R4. All non-conflicting profiles are validated before mutation. Persistence is one atomic store
  update; certificate or store failure leaves no imported profiles or import-owned artifacts.
- R5. Imported profile IDs are never filesystem path components. Restored certificate material
  uses application-generated paths and mode `0600`.
- R6. Import cancellation is handled end to end: the RPC distinguishes it from completion, and the
  UI performs no profile reload and shows no success or failure toast. Completed imports report
  imported/skipped counts, and a valid empty backup is a completed no-op.
- R7. The UI localizes completed import/export feedback, suppresses export-cancellation toasts,
  reports counts/no-change accurately, and prevents import/export actions from racing an active
  import.
- R8. The UI explains that Avro schema and discovery SSH private-key paths remain machine-local.
- R9. The profile store enforces unique non-empty IDs for create and batch-import paths.
- R10. Regression tests cover versioned and legacy documents, malformed input, identity and
  conflict cases, cancellation, certificate containment and cleanup, store rollback, secret
  inclusion/exclusion, and round-trip restoration.

## Task Map And Priority

| Priority | Child task | Requirement ownership | Delivery value |
| --- | --- | --- | --- |
| P0 | `07-30-settings-import-atomicity` | R2 structural validation; R3; profile-store portion of R4; R6, R9; related R10 | Make the core import workflow reject bad input, avoid partial profile persistence, report real outcomes, and treat cancellation correctly end to end. |
| P1 | `07-30-settings-certificate-restore-safety` | R5; certificate-artifact portion of R4/R10 | Make secret-inclusive backups restore TLS material reliably and fail visibly. |
| P2 | `07-30-settings-backup-contract-ux` | Export-cancellation portion of R7; zero-import portion of R6; focused regressions | Distinguish export cancellation, suppress cancellation feedback, and avoid reload/success on zero imports. |

Priority is based on user-visible backup and restore functionality rather than security severity.
Dependencies are sequential: P0 must be integrated before P1, and P1 before P2. Each child must
remain independently testable and preserve the completed invariants of earlier children.

## Constraints

- The parent is an orchestration and final-review task, not an implementation target.
- Do not add overwrite mode or a conflict-resolution dialog.
- Do not embed Avro schema files or SSH private keys in backups.
- Preserve explicit opt-in handling for plaintext Pulsar tokens, passwords, and certificate data.
- Generated Wails bindings remain derived from Go and are consumed through `@shared/api`.
- Do not commit or push any task in this tree unless separately requested.

## Cross-Child Acceptance Criteria

- [x] AC1: All three child tasks pass their final scoped acceptance criteria and are integrated in priority
      order.
- [x] AC2: P1 and P2 retain P0 validation, conflict, end-to-end import cancellation, count, and
      atomic profile-store semantics.
- [x] AC3: P2 retains P1 certificate path containment, permissions, failure propagation, and
      artifact cleanup behavior.
- [x] AC4: Requirements outside the final user-selected scope are explicitly recorded as deferred.
- [x] AC5: Generated bindings are current; focused tests, `make check`, `make verify`, and
      `git diff --check` pass on the integrated result.
