# Native Message Export

## 1. Scope / Trigger

Use this contract whenever a desktop workflow exports buffered message data to
a local file. Wails WebViews must not rely on browser-only Blob downloads
because the embedded shell does not provide a reliable destination path.

## 2. Signatures

Backend RPC:

```go
func (a *App) SaveMessageExport(topic, format, content string) (bool, error)
```

Frontend helpers:

```ts
exportAsJson(messages: PulsarMessage[], topic: string): Promise<boolean>
exportAsCsv(messages: PulsarMessage[], topic: string): Promise<boolean>
```

## 3. Contracts

- `format` is exactly `json` or `csv`.
- The frontend owns serialization and passes the complete file content.
- Go opens `runtime.SaveFileDialog` with a safe topic-derived filename and a
  matching file filter, then writes the selected path with mode `0600`.
- `true, nil` means the file was written; `false, nil` means the user cancelled.
- Frontend callers show success only for `true`, stay silent for cancellation,
  and show the returned error through the existing toast pattern.
- Public RPC bindings are regenerated and consumed through `@shared/api`.

## 4. Validation & Error Matrix

| Condition | Result |
| --- | --- |
| `format` is not `json` or `csv` | Reject before opening the dialog |
| Save dialog returns an error | Return `false` with wrapped dialog error |
| Save dialog returns an empty path | Return `false, nil`; do not write |
| File write fails | Return `false` with wrapped write error |
| File write succeeds | Return `true, nil` |

## 5. Good / Base / Bad Cases

- Good: JSON export opens Save As, writes pretty-printed JSON, and reports
  success after the write completes.
- Base: cancelling Save As closes the flow without a file or toast.
- Bad: an HTML `<a download>` Blob path appears to run but may not create a
  discoverable file in the desktop WebView.

## 6. Tests Required

- Go unit tests inject the dialog and writer and assert success content,
  permissions, cancellation, invalid format, dialog failure, and write failure.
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
const saved = await SaveMessageExport(topic, 'json', content)
if (saved) toast.success(t('Messages exported'))
```
