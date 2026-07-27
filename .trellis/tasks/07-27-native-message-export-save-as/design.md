# Design: Native Save As for Message Exports

## Boundaries

- `frontend/src/shared/lib/exportMessages.ts` keeps ownership of JSON and CSV
  serialization so exported content remains compatible.
- `App.SaveMessageExport` is the Wails RPC boundary. It validates the requested
  format, builds native dialog options, asks for a destination, and delegates
  the final write.
- Wails bindings remain generated output and are consumed through
  `frontend/src/shared/api/index.ts`.

## Contract

```text
SaveMessageExport(topic, format, content) -> (saved bool, error)
```

- `format` accepts only `json` or `csv`.
- `saved=false, error=nil` means the user cancelled the dialog.
- `saved=true, error=nil` means the selected file was written successfully.
- Any dialog or filesystem failure returns `saved=false` plus an error.

## Data Flow

1. A stream or search export menu chooses JSON or CSV.
2. The existing frontend formatter serializes the selected message array.
3. The frontend calls `SaveMessageExport` through `@shared/api`.
4. Go opens `runtime.SaveFileDialog` with a safe topic-derived default filename
   and matching file filter.
5. On selection, Go writes the supplied content with mode `0600`.
6. The frontend shows success only when the RPC returns `true`; errors use a
   toast and cancellation stays silent.

## Compatibility And Risk

- The serialized JSON/CSV bytes remain unchanged; only destination handling
  moves from the WebView to native Wails/Go APIs.
- Topic names contain URI separators, so only the final topic segment is used
  and characters invalid on common desktop filesystems are replaced.
- The dialog and writer are passed into an unexported helper for deterministic
  unit tests without opening native UI.

## Rollback

The change is isolated to one RPC, generated bindings, the shared export helper,
and export call-site feedback. Reverting those files restores the HTML download
behavior without data migration.
