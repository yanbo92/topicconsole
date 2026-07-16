# Avro Decode via Local `.avsc` Files

## Status

- Batch 1 (docs): completed.
- Batch 2 (remove registry end-to-end): completed.
- Batch 3 (local `.avsc` codec + one schema per topic pattern): completed. v1 keeps one schema file per mapping; multi-schema fallback is deferred until a real workflow needs it.

## Goal

- Let users decode Avro messages by pointing each topic at a local `.avsc` schema file, with no Schema Registry dependency.
- Replace the existing Confluent Schema Registry path entirely (consume side only this round; produce stays plain bytes).

## Background

- Before this work, Avro decode lived in `internal/schema/avro.go` and `internal/schema/registry.go`. It only handled the Confluent wire format (`0x00` magic byte + 4-byte schema ID + Avro binary) and pulled schemas from a Confluent-compatible Schema Registry keyed by schema ID.
- Profile state carried the registry URL/username/password in `profile.SchemaRegistryConfig`, surfaced through `BrokerFormDialog.tsx` and persisted in `.pulsardesk.json`.
- Stream and search called `buildDecode(reg *schema.Registry)` (`internal/stream/manager.go`, `internal/search/search.go`) which fell back to `safeString` when no registry was configured.
- Batch 2 deleted all of the above. The app currently has no Avro code at all; every message value goes through `safeString`.

## Decisions

- **Registry removal is a clean break.** Delete `internal/schema/registry.go`, `profile.SchemaRegistryConfig`, the `SetSchemaRegistryPassword` RPC, and the frontend `schemaRegistry` form fields. No compatibility migration is required because the Schema Registry path has not shipped to users; any pre-release local `schemaRegistry` nodes may be dropped on the next save.
- **Schema source is local files only.** Each profile carries a list of `{ topicPattern, schemaPath }` mappings. `schemaPath` may be absolute, relative to `.pulsardesk.json`, or relative to the app executable directory. v1 intentionally allows only one schema file per topic pattern; multi-schema fallback is deferred until a real workflow needs it.
- **Topic pattern supports exact topics plus two wildcard forms.** Patterns may be a fully qualified topic name (`persistent://tenant/ns/topic`), a namespace wildcard (`persistent://tenant/ns/*`), or a tenant wildcard exact topic (`persistent://*/ns/topic`). Exact wins over tenant wildcard exact-topic matches, which win over namespace wildcards. Among namespace wildcards, the longest prefix wins.
- **Wire format is auto-detected per payload.** If the first byte is `0x00` and length ≥ 5, strip the 5-byte Confluent prefix and decode the remainder as Avro binary. Otherwise decode the entire payload as Avro binary. There is no per-mapping format flag in v1.
- **Codec is cached by absolute schema path.** One `*schema.Codec` per app; parsed `hamba/avro` schemas are cached per path. v1 loads on first use and keeps the parsed schema for the app lifetime; file changes are picked up on next app restart.
- **Reader-schema defaults cover trailing writer-schema gaps.** If strict decode reaches EOF and the local record schema has trailing fields with Avro defaults, the codec retries with compatible writer schemas that omit those trailing fields and applies the reader defaults. Missing middle fields or non-default trailing fields still fall back to raw payloads.
- **Decode failure is best-effort, but bad schema files now fail fast at session start.** When a topic resolves to a local schema mapping, stream/search startup validates that the file exists and parses as Avro; unreadable or invalid schema files block the action with a validation error. Once a session starts, per-message decode misses still fall back to `safeString` (UTF-8 or base64) without warning.
- **UI is out of scope this round.** Mappings are edited directly in `.pulsardesk.json`. A settings UI is deferred.
- **Produce is out of scope this round.** Produce continues to send raw bytes.

## Scope

| Area | Change |
| --- | --- |
| `internal/schema/avro.go` | Recreate: `Codec` type with `.avsc` file loading and per-path codec cache. Wire-format auto-detection. Decode API takes one schema path and falls back to raw bytes on decode miss. |
| `internal/profile/model.go` | Add `AvroSchemaMapping` struct (`TopicPattern string`, `SchemaPath string`) and `AvroSchemas []AvroSchemaMapping` field on `Profile`. |
| `internal/profile/store.go` | JSON load/save handles the new field transparently. Helpers to mutate `AvroSchemas` deferred until the UI lands. |
| `internal/profile/store_test.go` | Add `AvroSchemas` round-trip assertions. |
| `internal/stream/manager.go` | `ObserverOpts` / `ConsumerOpts` take `Codec *schema.Codec` plus a resolved `SchemaPath string`. Resolve the path from `profile.AvroSchemas` + topic at session start; build the decode closure accordingly. |
| `internal/search/manager.go`, `internal/search/search.go` | Same swap as stream. |
| `app.go` | Hold a single shared `*schema.Codec`; pass it plus the resolved `SchemaPath` into stream/search. |
| `frontend/src/entities/profile/model/types.ts` | Drop `SchemaRegistryConfig`. Add `AvroSchemaMapping` type and `avroSchemas?: AvroSchemaMapping[]` on `Profile`. |
| `frontend/src/features/broker-connect/ui/BrokerFormDialog.tsx` | Preserve existing `avroSchemas` when editing a broker, matching the current `customTenants` preservation behavior. |
| `frontend/wailsjs/` | Regenerate via `make generate`. |
| `ARCHITECTURE.md` | Update `internal/schema` row to describe local `.avsc` decode. |
| `docs/RELIABILITY.md` | Remove the Schema Registry LRU cache bullet. |
| `docs/SECURITY.md` | Remove Schema Registry password bullets from secret handling and sensitive-data rules. |

