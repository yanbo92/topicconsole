# Pulsar Product Decision Cleanup

## Status

Completed. All listed decisions are recorded below, with accepted implementation work left to separate feature plans or direct tasks.

## Goal

Close the remaining Pulsar product decisions left after the Kafka-to-Pulsar migration, then turn each decision into either a scoped implementation task or an explicitly deferred item.

## Scope

- Product and packaging names, including the runtime config directory.
- Pulsar authentication mode priority.
- Schema support direction.
- Timestamp search semantics.
- Documentation under `docs/`, product specs, and any follow-up execution plans needed for implementation.

## Steps

1. Decide the product name and config directory name.
   - Update product docs, packaging notes, and any rename-specific execution plan.
   - Verify: `make harness-check`

2. Decide the first supported Pulsar auth modes.
   - Record whether the first implementation supports unauthenticated only, token, OAuth2, mTLS, or a smaller staged subset.
   - Update `docs/SECURITY.md` and the relevant product spec.
   - Verify: `make harness-check`

3. Decide the schema strategy.
   - Record whether Schema Registry/Avro plugin behavior is replaced by Pulsar Schema support or deferred.
   - Update schema-related product docs and create an implementation plan if the work is accepted.
   - Verify: `make harness-check`

4. Decide timestamp search semantics.
   - Choose publish time, event time, message ID positioning, or an explicit unsupported state.
   - Update search docs and create a scoped implementation plan if timestamp search is accepted.
   - Verify: `make harness-check`

## Decisions

- The completed Kafka-to-Pulsar migration is archived in `docs/exec-plans/completed/pulsar-migration.md`.
- Remaining runtime work should not reopen the migration plan; each accepted decision should become a small feature plan or a direct implementation task.
- Product, app window, and release artifact names are `PulsarDesk` for display and `pulsardesk` for filenames.
- Runtime config, keychain service, and fallback secret names use `pulsardesk`.
- First-phase Pulsar auth supports unauthenticated connections, static bearer tokens, and separate admin auth per named credential (`SAME`, `NONE`, or separate static bearer token).
- OAuth2 token exchange and mTLS are deferred until they can be designed and validated as separate auth work.
- Short-term schema support keeps the existing Confluent Schema Registry Avro path and JavaScript decoder plugins as additive helpers.
- Pulsar Schema support is deferred into separate product and implementation work; raw message access must stay usable without schema configuration.
- Timestamp search uses the Pulsar client/reader path, not Admin APIs, and is based on message publish time via `Reader.SeekByTime`.

## Open Questions

- None.
