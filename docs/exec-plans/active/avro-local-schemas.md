# Avro Decode via Local `.avsc` Files

## Goal

- Let users decode Avro messages by pointing each topic at a local `.avsc` schema file, with no Schema Registry dependency.
- Replace the existing Confluent Schema Registry path entirely (consume side only this round; produce stays plain bytes).

## Background

- Today Avro decode lives in `internal/schema/avro.go` and `internal/schema/registry.go`. It only handles the Confluent wire format (`0x00` magic byte + 4-byte schema ID + Avro binary) and pulls schemas from a Confluent-compatible Schema Registry keyed by schema ID.
- Profile state carries the registry URL/username/password in `profile.SchemaRegistryConfig`, surfaced through `BrokerFormDialog.tsx` and persisted in `.pulsardesk.json`.
- Stream and search call `buildDecode(reg *schema.Registry)` (`internal/stream/manager.go`, `internal/search/search.go`) which falls back to `safeString` when no registry is configured.

## Decisions

- **Registry removal is a clean break.** Delete `internal/schema/registry.go`, `profile.SchemaRegistryConfig`, the `SetSchemaRegistryPassword` RPC, and the frontend `schemaRegistry` form fields. Existing `.pulsardesk.json` files keep their `schemaRegistry` node on disk but it is ignored after the migration.
- **Schema source is local files only.** Each profile carries a list of `{ topicPattern, schemaPath }` mappings. Schema paths are absolute (matches the existing TLS cert path convention).
- **Topic pattern supports suffix wildcard.** Patterns are either a fully qualified topic name (`persistent://tenant/ns/topic`) or `persistent://tenant/ns/*` for any topic in a namespace. `*` is only supported as a trailing wildcard. Among multiple matches, exact wins over wildcard; among multiple wildcard matches, the longest prefix wins.
- **Wire format is auto-detected per payload.** If the first byte is `0x00` and length ≥ 5, strip the 5-byte Confluent prefix and decode the remainder as Avro binary. Otherwise decode the entire payload as Avro binary. There is no per-mapping format flag in v1.
- **Codec is cached by absolute schema path.** One `*schema.Codec` per app; compiled `goavro.Codec` instances are cached per path. v1 loads on first use and keeps the compiled codec for the app lifetime; file changes are picked up on next app restart.
- **UI is out of scope this round.** Mappings are edited directly in `.pulsardesk.json`. A settings UI is deferred.
- **Produce is out of scope this round.** Produce continues to send raw bytes.

## Scope

| Area | Change |
| --- | --- |
| `internal/schema/registry.go` | Delete. |
| `internal/schema/avro.go` | Rewrite: drop `Registry`, add `Codec` with `.avsc` file loading and per-path codec cache. Keep wire-format auto-detection. |
| `internal/profile/model.go` | Drop `SchemaRegistryConfig`. Add `AvroSchemaMapping` struct and `AvroSchemas []AvroSchemaMapping` field on `Profile`. |
| `internal/profile/store.go` | Drop `SetSchemaRegistryPassword`. Add helpers to mutate `AvroSchemas` if needed by future UI; JSON load/save handles the new field transparently. |
| `internal/profile/store_test.go` | Replace `SchemaRegistry` assertions with `AvroSchemas` assertions. |
| `internal/stream/manager.go` | Replace `ObserverOpts.Registry` / `ConsumerOpts.Registry` with `Codec *schema.Codec`. Resolve schema path from `profile.AvroSchemas` + topic at session start; build the decode closure accordingly. |
| `internal/search/manager.go`, `internal/search/search.go` | Same swap as stream. |
| `app.go` | Drop `registries` map, `getOrCreateRegistry`, `SetSchemaRegistryPassword` RPC. Hold a single `*schema.Codec` and pass it (plus the resolved schema path) into stream/search. |
| `frontend/src/entities/profile/model/types.ts` | Drop `SchemaRegistryConfig`. Add `AvroSchemaMapping` type and `avroSchemas?: AvroSchemaMapping[]` on `Profile`. |
| `frontend/src/features/broker-connect/ui/BrokerFormDialog.tsx` | Drop `srUrl` / `srUsername` / `srPassword` fields and the `schemaRegistry` block in the submit payload. |
| `frontend/wailsjs/` | Regenerate via `make generate`. |
| `ARCHITECTURE.md` | Update `internal/schema` row to describe local `.avsc` decode. |
| `docs/RELIABILITY.md` | Remove the Schema Registry LRU cache bullet. |
| `docs/SECURITY.md` | Remove Schema Registry password bullets from secret handling and sensitive-data rules. |

