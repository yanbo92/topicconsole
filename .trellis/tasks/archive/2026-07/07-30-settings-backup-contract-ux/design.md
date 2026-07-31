# Settings Backup Cancellation And No-op Design

## Backend Contract

`ExportSettings` returns `ExportSettingsResult{Cancelled bool}`. The native save-dialog boundary is
the only authority for deciding cancellation. A dismissed dialog returns `cancelled: true` before
profile access or file writes; dialog and write errors remain RPC failures.

## UI Contract

- `runSettingsExport` owns completed/cancelled/failed branching outside the React component.
- Export cancellation invokes no toast callback.
- `runSettingsImport` returns before profile reload and success feedback when `imported == 0`.
- Generated Wails files remain derived from Go and are consumed through `@shared/api`.

## Deferred Boundary

Backup versioning, stricter secret export, count/no-change localization, busy state, portability
guidance, and round-trip documentation/tests are recorded follow-ups and are intentionally absent
from this implementation.
