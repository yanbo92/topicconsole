# ARCHITECTURE.md

## Topology

- `main.go` boots Wails, embeds `frontend/dist`, and binds a single `App`.
- `app.go` is the Wails RPC boundary. Public methods on `App` are callable from the frontend.
- `internal/` contains the backend domain logic, persistence, broker integrations, and lifecycle managers.
- `frontend/src/` contains the React desktop UI. `frontend/src/shared/api/index.ts` is the frontend entry point for Wails RPC bindings.
- `frontend/wailsjs/` is generated from the Go surface and is not a hand-edited source of truth.
- Runtime user state lives in the resolved local config file and OS config directory.

## Startup And Event Flow

1. `main.go` calls `wails.Run(...)` with `App` bound into the runtime.
2. `App.startup()` initializes profile storage, plugin storage, stream/search managers, broker client pool, metadata cache, schema registries, and the async update check.
3. Frontend code calls generated Wails bindings through `@shared/api`.
4. Long-running stream and search sessions emit events back to the frontend through `runtime.EventsEmit`.
5. Frontend Zustand stores and feature UIs reconcile RPC responses plus event streams into visible state.

## Backend Package Map

| Path | Responsibility | Notes |
| --- | --- | --- |
| `internal/apperr` | User-facing error helpers | Keeps validation/not-found errors structured. |
| `internal/broker` | Shared broker-facing DTOs and topic metadata cache | Pulsar runtime calls live in `internal/pulsar*` packages. |
| `internal/config` | Runtime config path resolution | Owns `.pulsardesk.json` and `.pulsardesk.plugins.json` locations. |
| `internal/plugin` | Decoder plugin model and persistence | Plugins are stored in the resolved plugin config file, scripts execute in the frontend JS engine. |
| `internal/profile` | Profile and broker data model plus JSON storage | This is the source of truth for user connection config. |
| `internal/schema` | Confluent-compatible Schema Registry access and Avro decode | Registry uses an LRU cache. |
| `internal/search` | Long-running history search sessions | Mirrors stream lifecycle patterns. |
| `internal/stream` | Observer and consumer session lifecycle | Owns streaming session creation, commit, and shutdown. |
| `internal/updater` | Release update checks | Runs asynchronously after startup. |

## Frontend Shape

- `frontend/src/app/` wires providers, error boundaries, styles, and the minimal router.
- `frontend/src/pages/` owns top-level screens. Today the app is effectively two views: the main shell and settings.
- `frontend/src/widgets/` composes major panes such as the sidebar, dashboard, stream pane, and profile bar.
- `frontend/src/features/` owns task-focused UI such as broker connect, topic observe/consume, plugin management, and update checks.
- `frontend/src/entities/` owns reusable domain state, types, and small UI units.
- `frontend/src/shared/` holds UI primitives, formatting helpers, config, and the Wails API facade.

## State And Persistence

- Saved Pulsar connection configs, topic groups, pinned topics, credential metadata, Pulsar bearer tokens, and Schema Registry passwords are stored in `.pulsardesk.json`.
- If the current working directory already contains `.pulsardesk.json`, that file is used for both reads and writes; otherwise the app falls back to `$HOME/.pulsardesk.json`.
- A saved Pulsar config persists connection endpoints plus auth mode, plaintext Pulsar tokens, TLS, and Schema Registry settings including passwords. Tenant and namespace are discovered live from the Pulsar admin API and are not stored in config.
- The main shell treats each saved profile as one Pulsar connection, discovers tenants and namespaces live in the left sidebar, and shows the selected namespace's topics in the main dashboard.
- Shell navigation keeps connection selection and resource browsing separate: the top profile bar owns config switching, while the left sidebar owns active-config tenant and namespace selection.
- Plugin definitions are stored in `.pulsardesk.plugins.json`.
- If the current working directory already contains `.pulsardesk.plugins.json`, that file is used for both reads and writes; otherwise the app falls back to `$HOME/.pulsardesk.plugins.json`.
- TLS certificate settings store file paths only; the certificate files themselves stay outside the repository.

## High-Value Invariants

- `App` should orchestrate, not contain business logic.
- Long-lived background work must have an explicit shutdown path on app shutdown and profile switch.
- Frontend code should not reach into generated Wails bindings directly; keep the indirection through `@shared/api`.
- Namespace-scoped UI such as topic creation, stats, and subscription views should derive their context from the current tree selection, not from persisted profile fields.
- The left sidebar does not duplicate top-level config selection, and topic action menus stay in the main topic list.
- User-destructive Pulsar actions should remain explicit product actions, not hidden side effects.
- Repo-local docs should explain recurring architecture and product choices that an agent cannot infer from filenames alone.

## Common Change Routing

- Add or change a Wails API method: `app.go`, related `internal/*`, then `make generate`.
- Change profile storage or secret handling: `internal/profile/`, `internal/config/`, then update `docs/SECURITY.md`.
- Change Pulsar runtime behavior: `internal/pulsar*`, `internal/stream/`, `internal/search/`, then update `docs/RELIABILITY.md`.
- Change settings workflows: `frontend/src/pages/settings/`, relevant `features/broker-connect/`, maybe `entities/profile/`.
- Change stream UI behavior: `frontend/src/widgets/stream-pane/`, `entities/message/`, and session stores.
