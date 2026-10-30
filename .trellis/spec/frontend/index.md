# FRONTEND.md

## Current Shape

- `frontend/src/app/router.tsx` is intentionally minimal and renders `MainPage`.
- `frontend/src/pages/main/ui/MainPage.tsx` owns the desktop shell, settings toggle, and global full-height workspace tabs for dashboard, stream, and search views.
- `frontend/src/pages/settings/ui/SettingsPage.tsx` owns saved Pulsar config management, import/export, and update entry points.
- `frontend/src/shared/api/index.ts` is the only supported import surface for Wails RPC bindings and runtime events.
- `frontend/src/shared/lib/i18n.tsx` provides lightweight English/Chinese UI localization. With no saved preference the locale follows the system language (zh → Chinese, otherwise English); the top bar language button switches locales and persists the choice.
- `frontend/src/shared/lib/useTheme.ts` owns the light/dark theme. With no saved preference it follows the system color scheme (`prefers-color-scheme`); the top bar theme button toggles and persists the choice.
- `frontend/src/shared/lib/useReadOnlyMode.ts` owns the local read-only display preference. It defaults to read-only and syncs open views through a custom browser event.

## Directory Roles

| Path | Role |
| --- | --- |
| `frontend/src/app/` | Global providers, styles, router, error boundary |
| `frontend/src/pages/` | Top-level screens |
| `frontend/src/widgets/` | Large composed UI regions |
| `frontend/src/features/` | Task-focused flows and dialogs |
| `frontend/src/entities/` | Domain models, local stores, small reusable UI |
| `frontend/src/shared/` | UI primitives, helpers, config, and API facade |
| `frontend/wailsjs/` | Generated bindings from Wails |

## Editing Rules

- Import generated Wails calls through `@shared/api`, not directly from `@wails/go/main/App`.
- If the Go RPC surface changes, run `make generate` before checking TypeScript.
- Keep view-specific state close to the page or feature that owns it. Use shared Zustand stores only for cross-cutting desktop state.
- Use the shared `DateTimePicker` for date-time input so formatting and interaction remain consistent across desktop platforms.
- Shared dialog primitives provide viewport-height scrolling as a safety net. Complex dialogs that use `overflow-hidden` must provide an explicit `min-h-0` inner scroll region.
- Preserve the current alias scheme from `frontend/vite.config.ts` and `frontend/tsconfig.json`.
- Treat `frontend/wailsjs/` as derived output. Fix the Go source of truth, then regenerate.
- Keep Pulsar terms aligned with common Pulsar Chinese usage: topic = 主题, subscription = 订阅, tenant = 租户, namespace = 命名空间, producer = 生产者, consumer = 消费者.
- For Codex browser smoke checks, use the documented Wails browser path in the [Self-test guide](../guides/self-test-guide.md).

## Browser Smoke Mode

- `make dev` starts Wails dev mode and prints the browser-capable endpoint `http://localhost:34115/`.
- Use that `34115` endpoint for Codex browser tests, not the raw Vite watcher port.
- The `34115` endpoint is wired through Wails and can call bound Go methods from the browser session.

## Connector Definition Editor

- Keep connector definition management separate from the discovery run/import dialog and open it from Settings.
- Use these user-facing terms: `Discovery Connector` / `环境连接器`, `Connection Config` / `连接配置`, `Connector Definition` / `环境连接器定义`, and `Bundled Version` / `内置版本`. Internal `Profile` and `ConnectorSource` names remain implementation details.
- Keep workflow actions concise: `Environment Import → Run → Save` / `环境导入 → 运行 → 保存` and `Environment Update → Rerun → Apply` / `环境更新 → 重新运行 → 应用`. Put complete object and mechanism names in the surrounding description instead of every button.
- Translate known connector input identifiers and backend status/diff values only at render time. Preserve raw contract values for logic, and show unknown custom input identifiers unchanged.
- Use `ConnectorInfo.runtime` to show SSH authentication fields only for `ssh`
  connectors. A `local` connector must not request or persist SSH credentials.
