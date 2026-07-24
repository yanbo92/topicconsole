# Design — Avro schema encoding on produce

## Boundaries

`App.ProduceMessage` remains the Wails orchestration boundary. It already has the profile and
topic needed to resolve a local mapping. `internal/schema` owns JSON-to-Avro conversion, while
`internal/pulsarproduce` remains a transport helper that sends a supplied payload and preserves
key/properties.

## Data flow

1. Validate the full topic name as today.
2. Resolve and validate the mapped schema with `resolveReadableAvroSchemaPath`, which shares the
   stream/search path resolution and codec cache.
3. If no schema path is resolved, send `[]byte(req.Value)` through the existing raw path.
4. If a schema path is resolved, call `Codec.EncodeJSON`; classify conversion failures as an Avro
   value validation error and stop before creating a producer.
5. Send the resulting payload with a byte-oriented producer helper. The payload is bare Avro
   binary; no framing or schema metadata is added.
6. After a successful mapped send, emit the existing `app:avro-schema-resolved` event with
   `action: "produce"`; keep the event injectable in tests instead of requiring a Wails runtime
   context.

## Codec encoding contract

- Parse exactly one JSON value with `encoding/json.Decoder` and `UseNumber` so integer precision is
  not lost before Avro conversion.
- Reuse the codec's cached parsed schema.
- Use an isolated `hamba/avro` API with small JSON-number type converters for Avro `int`, `long`,
  `float`, and `double`, their numeric logical types, and numeric union branches; this lets
  generic record/map/array values from the editor use the types expected by hamba/avro without
  global mutable registration.
- Return contextual errors for malformed JSON, trailing JSON tokens, and Avro type mismatch.

## Compatibility

- The existing `ProduceMessage` function remains available for raw callers and delegates to a
  byte-payload helper.
- The Wails method signature and generated bindings do not change.
- No schema mapping means no JSON parse is attempted, preserving arbitrary plain-text production.

## Verification shape

- Codec unit tests prove JSON numeric encoding and round-trip decode, malformed/trailing JSON, and
  schema mismatch errors.
- App unit tests prove mapping resolution chooses the codec path and wraps encode failures as
  validation errors without requiring a broker.
- A gated root smoke test creates a temporary profile with an Avro mapping, calls
  `App.ProduceMessage`, reads the message from local Pulsar, and asserts payload round-trip,
  key, and header. It is run by the existing `PULSARDESK_PULSAR_INTEGRATION=1` workflow.

## Rollback points

- Codec API and tests can be reverted independently of the transport helper.
- App routing can fall back to the existing raw call if the feature is disabled or the mapping is
  absent; no persisted-data migration is required.
