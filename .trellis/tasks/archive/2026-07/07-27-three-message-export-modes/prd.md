# Three message export modes

## Goal

Replace the current JSON/CSV export choices with three explicit modes that
cover individual-message files and aggregate analysis formats.

## Background

- Stream and search exports currently share `frontend/src/shared/lib/exportMessages.ts`.
- The current native backend contract saves one serialized payload through
  `App.SaveMessageExport` and `runtime.SaveFileDialog`.
- `PulsarMessage` exposes partition, ledger ID, entry ID, and batch index, which
  together can provide stable per-message filenames.

## Requirements

- Both stream and search export menus must expose exactly three formats:
  - one JSON file per message;
  - one aggregate JSONL file;
  - one aggregate CSV file.
- Filtered-versus-all stream export grouping must remain intact.
- Aggregate JSONL must contain one complete serialized `PulsarMessage` object
  per line with no surrounding array.
- Aggregate CSV must preserve the current header and row encoding.
- Per-message JSON files must each contain one pretty-printed
  `PulsarMessage` object and use a stable collision-resistant filename derived
  from partition and message ID fields.
- Per-message JSON export must ask for a parent directory, create a dedicated
  topic-and-timestamp subdirectory, and write all files inside it.
- A failed multi-file write must remove the newly created export subdirectory
  so callers never see a partially completed export.
- Native directory/file dialogs and all filesystem writes must remain in the Go
  backend; the frontend owns message serialization.
- Cancelling any native dialog must remain silent and create no output.
- Failures must use the existing export error toast; success is reported only
  after all requested files are written.

## Acceptance Criteria

- [x] Export menus show per-message JSON, aggregate JSONL, and aggregate CSV,
  with matching Chinese translations.
- [x] Per-message JSON export writes exactly one valid `.json` file for each
  selected message.
- [x] JSONL export writes one valid JSON object per line and the line count
  equals the selected message count.
- [x] CSV output remains byte-compatible with the existing formatter.
- [x] Filtered and all-message menu sections export the intended message set.
- [x] Stream and search use the same shared export helpers and native backend
  contract.
- [x] Backend tests cover directory cancellation, multi-file success, partial
  write failure, filename safety, and the existing single-file paths.
- [x] Generated bindings, Go checks, frontend lint, and frontend build pass.

## Out Of Scope

- ZIP packaging.
- Streaming buffers incrementally to disk while messages are still arriving.
- Changing the fields exported in JSON/JSONL/CSV.
