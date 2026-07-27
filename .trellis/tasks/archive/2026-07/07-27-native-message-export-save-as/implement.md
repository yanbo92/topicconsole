# Implementation Plan

1. Add and test the backend save helper and `App.SaveMessageExport` RPC.
   - Validate `json` / `csv` before opening the dialog.
   - Build a safe default filename and format-specific filter.
   - Treat an empty selected path as cancellation.
   - Write selected content with `0600` permissions.
2. Run `make generate` and consume the binding through `@shared/api`.
3. Replace Blob-anchor downloads in `exportMessages.ts` with serialized-content
   calls to the new RPC.
4. Update stream and search export call sites to show success/error toasts while
   leaving cancellation silent.
5. Verify with focused Go tests, `make check`, `make frontend-lint`, and
   `make frontend-build`.

## Risky Files

- `app.go`: public Wails surface and native dialog behavior.
- `frontend/src/shared/lib/exportMessages.ts`: shared by stream and search.
- `frontend/wailsjs/`: generated bindings must match the Go method signature.

## Validation

```bash
go test . -run 'TestSaveMessageExport' -count=1
make generate
make check
make frontend-lint
make frontend-build
```

## Verification Result

- `go test . -run 'TestSaveMessageExport' -count=1` passed.
- `make generate` refreshed `App.js` and `App.d.ts` with the new RPC.
- `make verify` passed the Trellis harness, Go vet/tests, frontend lint, and
  frontend TypeScript/Vite build.
- Wails dev mode started successfully and served the bound-method bridge at
  `http://localhost:34115/` (HTTP 200). Automated interaction with the native
  macOS save panel was unavailable because this session has no browser binding
  or accessibility permission; the runtime call and dialog options are covered
  at the Go boundary.
- The user completed the native-shell export test successfully on 2026-07-27.
