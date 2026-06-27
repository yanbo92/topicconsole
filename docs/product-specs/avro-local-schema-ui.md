# Avro Local Schema Settings UI

## Goal

Make local Avro schema file paths editable from the existing config settings UI for mappings already defined in `.pulsardesk.json`.

Success means:

- A saved config can own zero or more Avro schema mappings.
- Users can choose or edit the local schema path for each existing mapping from `Edit Config`.
- Stream and search sessions keep using the existing local `.avsc` decode path with no Schema Registry dependency.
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

`topicPattern` is read-only in v1 and must still be defined in `.pulsardesk.json`. Supported topic patterns stay aligned with `internal/profile.Profile.ResolveAvroSchemaPath`:

- Exact topic: `persistent://tenant/ns/topic`
- Namespace wildcard: `persistent://tenant/ns/*`
- Tenant wildcard exact topic: `persistent://*/ns/topic`

`non-persistent://` topics may use the same forms.

Schema paths may be:

- Absolute paths.
- Relative to `.pulsardesk.json`.
- Relative to the app executable directory.

The `schemaPath` field is editable. When the file picker selects a file under the `.pulsardesk.json` directory, save the path relative to `.pulsardesk.json`. If it is not under that directory but is under the app executable directory, save the path relative to the executable. Otherwise keep the absolute path. Users can still manually enter either absolute or relative paths.

## UI Behavior

The `Schemas` tab uses an inline editable table or dense row list, not nested cards.

Columns:

- `Topic Pattern`
- `Schema File`
- browse action

Actions:

- Browse for `.avsc` or `.avro`.

Empty state:

- Show `No schema mappings. Add topic patterns in .pulsardesk.json first.`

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

Config save should fail if any mapping is invalid. Stream/search startup should continue to fail fast for bad mapped schema files, preserving the current runtime behavior.

## Backend API

Add Wails methods instead of making the frontend duplicate filesystem behavior:

```go
PickAvroSchemaFile() (string, error)
ValidateAvroSchemaMapping(profileID string, topicPattern string, schemaPath string) error
```

`PickAvroSchemaFile` opens a native file picker filtered to `.avsc` and `.avro`, then returns a config-relative or executable-relative path when the selected file is under either directory.

`ValidateAvroSchemaMapping` validates both pattern and file. It takes `profileID` so relative paths can be resolved against the same profile/config context used by runtime decode.

## Non-Goals

- No Confluent Schema Registry UI.
- No Pulsar Schema integration.
- No produce-side Avro encoding.
- No multiple schema files per pattern.
- No per-mapping wire-format selector.
- No schema field preview or schema diff view.
- No hot reload of changed `.avsc` files.

## Acceptance

- A user can choose or edit a schema path for an existing topic pattern from `Edit Config -> Schemas`.
- Saved mappings round-trip through profile persistence and import/export.
- A stream/search session for a matching topic decodes Avro payloads using the chosen schema.
- Invalid schema paths or invalid Avro files are blocked before save with a visible row-level error.
- Existing configs with no `avroSchemas` continue to behave unchanged.
