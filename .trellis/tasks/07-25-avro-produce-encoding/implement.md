# Implement — Avro schema encoding on produce

## Step 1 — Plan and context

- Review `internal/schema/avro.go`, `internal/profile/model.go`, `app.go`, and
  `internal/pulsarproduce/producer.go`.
- Load the Avro mapping UI/spec and self-test guidance.
- Verify the task has PRD, design, and this implementation plan before activation.

## Step 2 — Codec

- Add `Codec.EncodeJSON` using the cached parsed schema and isolated numeric converters.
- Keep raw decode behavior unchanged.
- Add focused tests for valid round-trip, numeric fields (including nullable/logical unions),
  malformed/trailing JSON, and mismatch.
- Verify: `go test ./internal/schema`.

## Step 3 — App and transport wiring

- Add a byte-payload producer helper while preserving the raw `ProduceMessage` API.
- Resolve the mapped schema in `App.ProduceMessage`, encode only when present, and classify
  conversion errors before network I/O.
- Emit the existing schema-resolution event after a successful mapped send so the UI can explain
  which local schema was used.
- Add app-level tests for mapped/unmapped routing and validation errors.
- Run `gofmt` and focused Go tests.

## Step 4 — End-to-end coverage

- Add a gated local-Pulsar smoke test that uses a temporary profile mapping and the public app
  method, then reads and decodes the produced bytes and checks key/headers.
- Start/bootstrap local Pulsar if available and run the targeted smoke test.
- Verify raw existing smoke tests still pass when integration is enabled.

## Step 5 — Spec and full verification

- Update `.trellis/spec/frontend/avro-local-schema-ui.md` and `ARCHITECTURE.md` to describe
  automatic produce-side encoding and bare-wire behavior.
- Run `python3 ./.trellis/scripts/task.py validate <task>`, `make verify`, `git diff --check`,
  and the targeted local-Pulsar test.
- Inspect the final diff and ensure no generated or unrelated files changed.

## Step 6 — Commit gate

- Leave all changes uncommitted.
- Report implementation, test evidence, and any environment limitations.
- Ask the user for confirmation before committing; do not commit or push in this task turn without
  that confirmation.