- Load Monaco lazily and configure its editor worker from the locally installed package. Do not allow `@monaco-editor/react` to fall back to a CDN loader.
- Treat backend validation as authoritative. Debounce requests, ignore stale revisions, and render returned diagnostics both as Monaco markers and readable text.
- During save or restore, make the editor and navigation immutable so a completed mutation cannot overwrite newer unsaved text.
- Require explicit confirmation before closing, switching files, or restoring the bundled version when the action would discard a dirty definition.
- Real native shell behavior still requires testing the desktop app itself.
- Connector definitions may execute direct local commands as well as remote SSH
  shell commands. Keep the editor warning runtime-neutral and tell users to use
  only trusted definitions.

## Produce Message Editor (Monaco highlight-only)

- The produce value field (`features/message-produce`) is a single Monaco editor — no separate preview pane. Do not re-render the value in a second highlighted block; that shows pasted JSON twice.
- Configure Monaco per feature in `features/message-produce/lib/monaco.ts`, mirroring the connector editor: local `monaco-editor/editor/editor.api.js` + `monaco-editor/editor/editor.worker.js?worker`, `loader.config({ monaco })`. The Vite alias maps `monaco-editor/*` to the package's `esm/vs/*` tree. No CDN loader.
- For highlight-only JSON, call `jsonDefaults.setModeConfiguration({ tokens: true, <everything else>: false })`. Tokenization is main-thread; validation/folding/symbols/hovers/completion/formatting/colors/selectionRanges run in the json worker, which this setup does not ship — leaving them on makes Monaco call the generic editor worker and spam `Missing requestHandler` console errors.
- This Monaco version (0.56) does **not** expose `monaco.languages.json`; `jsonDefaults` is a named export of `monaco-editor/language/json/monaco.contribution.js` (ships no matching `.d.ts`, so declare the type in `src/vite-env.d.ts`).
- The produce value is free-form text (not required JSON); keep JSON diagnostics off so plain-text payloads don't get error squiggles.

## High-Value Files

- `frontend/src/pages/main/ui/MainPage.tsx`: top-level shell and workspace tab behavior
- `frontend/src/pages/settings/ui/SettingsPage.tsx`: settings workflows and saved config management
- `frontend/src/widgets/profile-bar/ui/ProfileBar.tsx`: top shell controls, excluding config selection
- `frontend/src/widgets/sidebar/ui/Sidebar.tsx`: config/resource navigation and sidebar sizing/collapse behavior
- `frontend/src/widgets/sidebar/ui/ResourceTree.tsx`: config, tenant, and namespace discovery tree
- `frontend/src/widgets/broker-dashboard/ui/BrokerDashboard.tsx`: namespace-scoped dashboard state and topic/subscription views
- `frontend/src/features/broker-connect/ui/AvroSchemasTab.tsx`: local `.avsc` path selection for config-owned Avro mappings
- `frontend/src/widgets/broker-dashboard/ui/TopicsTab.tsx`: selected-namespace topic list, incremental partition metadata, pinned topics, topic groups, and topic actions
- `frontend/src/widgets/broker-dashboard/ui/SubscriptionsTab.tsx`: incrementally merges namespace subscription scan batches and reports scan progress or partial failures
- `frontend/src/widgets/stream-pane/ui/SessionTabBar.tsx`: dashboard, stream, and search workspace tabs
- `frontend/src/widgets/stream-pane/ui/StreamPane.tsx`: active message stream rendering and stream event bridge
- `frontend/src/entities/profile/model/store.ts`: profile cache and active-profile bootstrap
- `frontend/src/entities/session/model/store.ts`: active session state

## Read-Only Display Mode

- The workspace defaults to read-only display mode. With no saved preference, `useReadOnlyMode` treats the setting as enabled.
- The setting is frontend-only local storage. It hides risky controls, but it does not replace Pulsar credentials, ACLs, or backend validation.
- Read-only mode keeps browsing, topic listing, namespace stats, subscriptions listing, topic info, observer sessions, search sessions, export, pinned topics, and topic groups visible.
- Read-only mode hides topic creation, topic deletion, produce actions, consume/subscription start actions, batch consumer mode, acknowledgement actions, and restarting stopped consumer sessions.
- New topic or stream controls that can write data, create durable subscriptions, move subscription cursors, or acknowledge messages must be gated behind `useReadOnlyMode`.
- Settings owns the user-facing toggle under feature display. Do not add per-profile read-only flags unless product behavior changes.

