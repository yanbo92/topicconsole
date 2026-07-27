# Implementation Plan

1. Extend backend export helpers and tests.
   - Change single-file validation to `jsonl` / `csv`.
   - Add the multi-file request type, directory picker, safe-name validation,
     unique subdirectory creation, writes, and failure cleanup.
   - Cover cancellation, validation, collision suffixes, success, and cleanup.
2. Regenerate Wails bindings with `make generate`.
3. Replace frontend aggregate JSON serialization with JSONL and add per-message
   JSON file serialization and stable filenames.
4. Update stream and search menus, handlers, and Chinese translations to expose
   exactly the three requested modes.
5. Update `.trellis/spec/frontend/message-export.md` to the new contracts.
6. Run focused tests and `make verify`.

## Validation

```bash
go test . -run 'TestSaveMessageExport|TestSaveMessageExportFiles' -count=1
make generate
make verify
```

## Verification Result

- `go test . -run 'TestSaveMessageExport|TestCreateMessageExportDirectory' -count=1`
  passed.
- `make generate` completed and refreshed the Wails RPC/model bindings.
- `make verify` passed the Trellis harness, Go vet/tests, frontend lint, and
  frontend TypeScript/Vite build.
- Static call-site review confirmed that stream filtered/all exports and search
  exports all expose exactly per-message JSON, aggregate JSONL, and aggregate
  CSV through the shared helpers.
- The native directory picker and resulting exported files still require a
  desktop-shell smoke test because browser mode cannot automate the OS dialog.

## Risky Files

- `app.go` and `app_message_export_test.go`: native filesystem boundary.
- `frontend/src/shared/lib/exportMessages.ts`: shared serialization contract.
- Stream/search menu call sites: filtered/all message selection.
- Generated Wails bindings and the message-export code spec.
