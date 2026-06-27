# Avro Schema Settings UI

## Status

- Completed and archived.
- Closeout validation: `make verify`.

## Goal

Implement the v1 UI described in [`../../product-specs/avro-local-schema-ui.md`](../../product-specs/avro-local-schema-ui.md): local Avro schema paths can be selected and validated from `Edit Config -> Schemas` for mappings already defined in `.pulsardesk.json`.

## Scope

- Config edit dialog:
  - `frontend/src/features/broker-connect/ui/BrokerFormDialog.tsx`
  - New focused schema tab component under `frontend/src/features/broker-connect/ui/`
- Profile model and local form state:
  - `frontend/src/entities/profile/model/types.ts`
  - Existing `profile.AvroSchemaMapping` in `internal/profile/model.go`
- Wails RPC surface:
  - `app.go`
  - `frontend/src/shared/api/index.ts`
  - generated bindings under `frontend/wailsjs/`
- Validation:
  - Pattern validation shared with the backend resolver semantics.
  - File existence and Avro parse validation through backend RPC.
- Docs:
  - `docs/FRONTEND.md`
  - `docs/product-specs/avro-local-schema-ui.md`

## Out Of Scope

- Schema Registry support.
- Pulsar Schema support.
- Produce-side Avro encoding.
- Multi-schema fallback per topic pattern.
- Runtime `.avsc` hot reload.
- Schema preview, schema diff, or field browsing UI.

## Design Decisions

- **Put mappings in `Edit Config`, not global Settings.** The persisted field is profile-owned and topic patterns are cluster/config-specific.
- **Use a third tab.** `Connection`, `Tokens`, and `Schemas (N)` keeps schema setup close to config ownership without crowding the connection form.
- **Keep rows inline and lightweight.** V1 shows existing topic patterns as read-only and only edits the schema file path.
- **Validate before save.** The runtime already fails fast when a mapped schema file is bad; the settings UI should catch that while the user is editing.
- **Use backend file resolution.** The frontend should not reimplement `.pulsardesk.json` and executable-relative path semantics.
- **Prefer portable picker paths.** File picker selections under the config directory are saved relative to `.pulsardesk.json`; selections under the executable directory are saved relative to the executable; other selections stay absolute.

## Steps

1. Add backend validation and file-pick RPCs.
   - Add `PickAvroSchemaFile() (string, error)` using Wails `OpenFileDialog` filtered to `.avsc` and `.avro`.
   - Add `ValidateAvroSchemaMapping(profileID, topicPattern, schemaPath string) error`.
   - Reuse or extract the same pattern/path/schema validation used by stream/search startup.
   - Verify: `make check`.

2. Regenerate Wails bindings and expose the new RPCs through the shared API facade.
   - Run `make generate`.
   - Ensure frontend code imports via `frontend/src/shared/api/index.ts`.
   - Verify: generated TypeScript compiles in the next frontend step.

3. Add the `Schemas` tab to config editing.
   - Add a focused `AvroSchemasTab` component.
   - Render existing `profile.avroSchemas` with read-only topic patterns.
   - Support schema path typing and native schema-file browsing.
   - Preserve mappings when connection fields are edited.
   - Verify: `make frontend-build`.

4. Add frontend validation.
   - Require non-empty `schemaPath`.
   - Surface backend validation failures as row-level errors.
   - Verify: `make frontend-lint frontend-build`.

5. Update docs and localization strings.
   - Add UI guidance to `docs/FRONTEND.md`.
   - Add English and Chinese labels to `frontend/src/shared/lib/i18n.tsx`.
   - Verify: `make harness-check`.

6. Run final verification.
   - Verify: `make check`.
   - Verify: `make frontend-lint frontend-build`.
   - If Wails RPC signatures changed, verify `make generate` leaves generated bindings current.

## Acceptance

- `Edit Config` shows `Schemas (N)` for existing configs.
- Users can choose a local schema path for existing mappings.
- Users can browse for `.avsc` or `.avro` files through the native file picker.
- Users cannot save invalid schema paths or invalid Avro files.
- Valid mappings are saved to `profile.avroSchemas` and preserved by subsequent connection edits.
- Existing stream/search decode behavior uses the saved mapping without extra UI steps.
- Configs without mappings behave unchanged.

## Open Questions

- Should a later version add full mapping CRUD for topic patterns?
- Should a topic action offer "Add schema mapping for this topic" after full CRUD exists, or is Settings-only sufficient?