## Steps (Batches)

### Batch 1 — Docs

1. Add this exec plan and link it from `docs/exec-plans/active/README.md`.
   - Verify: `make harness-check` and the README link resolve.
   - Commit: `docs(avro): add local schema exec plan`

### Batch 2 — Backend core

1. Replace `internal/schema/`:
   - Delete `registry.go`.
   - Rewrite `avro.go` with a `Codec` type that loads `.avsc` files and caches compiled goavro codecs by absolute path.
   - Keep Confluent prefix auto-detection.
   - Verify: `go test ./internal/schema/...`
2. Update profile model:
   - Drop `SchemaRegistryConfig`.
   - Add `AvroSchemaMapping` and `AvroSchemas []AvroSchemaMapping`.
3. Drop `SetSchemaRegistryPassword` from `internal/profile/store.go`.
4. Update `internal/profile/store_test.go` to assert `AvroSchemas` round-trip instead of `SchemaRegistry`.
   - Verify: `go test ./internal/profile/...`
   - Commit: `feat(avro): switch profile schema config to local avsc mappings`

### Batch 3 — Wire codec into stream/search

1. Change `ObserverOpts` / `ConsumerOpts` to take `Codec *schema.Codec` and a resolved `SchemaPath string`.
2. Add a topic-pattern resolver (longest-prefix match) — likely in `internal/schema` or `internal/profile`.
3. Resolve the schema path at session start inside the stream/search managers and build the decode closure accordingly.
4. In `app.go`, drop `registries`, `getOrCreateRegistry`, and the `SetSchemaRegistryPassword` RPC. Hold one shared `*schema.Codec`.
   - Verify: `go test ./...` and `go build ./...`
   - Commit: `feat(avro): resolve local schema per topic in stream and search`

### Batch 4 — Frontend cleanup and doc updates

1. Drop `SchemaRegistryConfig` and `schemaRegistry` references from `frontend/src/entities/profile/model/types.ts`.
2. Drop the schema-registry form fields from `frontend/src/features/broker-connect/ui/BrokerFormDialog.tsx`.
3. Run `make generate` to regenerate wails bindings.
4. Update `ARCHITECTURE.md`, `docs/RELIABILITY.md`, `docs/SECURITY.md` per the Scope table.
   - Verify: `make verify`
   - Commit: `chore(avro): remove schema registry ui and docs`

## Acceptance

- A topic with a matching `.avsc` mapping decodes Avro payloads (both Confluent-wrapped and bare) into JSON text in the stream pane and search results.
- A topic without a mapping continues to fall back to `safeString`.
- No code path references `SchemaRegistry`, `schemaRegistry`, `Registry`, or `SetSchemaRegistryPassword` after batch 4.
- `make verify` passes.
- `.pulsardesk.json` schema-registry nodes from old configs are silently ignored.

## Open Questions

- Hot reload of `.avsc` files at runtime (current plan: app-restart only). Revisit if users edit schemas while a stream is live.
- Per-mapping wire-format override (`auto | confluent | bare`). Deferred until a real payload collides with the `0x00` auto-detect heuristic.
- Schema selection UI. Deferred.
- Produce-side Avro encoding. Deferred.
