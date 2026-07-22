# Implementation plan

1. Extend the token-auth Docker seed harness.
   - Add an idempotent demo-topic seed function and `seed` command to
     `scripts/pulsar-token-local.sh`.
   - Add `pulsar-token-seed` to the Makefile and help output.
   - Verify: run `make pulsar-token-seed`, list the demo topic through the
     token-auth admin CLI, and confirm a second seed is a no-op.

2. Add the local direct-exec connector runtime test-first.
   - Add runner tests for argument parsing, stdout/stderr capture, non-zero exit,
     timeout, output bounds, and no shell interpretation.
   - Implement `localRunner` with `google/shlex` and `exec.CommandContext`.
   - Accept `runtime = "local"` while preserving SSH validation behavior.
   - Verify: targeted `go test ./internal/discovery`.

3. Route imports and refreshes by connector runtime.
   - Select SSH or local runners for both `Run` and `RunRefresh`.
   - Persist SSH discovery metadata only for SSH connectors.
   - Add tests proving local runs ignore SSH fields and scoped refresh chooses
     only the required HCL steps.
   - Verify: targeted discovery manager tests.

4. Add the bundled connector.
   - Add `docker-pulsar.hcl` with Docker port and sensitive token steps.
   - Update parser, source editor, seeding, fallback, rendering, manager, and
     bundled-source tests to use the new connector.
   - Run a residual search for organization-specific identifiers and paths.
   - Verify: `go test ./internal/discovery` and connector source validation.

5. Adapt the discovery dialog.
   - Hide SSH authentication fields for local connectors and retain them for SSH
     connectors.
   - Add the known Docker container input label in both locales if needed by the
     existing translation system.
   - Regenerate bindings only if the Go RPC model changes beyond the already
     exposed runtime field.
   - Verify: frontend lint/build and browser smoke for connector switching.

6. Add a real token-auth connector smoke path.
   - Add an opt-in discovery integration test that runs the bundled HCL through
     the local runner against `pulsar`.
   - Assert discovered endpoints, non-empty cached token, token redaction, and a
     successful authenticated admin call without printing the token.
   - Include the discovery package in the token-auth Go smoke target or add a
     narrowly named equivalent target.
   - Verify: `make pulsar-token-seed` followed by the token-auth discovery smoke.

7. Update current specifications and perform the final check.
   - Update the discovery connector runtime/example guidance, Pulsar reference,
     frontend runtime behavior, and security notes where the implementation
     establishes new conventions.
   - Run `gofmt`, `go mod tidy`, frontend checks, `make verify`,
     `git diff --check`, Trellis validation, and an exact changed-file review.
   - Confirm no generated token files, Docker volumes, profiles, website output,
     or unrelated changes are staged.

## Review gates

- Do not start implementation until the user reviews the PRD/design/plan and
  approves `task.py start`.
- If direct-exec portability fails on a supported host, stop and revise the
  runtime design rather than falling back to host shell scripts silently.
