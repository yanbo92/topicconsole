# Connector Editor MVP Implementation Plan

## 1. Backend source model and validation

- [x] Add connector source DTOs and safe filename validation.
- [x] Refactor HCL parsing just enough to expose structured diagnostics while preserving current loader errors.
- [x] Add directory listing and source reading, including malformed files.
- [x] Verify with focused connector source tests.

## 2. Atomic mutation and hot reload

- [x] Retain the connectors directory on `discovery.Manager`.
- [x] Add complete-map reload with a short locked swap and serialize concurrent source mutations.
- [x] Add validated atomic save and bundled restore.
- [x] Test invalid-save preservation, traversal rejection, restore, immediate list/runtime updates, and concurrent mutation consistency.

## 3. Wails API and generated bindings

- [x] Add thin `App` methods for list/read/validate/save/restore.
- [x] Run `make generate` and treat `frontend/wailsjs` as generated output.
- [x] Confirm generated DTO and method names are usable through `@shared/api`.

## 4. Offline Monaco integration

- [x] Add `monaco-editor` and `@monaco-editor/react` dependencies.
- [x] Configure the Vite editor worker locally and explicitly avoid the wrapper's CDN loader.
- [x] Add the Settings Connector card and `ConnectorSourceDialog`.
- [x] Implement file selection, dirty/discard handling, debounced validation with stale-response protection, markers, diagnostics, save, and restore confirmation.

## 5. Verification and finish

- [x] Run focused Go tests while implementing.
- [x] Run `go test -race ./internal/discovery -count=1`.
- [x] Run frontend lint and build, confirming Monaco worker assets are emitted locally.
- [x] Run `make generate` again after the Go API change.
- [x] Run `make verify`.
- [ ] Perform a Wails browser smoke check: Wails started successfully at `http://localhost:34115/`, but the in-app browser runtime reported no available browser instances, so interactive smoke verification could not proceed.
- [x] Review the final diff for generated noise, source-file mutations, secrets, and scope creep.
