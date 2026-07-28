# Native Message Export

## 1. Scope / Trigger

Use this contract whenever a desktop workflow exports buffered message data to
local files. Wails WebViews must not rely on browser-only Blob downloads
because the embedded shell does not provide a reliable destination path.

## 2. Signatures

Backend RPC:

```go
func (a *App) SaveMessageExport(topic, format, content string) (bool, error)
func (a *App) SaveMessageExportFiles(topic string, files []MessageExportFile) (bool, error)
```

Frontend helpers:

```ts
exportAsJsonFiles(messages: PulsarMessage[], topic: string): Promise<boolean>
exportAsJsonl(messages: PulsarMessage[], topic: string): Promise<boolean>
exportAsCsv(messages: PulsarMessage[], topic: string): Promise<boolean>
```

## 3. Contracts

- Single-file `format` is exactly `jsonl` or `csv`.
- The frontend owns serialization and passes the complete file content.
- Go opens `runtime.SaveFileDialog` with a safe topic-derived filename and a
  matching file filter. It writes and syncs a same-directory temporary file
  with mode `0600`, then atomically replaces the selected path. A failed write,
  sync, or replacement preserves any existing destination file.
- Per-message JSON export sends safe basename/content pairs. Go opens
  `runtime.OpenDirectoryDialog`, creates a private topic-and-timestamp
  subdirectory, and removes that directory if any file write fails.
- The Settings preference for value-only JSON files defaults to enabled. When
  enabled, each valid JSON `detailValue ?? value` becomes that file's complete
  formatted content; a non-JSON value falls back to the complete serialized
  `PulsarMessage`. Disabling the preference always writes the complete message
  envelope.
- This preference affects only per-message JSON files. JSONL and CSV retain
  their aggregate message-envelope contracts.
- `true, nil` means the file was written; `false, nil` means the user cancelled.
- Frontend callers show success only for `true`, stay silent for cancellation,
  and show the returned error through the existing toast pattern.
- Public RPC bindings are regenerated and consumed through `@shared/api`.

## 4. Validation & Error Matrix

| Condition | Result |
| --- | --- |
| `format` is not `jsonl` or `csv` | Reject before opening the dialog |
| Save dialog returns an error | Return `false` with wrapped dialog error |
| Save dialog returns an empty path | Return `false, nil`; do not write |
| Temporary file write or sync fails | Remove the temporary file, preserve any existing destination, and return `false` with a wrapped error |
| Atomic replacement fails | Remove the temporary file, preserve any existing destination, and return `false` with a wrapped error |
| File write succeeds | Return `true, nil` |
| Multi-file list is empty | Reject before opening the directory dialog |
| Multi-file name is unsafe, non-JSON, or duplicated | Reject before opening the directory dialog |
| Directory dialog returns an empty path | Return `false, nil`; create nothing |
| A multi-file write fails | Remove the new export directory and return an error |

## 5. Good / Base / Bad Cases

- Good: JSONL/CSV opens Save As; per-message JSON asks for a parent directory
  and creates one isolated export subdirectory. Overwriting a single-file
  export replaces it atomically and resets its permissions to `0600`.
- Base: cancelling Save As closes the flow without a file or toast.
- Bad: an HTML `<a download>` Blob path appears to run but may not create a
  discoverable file in the desktop WebView.

## 6. Tests Required

- Go unit tests inject dialogs and writers and assert single/multi-file content,
  permissions, cancellation, validation, collision suffixes, failure cleanup,
  atomic overwrite, and preservation of an existing file on replace failure.
- Frontend lint and build verify the generated binding signature and call sites.
- A native-shell smoke test confirms the real Save As panel and selected file.

## 7. Wrong vs Correct

Wrong:

```ts
const url = URL.createObjectURL(new Blob([content]))
anchor.href = url
anchor.download = filename
anchor.click()
```

Correct:

```ts
const saved = await SaveMessageExport(topic, 'jsonl', content)
if (saved) toast.success(t('Messages exported'))
```
