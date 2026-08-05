# Discovery Connectors

> Current conventions for the embedded discovery connector language.

## Runtime Location and Precedence

- Connector source files use native HCL2 syntax and the `.hcl` extension.
- The runtime directory is `<connDir>/connectors/`, next to the active `.topicconsole.json`.
- Bundled connectors live under `internal/discovery/connectors/` and are embedded in the binary.
- `EnsureSeeded` writes a bundled connector only when its exact filename is missing. Existing user edits are never overwritten.
- `LoadConnectors` loads valid on-disk `.hcl` files first and uses a bundled connector only when its ID is missing from disk.
- YAML connector files are unsupported and ignored. Do not add a YAML compatibility or migration path.

## Source Management

- The Settings connector editor lists directory entries rather than the active connector map so malformed `.hcl` files remain visible and repairable.
- Source operations accept basename-only `.hcl` filenames. Reject path separators, traversal, symlinks, and non-regular files instead of following them.
- Editor validation uses the same HCL decoder and semantic checks as runtime loading, but returns structured diagnostics and never writes disk or mutates the active connector map.
- Save and bundled restore use a synced sibling temporary file plus platform-appropriate atomic replacement. Validate before replacing the destination.
- Serialize the complete write, reload, and active-map swap sequence with the manager's source-mutation lock. Concurrent mutations must leave the on-disk source and active connector map consistent.
- Restore is available only for exact filenames in the embedded bundled connector set. Both save and restore hot-reload the complete connector map after replacement.

## HCL Structure

Each file defines one connector. Root attributes hold connector metadata. Repeated declarations use labeled blocks:

- `input "name"` for resolved string inputs
- `step "id"` with one labeled `parse "type"` block
- optional `schema_copy`
- one `outputs` block containing `profile` and `schema_mappings`
- labeled `credential "name"` blocks under `profile`

The Go schema and semantic validation live in `internal/discovery/connector.go`. Keep language changes explicit in its decode structs and validate duplicate labels after decoding.

## Runtime Expressions

Command and output attributes decode as `hcl.Expression` and are evaluated only when their discovery state is available. The evaluation context exposes exactly these namespaces:

- `input`: resolved connector inputs
- `state`: parsed step values and run-owned values such as `profileId`
- `connector`: `id` and `name`
- `schema_file`: current `name` during per-file schema copy only

Build `input` from the immutable resolved-input map. Do not copy inputs into the mutable parsed-state map or expose them as `state.<name>` aliases; a parsed field may legitimately share an input name without changing `input.<name>`.

Use HCL interpolation such as `${input.sshHost}`. Do not restore the removed `{{...}}` template syntax or flat variable aliases.

Shell `${...}` sequences inside HCL templates must be escaped as `$${...}` so HCL emits them literally.

## Supported Execution Declarations

- Runtimes: `ssh` and `local`
- Parse blocks: `text`, `lines`, `regex`, and `json`
- Schema copy: exactly one of archive `command` or `per_file_command`
- Profile output: name, Pulsar service/admin URLs, auth, token, credentials
- Schema mapping: source state field, filename regex, and Go-regexp replacement pattern such as `$1`

TopicConsole continues to own command execution, parsing semantics, secret redaction, schema validation/storage, profile persistence, and refresh scopes. HCL supplies structure, diagnostics, and expression evaluation; it is not an executable plugin runtime.

The `local` runtime splits one executable plus arguments with `google/shlex` and
runs it directly with `os/exec`. It does not invoke a host shell and therefore
does not support pipes, redirects, variable expansion, or command chaining.
Keep bundled local commands portable across desktop operating systems. Local
commands run only after the user explicitly starts an import or refresh. Local
connectors ignore request SSH fields and persist no SSH discovery metadata.

Steps that return credentials must set `sensitive = true`. Successful stdout
from a sensitive step must not be included in progress events or copied run
logs. Command errors may include bounded stderr but not stdout.

## Pre-Development Checklist

- Read `internal/discovery/connectors/docker-pulsar.hcl` as the authoritative complete example.
- Identify whether a new field is static at load time or needs a retained runtime expression.
- Check every manager execution point that consumes the field, including scoped refresh.
- For `local` commands, avoid host-shell syntax and quote each interpolated
  argument so direct-exec parsing keeps it as one argument.
- Keep YAML unsupported unless a separate product requirement explicitly reverses that decision.

## Quality Check

- Parser tests cover every supported block shape and reject invalid combinations.
- Static blank commands are rejected while loading, and dynamically rendered blank commands are rejected before execution.
- Expression tests cover all namespaces and filename-aware missing-value diagnostics.
- Manager tests prove the bundled connector still produces the expected commands, profile, credentials, redacted progress events, and scoped refresh behavior.
- Opt-in Docker smoke tests prove the bundled connector discovers live port
  mappings and a usable token without persisting SSH metadata.
- `go mod tidy` leaves HCL2 as a direct dependency and YAML only as an indirect dependency when required transitively.
- `make verify` passes.
