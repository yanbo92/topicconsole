# Connector Editor MVP Design

## Scope and Boundaries

The MVP adds source management around the existing HCL2 discovery connector runtime. The backend remains the source of truth for connector parsing, semantic validation, disk precedence, and active runtime definitions. Monaco supplies text editing and generic HCL highlighting only.

The existing `DiscoveryConnectorDialog` remains the run/import/refresh surface. A separate Settings-owned dialog manages connector source files.

## Backend API

Add Wails-bound methods on `App` that delegate to `discovery.Manager`:

```go
ListDiscoveryConnectorSources() ([]discovery.ConnectorSourceInfo, error)
ReadDiscoveryConnectorSource(filename string) (discovery.ConnectorSource, error)
ValidateDiscoveryConnectorSource(req discovery.ValidateConnectorSourceRequest) discovery.ConnectorValidation
SaveDiscoveryConnectorSource(req discovery.SaveConnectorSourceRequest) (discovery.ConnectorSourceInfo, error)
RestoreDiscoveryConnectorSource(filename string) (discovery.ConnectorSourceInfo, error)
```

`ConnectorSourceInfo` describes the filename, decoded id/name when available, validity, bundled status, and a compact validation summary. The list is based on directory entries rather than `LoadConnectors`, because invalid files must stay visible and repairable.

Validation returns diagnostics instead of using transport errors for invalid user source. File I/O, unsafe filenames, and reload failures remain RPC errors.

## Diagnostics

Parsing should retain native `hcl.Diagnostics` before they are flattened into the existing error string. Convert diagnostics to a frontend DTO:

```go
type ConnectorDiagnostic struct {
    Severity    string `json:"severity"`
    Summary     string `json:"summary"`
    Detail      string `json:"detail"`
    StartLine   int    `json:"startLine,omitempty"`
    StartColumn int    `json:"startColumn,omitempty"`
    EndLine     int    `json:"endLine,omitempty"`
    EndColumn   int    `json:"endColumn,omitempty"`
}
```

HCL parse/decode diagnostics preserve their subject range. Existing semantic validation errors that have no HCL subject use a document-level diagnostic. The existing `parseConnector` call sites continue to receive ordinary errors; the editor validation path receives the structured form from a shared parser/decoder implementation.

## File Safety and Atomicity

Every source operation validates the filename before joining it to the connectors directory:

- non-empty basename only
- `filepath.Base(filename) == filename`
- `.hcl` suffix required
- no path separators or traversal

Save validates source first, writes a sibling temporary file with connector-file permissions, syncs/closes it, and renames it over the destination. If validation or writing fails, the current file and active connector map stay unchanged.

Restore is restricted to filenames present in `bundledConnectors`. It writes the embedded bytes through the same atomic helper.

## Hot Reload

`Manager` retains `connectorsDir`. Reload builds a complete replacement map with `LoadConnectors` before acquiring the manager lock, then swaps the map under the lock. Readers see either the old or new complete set.

Save/restore calls reload after the atomic disk replacement. A dedicated source-mutation mutex serializes the complete write, reload, and active-map swap sequence so concurrent mutations cannot leave the in-memory map behind the final disk state. Because the source was already validated and `LoadConnectors` isolates unrelated malformed files, reload should succeed without restarting the app. A reload error is surfaced rather than silently claiming success.

The MVP does not watch external file changes.

## Frontend

Add a `ConnectorSourceDialog` feature opened from a Discovery Connectors card in Settings.

Layout:

- left pane: source filenames, validity indicator, bundled badge
- main pane: filename/title, dirty indicator, trusted-code warning, Monaco editor
- footer/panel: diagnostics plus Validate, Restore Default, and Save actions

The editor uses `@monaco-editor/react` and a locally installed `monaco-editor`. Vite worker imports configure `MonacoEnvironment`; no CDN loader is allowed. Use Monaco's `hcl` language id.

On source changes, debounce validation. Convert returned one-based HCL ranges to Monaco markers. A stale validation response must not overwrite markers for a newer editor revision.

Switching files or closing the dialog while dirty requires confirmation. Restore also requires confirmation because it discards local customization.
The editor, source selection, validation, and close actions are disabled for the full save/restore request so a successful mutation cannot overwrite text entered while it was in flight.

## Failure Behavior

- Invalid existing files remain listed and editable.
- Invalid edited source cannot be saved.
- A read failure keeps the list visible and reports a toast/error state.
- A validation transport failure is distinct from source diagnostics.
- Save/restore success refreshes the source list and runtime connector list.
- Runtime discovery continues using the last complete in-memory connector map while a user edits uncommitted source.

## Security

The UI states that connectors are trusted code that can execute SSH commands. Diagnostics and source-management logs must not include SSH credentials or discovered tokens. The editor operates only on connector source files and does not broaden access to arbitrary local paths.

## Rollback

The feature is additive. Removing the Settings entry, Wails source-management methods, Monaco dependencies, and manager source helpers restores the previous external-editor workflow without changing connector file format or saved profiles.