## Discovery Model

- A saved config stores connection endpoints plus auth-related settings only; it does not persist a default tenant or namespace.
- Dashboard tabs load tenants, namespaces, and topics live through Wails RPC calls backed by Pulsar admin APIs.
- Namespace selection below a saved config opens or focuses a dashboard workspace tab keyed by profile, tenant, and namespace; that dashboard drives stats, subscription listing, topic listing, and create-topic actions.
- Topic and subscription tabs register request-scoped Wails event listeners before starting a metadata scan, and cancel that scan when the namespace changes, the tab unmounts, or the user refreshes.
- The topic tab displays discovered topics immediately and updates partition counts in place; partition-enrichment progress is intentionally not exposed as topic-count progress.
- The subscriptions tab displays batches as topic stats complete and keeps its scanned-topic progress visible because the result set is still growing.
- Pinned topics and topic groups store full topic names so they remain unambiguous across tenants and namespaces.
- Batch stream opening keeps one source per tab. The batch dialog may browse topics from any saved profile by passing explicit profile IDs to discovery RPCs; it must not call `SwitchProfile` just to browse another config.
- Stream tabs must keep collecting backend `stream:<sessionId>` events while inactive. Batch-opened observer/consumer tabs are expected to run concurrently, not only after the user focuses each tab.
- Stream and search event subscriptions live in workspace-level bridge components, not only inside the visible pane. Do not move those subscriptions back into tab content unless inactive tabs still receive events.
- Local Avro schema paths live under `Edit Config -> Schemas` for mappings already defined in the profile config. Topic pattern CRUD stays out of the v1 UI.

## Shell Navigation

- The left sidebar is the canonical place to browse saved configs and their tenants and namespaces without entering a profile-scoped shell mode.
- Sidebar search loads tenant lists across saved configs and filters tenant names. It does not search or bulk-load namespaces.
- Expanding a config in the sidebar must not call `SwitchProfile`; discovery should use explicit `profileId` APIs so stream and search sessions from other configs keep running.
- Selecting a namespace opens or focuses a dashboard workspace tab. Dashboard tabs are frontend view state only; they do not create backend stream/search sessions.
- The dashboard and every reader/consumer/search session share one browser-style global workspace tab strip. Opening a stream session should switch the main content area to a full-height tab, not split the dashboard and stream vertically.
- Topic rows, topic groups, pinned topics, and topic action menus belong in the main `Topics` view for the selected namespace.
- Batch stream opening belongs behind the `Topics` view's dedicated `Batch open` entry. The batch dialog owns its temporary source basket, including additions from the current config and other saved configs. Starting a batch creates ordinary one-topic stream tabs.
- Do not add another config picker to the top bar; duplicate config selection makes it look like the app still has a global profile mode.
- When no config exists, the sidebar should show an empty state that points users to Settings.
- Selecting a tab should focus that workspace directly, regardless of which config owns it. The sidebar highlight should follow the active dashboard tab, not hide tabs from other configs.

## Current Gaps

- There is no dedicated frontend interaction test suite yet.
- The app does not use a real route library today; view switching is local state.
- Browser-driven smoke checks are repeatable through `make dev`, but they are still manual.

## Related

- [Observer Filtering](../backend/observer-filtering.md) — backend filtering, workspace-owned restarts, and subscribe-before-activate contract.
- [Stream Session Buffering](../backend/stream-session-buffering.md) — shared frontend retention and Go receiver-queue contract.
- [Avro Local Schema Settings UI](./avro-local-schema-ui.md) — V1 UI contract for editing local `.avsc` schema mappings in `Edit Config`.
- [Native Message Export](./message-export.md) — Wails Save As contract for JSON/CSV stream and search exports.
