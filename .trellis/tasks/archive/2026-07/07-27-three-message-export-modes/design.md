# Design: Three Message Export Modes

## Boundaries

- `frontend/src/shared/lib/exportMessages.ts` owns JSON, JSONL, and CSV
  serialization plus per-message filename construction.
- `App.SaveMessageExport` continues to own single-file JSONL/CSV Save As flows.
- A new `App.SaveMessageExportFiles` RPC owns native parent-directory selection,
  creation of an isolated export subdirectory, and all per-message file writes.
- Both RPCs return `false, nil` for user cancellation and surface other errors.

## Contracts

```text
SaveMessageExport(topic, format, content) -> (saved bool, error)
format: jsonl | csv

SaveMessageExportFiles(topic, files[]) -> (saved bool, error)
files[]: { filename: string, content: string }
```

- Each multi-file name is a basename ending in `.json`; path separators,
  duplicates, empty names, and empty file lists are rejected before a dialog.
- Filenames use a zero-padded sequence plus partition, ledger, entry, and batch
  identifiers so duplicate message IDs in one buffer still produce distinct
  files.
- The backend creates `<safe-topic>-<timestamp>` under the selected parent,
  adding a numeric suffix only if that directory already exists.
- Files are mode `0600`; the export directory is mode `0700`.
- If any write fails, the backend removes the new export directory and returns
  an error.

## Data Flow

1. The menu chooses per-message JSON, aggregate JSONL, or aggregate CSV.
2. The frontend serializes exactly the selected filtered/all/search message set.
3. JSONL/CSV call the single-file RPC and open Save As.
4. Per-message JSON calls the multi-file RPC and opens a directory picker.
5. The frontend reports success only when the backend returns `true`; cancel is
   silent and failures use the existing export error toast.

## Compatibility

- CSV bytes remain unchanged.
- The previous aggregate JSON array option is intentionally replaced by JSONL.
- Filtered/all grouping and search exports retain their current message-source
  behavior.

## Rollback

The change is isolated to the two export RPCs, shared serializers, generated
bindings, menu labels, tests, and the message-export code spec.
