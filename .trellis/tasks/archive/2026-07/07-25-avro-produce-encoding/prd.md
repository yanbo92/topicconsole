# Encode Avro schema messages on produce

## Goal

When a topic matches a profile's local Avro schema mapping, the Produce Message action must
interpret the value editor as JSON and send Avro binary bytes that conform to that `.avsc` file.
Topics without a mapping must retain the existing raw-string behavior.

## Background

Local `.avsc` mappings currently drive stream and search decoding through
`Profile.ResolveAvroSchemaPath` and the shared `internal/schema.Codec`. The producer still sends
`[]byte(req.Value)`, so a JSON value entered in the UI cannot be consumed as Avro by a mapped
topic. The existing Wails RPC already carries the profile ID and topic, so schema selection can
remain automatic and does not require a new frontend contract.

## Requirements

1. Resolve the schema for production with the same profile mapping precedence and relative-path
   rules used by stream/search, including partitioned-topic fallback.
2. For a resolved schema, parse the value editor as one JSON value and encode it as bare Avro
   binary using the local schema. Do not add Schema Registry calls or a Confluent framing prefix.
3. Reject invalid/unreadable schemas and values before opening/sending a Pulsar message, and
   return a user-visible validation error. A failed encode must not publish a partial/raw value.
4. Preserve current behavior for unmapped topics: the value is sent as its UTF-8 bytes, with the
   existing key and headers unchanged.
5. Keep the public `ProduceMessage(profileID, broker.ProduceRequest)` RPC shape unchanged so the
   existing Produce dialog continues to work.
6. Add focused codec/app tests and a local-Pulsar end-to-end test that configures a mapping,
   produces through the app path, reads the wire payload, and verifies Avro decoding and message
   metadata.

## Constraints

- Local schema files remain the only schema source; no Schema Registry or Pulsar schema API.
- Existing stream/search decode behavior and raw-message fallback must not regress.
- Do not commit or push until the user confirms the completed pre-commit state.

## Acceptance Criteria

- [x] A mapped topic receives bytes that `internal/schema.Codec` decodes to the JSON entered in the
      Produce dialog, including numeric record fields.
- [x] An unmapped topic still receives the exact raw value bytes.
- [x] Invalid JSON, missing schema files, invalid schemas, and schema/value type mismatches fail
      before publish with validation-class errors where the app boundary can classify them.
- [x] Key and headers survive both encoded and raw production paths.
- [x] Focused unit tests, `make verify`, and the gated local-Pulsar end-to-end test pass (or an
      unavailable local runtime is explicitly recorded as the only unrun check).
- [x] Relevant Trellis/Avro specs describe the new produce-side behavior and no longer list it as
      a non-goal.