## Steps (Batches)

The work is split "remove first, then rebuild." Each batch is independently shippable and `make verify`-clean: after Batch 2 the app has zero Avro code; after Batch 3 the new local-file decode is in place.

### Batch 1 — Docs

1. Add this exec plan and link it from `docs/exec-plans/active/README.md`.
   - Verify: `make harness-check` and the README link resolve.
   - Commit: `docs(avro): add local schema exec plan`

### Batch 2 — Remove registry end-to-end

Goal: a single batch that deletes the registry path everywhere so the codebase reaches a clean "no Avro at all" state before the new path is introduced.

1. Delete `internal/schema/registry.go` and `internal/schema/avro.go`.
2. Drop `profile.SchemaRegistryConfig` from `internal/profile/model.go`.
3. Drop `Store.SetSchemaRegistryPassword` from `internal/profile/store.go`.
4. Drop `ObserverOpts.Registry` / `ConsumerOpts.Registry` from `internal/stream/manager.go`; `buildDecode` becomes arg-free and always returns `safeString`.
5. Mirror the same swap in `internal/search/manager.go` and `internal/search/search.go`.
6. In `app.go`, drop `registries`, `getOrCreateRegistry`, the `SetSchemaRegistryPassword` RPC, and the `SchemaRegistry` field on the profile DTO returned to the frontend.
7. Drop `SchemaRegistryConfig` from `frontend/src/entities/profile/model/types.ts`.
8. Drop the `srUrl` / `srUsername` / `srPassword` fields and the `schemaRegistry` block from `frontend/src/features/broker-connect/ui/BrokerFormDialog.tsx`.
9. Run `make generate` to regenerate wails bindings.
10. Update `internal/profile/store_test.go` to drop `SchemaRegistry` assertions.
11. Update `ARCHITECTURE.md`, `docs/RELIABILITY.md`, `docs/SECURITY.md` to remove registry mentions.
   - Verify: `make verify`
   - Commit: `refactor(avro): remove confluent schema registry integration`

### Batch 3 — Add local AvroSchemas and Codec

Goal: bring Avro decode back, this time driven by local `.avsc` files mapped per topic pattern.

1. Recreate `internal/schema/avro.go` with a `Codec` type that:
   - Loads `.avsc` files on demand.
   - Caches parsed `hamba/avro` schemas keyed by absolute schema path.
   - Auto-detects the Confluent wire-format prefix per payload (strip 5-byte prefix when byte 0 is `0x00`, else decode as bare Avro binary).
2. Add `AvroSchemaMapping` and `AvroSchemas []AvroSchemaMapping` to `internal/profile/model.go`.
3. Add a topic-pattern resolver (exact match wins; otherwise longest matching suffix wildcard).
4. Resolve one schema path at session start inside the stream and search managers; build a decode closure that uses the shared `Codec`.
5. In `app.go`, hold one shared `*schema.Codec` and pass it plus the resolved schema path into stream/search.
6. Add profile round-trip tests for `AvroSchemas`.
   - Verify: `make verify`
   - Commit: `feat(avro): decode with local avsc schema mappings`

## Acceptance

- A topic with a matching `.avsc` mapping decodes Avro payloads (both Confluent-wrapped and bare) into JSON text in the stream pane and search results.
- A topic without a mapping continues to fall back to `safeString`.
- After Batch 2, no code path references `SchemaRegistry`, `schemaRegistry`, `Registry`, or `SetSchemaRegistryPassword`.
- After Batch 3, `make verify` passes.
- No compatibility migration is required for pre-release `schemaRegistry` nodes; if present, they are dropped on the next profile save.

## Open Questions

- Hot reload of `.avsc` files at runtime (current plan: app-restart only). Revisit if users edit schemas while a stream is live.
- Per-mapping wire-format override (`auto | confluent | bare`). Deferred until a real payload collides with the `0x00` auto-detect heuristic.
- Multiple schema files per topic pattern. Deferred until a real schema-drift workflow needs ordered fallback.
- Schema selection UI. Deferred.
- Produce-side Avro encoding. Deferred.
