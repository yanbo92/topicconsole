# Pulsar Namespace Discovery

## Status

Completed. The implementation moved saved profiles to connection/auth-only data and rebuilt topic navigation around live Pulsar tenant, namespace, and topic discovery.

## Goal

Move `tenant` and `namespace` out of saved connection config so a config stores only connection and auth data, then drive the main shell from live Pulsar discovery with a `tenant -> namespace -> topic` tree.

## Scope

- Backend profile model and Wails RPCs in `internal/profile/` and `app.go`
- Pulsar admin metadata and topic actions in `internal/pulsaradmin/`, `internal/pulsarmeta/`, and `internal/pulsartopic/`
- Main shell and settings UI in `frontend/src/widgets/broker-dashboard/`, `frontend/src/features/broker-connect/`, `frontend/src/features/topic-*`, and `frontend/src/entities/profile/`
- Repo docs that describe config shape or topic navigation

## Steps

1. Remove persisted `tenant` and `namespace` from saved config and stop collecting them in the settings form.
   - Update `internal/profile/model.go`, `frontend/src/entities/profile/model/types.ts`, `frontend/src/features/broker-connect/`, and related tests.
   - Verify: `make generate && make check && make frontend-lint frontend-build`

2. Add discovery-oriented backend APIs for tenants, namespaces, and namespaced topics.
   - Replace profile-scoped `ListTopics` and `ListSubscriptions` assumptions with APIs that take explicit namespace context or full topic names.
   - Keep topic actions explicit by using full topic names or `(tenant, namespace, topic)` parameters instead of deriving them from saved config.
   - Verify: `make check`

3. Rebuild the main shell topic area around a live `tenant -> namespace -> topic` tree.
   - Update the topics tab to lazy-load tenants, namespaces, and topics from Pulsar Admin.
   - Drive stats, subscriptions, create topic, produce, observe, consume, and search from the currently selected namespace or full topic name.
   - Verify: `make frontend-lint frontend-build`

4. Re-key user state that previously assumed one fixed namespace per config.
   - Store `pinnedTopics` and `topicGroups[].topics` as full topic names so same-named topics in different namespaces do not collide.
   - Do not add compatibility or migration logic for the pre-change data shape.
   - Verify: `make check && make frontend-lint frontend-build`

5. Update repo docs and run browser smoke validation against the Wails dev bridge.
   - Refresh `ARCHITECTURE.md`, `docs/FRONTEND.md`, and any topic-management copy that still assumes a configured namespace.
   - Verify: `make dev`, then validate the discovery tree and topic actions at `http://localhost:34115/`

## Decisions

- Saved configs should contain connection endpoints plus auth, TLS, and Schema Registry settings, but not Pulsar tenant or namespace.
- The primary navigation model should be a live `tenant -> namespace -> topic` tree loaded from Pulsar Admin, not a single namespace hard-coded into config.
- Topic-scoped operations should use explicit namespace context. Full topic names are the default durable identifier because they minimize ambiguity across namespaces.
- Namespace-scoped surfaces such as stats, subscriptions, and topic creation should follow the current namespace selection in the main shell.
- `pinnedTopics` and `topicGroups` should be keyed by full topic name after this change.
- No backward compatibility or migration is required for old saved data.
- Subscriptions remain a separate dashboard tab filtered by the selected namespace.
- Topic groups remain profile-global in the UI while storing full topic names to avoid namespace collisions.

## Open Questions

- None.
