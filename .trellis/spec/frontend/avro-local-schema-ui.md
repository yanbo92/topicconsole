# Avro Local Schema Settings UI

## Goal

Make local Avro schema file paths editable from the existing config settings UI for mappings already defined in `.topicconsole.json`.

Success means:

- A saved config can own zero or more Avro schema mappings.
- Users can choose or edit the local schema path for each existing mapping from `Edit Config`.
- Stream and search sessions use the local `.avsc` decode path with no Schema Registry dependency.
- Producing to a matching topic treats the value editor as JSON and encodes bare Avro binary with the same schema.
- Raw message access still works when no mapping exists or when an individual payload cannot be decoded.

## Placement

Add a third tab to `Edit Config`:

- `Connection`
- `Tokens`
- `Schemas (N)`

The schema UI belongs inside config editing because `avroSchemas` is profile-owned state and topic patterns are meaningful only within a saved Pulsar config. Do not add a global schema registry page or a top-bar schema picker.

## V1 Mapping Model

Each row displays the existing persisted shape:

```json
{
  "topicPattern": "persistent://tenant/ns/topic",
  "schemaPath": "/path/to/topic.avsc"
}
```

`topicPattern` is read-only in v1 and must still be defined in `.topicconsole.json`. Supported topic patterns stay aligned with `internal/profile.Profile.ResolveAvroSchemaPath`:

- Exact topic: `persistent://tenant/ns/topic`
- Namespace wildcard: `persistent://tenant/ns/*`
- Tenant wildcard exact topic: `persistent://*/ns/topic`

The same resolution order applies to observe, consume, search, and produce. A
physical partition topic may fall back to a mapping for its logical topic.

`non-persistent://` topics may use the same forms.

Schema paths may be:

- Absolute paths.
- Relative to `.topicconsole.json`.
- Relative to the app executable directory.

The `schemaPath` field is editable. When the file picker selects a file under the `.topicconsole.json` directory, save the path relative to `.topicconsole.json`. If it is not under that directory but is under the app executable directory, save the path relative to the executable. Otherwise keep the absolute path. Users can still manually enter either absolute or relative paths.

## UI Behavior

The `Schemas` tab uses an inline editable table or dense row list, not nested cards.

Columns:

- `Topic Pattern`
- `Schema File`
- browse action

Actions:

- Browse for `.avsc` or `.avro`.

Empty state:

- Show `No schema mappings. Add topic patterns in .topicconsole.json first.`

Editing rules:

- `Topic Pattern` is displayed read-only.
- `Schema File` is a text input plus a browse button.
- Closing the dialog without saving discards unsaved schema edits, matching the existing config edit model.

## Validation

Frontend validation should catch cheap local mistakes before submit:

- `schemaPath` is required.
- `schemaPath` should point at a file that parses as an Avro schema.

Backend validation is the source of truth:

- Resolve relative paths with the same rules used at stream/search startup.
- Check that the file exists and is readable.
- Parse the file as Avro schema.
- Return row-level errors that can be shown in the `Schemas` tab.

Config save should fail if any mapping is invalid. Stream/search startup and mapped production should fail fast for bad mapped schema files. For production, malformed JSON or a value that does not conform to the selected schema must fail before Pulsar receives a message; do not fall back to sending the raw value on an encode error.

## Backend API

Add Wails methods instead of making the frontend duplicate filesystem behavior:

```go
PickAvroSchemaFile() (string, error)
ValidateAvroSchemaMapping(profileID string, topicPattern string, schemaPath string) error
```

`PickAvroSchemaFile` opens a native file picker filtered to `.avsc` and `.avro`, then returns a config-relative or executable-relative path when the selected file is under either directory.

`ValidateAvroSchemaMapping` validates both pattern and file. It takes `profileID` so relative paths can be resolved against the same profile/config context used by runtime decode.

## Scenario: Mapped production encoding

### 1. Scope / Trigger

- Trigger: the Produce dialog sends a value to a topic with a resolved local `.avsc` mapping.
- The existing Wails RPC remains the boundary; no schema-registry request is added.

### 2. Signatures

- `ProduceMessage(profileID string, req broker.ProduceRequest) error`
- Successful mapped production may emit `app:avro-schema-resolved` with `{action, topic, schemaPath}`.

### 3. Contracts

- `req.Value` is one JSON value only when a mapping is present.
- The broker payload is bare Avro binary; key and headers are copied unchanged.
- No mapping preserves the existing UTF-8 raw-value behavior.

### 4. Validation & Error Matrix

| Condition | Result |
| --- | --- |
| Missing or unreadable mapped schema | Validation error before broker connection |
| Malformed or trailing JSON | Validation error; nothing is published |
| Value does not match the schema | Validation error; nothing is published |
| Unmapped topic | Send the original value bytes |

### 5. Good / Base / Bad Cases

- Good: a record with `int`, `long`, `float`, `double`, nullable numeric, or numeric logical fields encodes and round-trips.
- Base: a mapped topic with valid JSON emits bare bytes and preserves metadata.
- Bad: an encode failure must never fall back to publishing the raw JSON text.

### 6. Tests Required

- Codec tests assert numeric conversion, nullable/logical union selection, malformed/trailing input, and type mismatch.
- App tests assert mapping precedence, raw fallback, and validation before transport.
- Local-Pulsar smoke asserts payload bytes, decoded value, key, headers, and the resolution event.

### 7. Wrong vs Correct

#### Wrong

```text
schema match -> try Avro -> on error send req.Value as UTF-8
```

#### Correct

```text
schema match -> validate and encode -> publish only encoded bytes
no schema   -> publish the original raw bytes
```

## Non-Goals

- No Confluent Schema Registry UI.
- No Pulsar Schema integration.
- No multiple schema files per pattern.
- No per-mapping wire-format selector.
- No Confluent schema ID prefix on produced messages; mapped production emits bare Avro binary.
- No schema field preview or schema diff view.
- No hot reload of changed `.avsc` files.

## Acceptance

- A user can choose or edit a schema path for an existing topic pattern from `Edit Config -> Schemas`.
- Saved mappings round-trip through profile persistence and import/export.
- A stream/search session for a matching topic decodes Avro payloads using the chosen schema.
- Producing JSON to a matching topic emits bare Avro bytes that decode with the chosen schema; an unmapped topic keeps raw-string behavior.
- Invalid schema paths or invalid Avro files are blocked before save with a visible row-level error.
- Existing configs with no `avroSchemas` continue to behave unchanged.
