# Settings Import Hardening Parent Design

## Role

This parent owns the source requirements, priority order, cross-child contracts, and final
integration review. Product changes belong only to the child tasks.

## Task Tree

```text
07-30-settings-import-hardening (parent)
|-- P0 settings-import-atomicity
|-- P1 settings-certificate-restore-safety
`-- P2 settings-backup-contract-ux
```

The tree records ownership, not an automatic dependency system. The required execution order is
written in every child plan.

## Stable Boundaries

- `app.go` remains the Wails orchestration boundary for native dialogs, events, and RPC DTOs.
- Focused backup parsing and certificate restoration logic may live in `internal/settingsbackup`
  so it can be tested without a Wails runtime.
- `internal/profile.Store` owns profile identity and atomic persistence invariants.
- `SettingsPage` consumes P0 import cancellation without reload or toast, then owns the remaining
  result feedback, progress, and portability guidance in P2.

## Cross-Child Contracts

- P0 establishes complete input validation, conflict semantics, atomic profile persistence, a
  truthful cancellation/count result, and correct no-reload/no-toast UI behavior on cancellation.
- P1 extends the P0 transaction to restore embedded certificate material reliably, including
  failure propagation, owned-artifact cleanup, private permissions, and path containment.
- P2 adds explicit export-cancellation handling and zero-import UI behavior on top of the P0
  result and P1 certificate behavior without duplicating backend validation in React.

## Integration And Rollback

- Integrate and verify one child at a time. A later child may depend on earlier behavior but may
  not require an uncommitted implementation from another child.
- If a child fails review, roll back that child only; already integrated higher-priority fixes
  remain valid.
- Legacy backups remain the supported contract. Versioning and `.pulsardesk.json` migration are
  deferred outside this completed task tree.
