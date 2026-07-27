# Native save-as for message exports

## Goal

Make message export reliable in the desktop app by asking the user where to
save the file and writing it through the Go backend instead of relying on an
HTML download link inside the embedded WebView.

## Background

- Stream and search exports currently call `frontend/src/shared/lib/exportMessages.ts`,
  which creates a Blob and clicks an `<a download>` element.
- The current implementation supplies a filename but no native filesystem
  destination, so Wails desktop exports may not create a discoverable file.
- `app.go:278` already establishes the repository pattern for native exports:
  `runtime.SaveFileDialog` followed by `os.WriteFile`.

## Requirements

- Both JSON and CSV message exports must open the operating system's native
  Save As dialog.
- The dialog must suggest a filesystem-safe filename derived from the topic and
  selected format, and show a matching JSON or CSV file filter.
- After the user chooses a path, the Go backend must write the exact serialized
  content produced by the existing frontend export formatter.
- Cancelling the dialog must not create a file or show a success message.
- Dialog or write failures must be surfaced to the user through the existing
  toast pattern.
- Stream exports must preserve the existing filtered-versus-all selection.
- Search-result exports must use the same native save path.
- Frontend code must access the new Wails method only through `@shared/api`, and
  generated bindings must be refreshed with `make generate`.

## Acceptance Criteria

- [x] Choosing JSON export opens a native Save As dialog with a `.json` default
  filename; choosing a destination creates a file containing the existing
  pretty-printed JSON payload.
- [x] Choosing CSV export opens a native Save As dialog with a `.csv` default
  filename; choosing a destination creates a file containing the existing CSV
  header and rows.
- [x] Cancelling either dialog returns without writing or reporting success.
- [x] Invalid export formats are rejected before a dialog or file write.
- [x] Stream filtered/all menu behavior and search export behavior remain
  unchanged apart from the native save flow.
- [x] Focused Go tests cover success, cancellation, invalid format, dialog
  failure, and write failure.
- [x] `make generate`, Go checks, frontend lint, and frontend build pass.

## Out Of Scope

- Remembering a custom export directory between launches.
- Changing JSON or CSV schemas.
- Adding background export progress or streaming very large buffers directly to
  disk.
