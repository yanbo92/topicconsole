# Connector editor MVP

## Goal

Add an in-app HCL connector manager with editing, validation, save, restore, and hot reload.

## Requirements

- Add a connector-management entry to Settings without replacing the existing discovery run/import dialog.
- List every on-disk `connectors/*.hcl` source file, including files that currently fail to parse, so users can repair invalid sources in the app.
- Let users open and edit one connector source with an embedded Monaco editor using HCL syntax highlighting.
- Bundle Monaco and its worker locally. The desktop application must not depend on a CDN or network access to open the editor.
- Validate edited source without writing it to disk. Validation must use PulsarDesk's HCL connector parser and return structured diagnostics with severity, message, and source range when HCL provides one.
- Show validation diagnostics inline in Monaco and in a readable diagnostics panel. Validation must not mutate the active connector set.
- Save only source that passes connector validation. Writes must be atomic and confined to a safe `.hcl` filename in the configured connectors directory.
- Reload the manager's active connector set immediately after a successful save so subsequent discovery runs use the saved source without restarting PulsarDesk.
- Mark bundled connector files in the UI and allow restoring their embedded source after explicit confirmation. Restore must also reload the active connector set.
- Preserve the current disk-over-bundled precedence and malformed-file fallback behavior.
- Warn that connector source is trusted configuration capable of running remote shell commands over SSH.
- Preserve unsaved edits until the user saves, restores, or explicitly confirms discarding them.

## Out of Scope

- Visual or drag-and-drop connector authoring.
- A connector-specific language server, semantic autocomplete, hover documentation, or code navigation.
- Creating, renaming, duplicating, deleting, downloading, or publishing connectors.
- Changing the connector HCL language, SSH runtime, execution steps, preview/save flow, or refresh semantics.
- Automatically reloading files changed by an external editor.

## Acceptance Criteria

- [x] Settings opens a connector manager that lists valid and invalid on-disk `.hcl` files.
- [x] A bundled `.hcl` definition opens in Monaco with HCL syntax highlighting while PulsarDesk is offline.
- [x] Syntax and connector-schema errors appear with actionable messages; HCL diagnostics point to the correct source range.
- [x] Validation does not alter the currently loaded connector definitions or write the edited source.
- [x] A valid save atomically replaces the selected file and immediately updates `ListDiscoveryConnectors` / future discovery runs.
- [x] An invalid save is rejected and leaves both the on-disk file and active connector set unchanged.
- [x] Restore Default replaces a bundled connector file with the embedded source after confirmation and immediately reloads it.
- [x] Filename traversal, non-`.hcl` paths, and attempts to restore non-bundled files are rejected by the backend.
- [x] Navigating away from dirty source requires explicit discard confirmation.
- [x] Backend tests cover listing, structured validation, safe/atomic save, reload, restore, invalid-save preservation, and path rejection.
- [x] Frontend lint and build pass with the locally bundled Monaco worker.
- [x] `make verify` passes.

## Notes

- The design supports bundled and user-provided definition files without introducing a marketplace.
- Connector source is not sandboxed. Editing is an advanced local-administration feature.
