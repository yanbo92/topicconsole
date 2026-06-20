# FRONTEND.md

## Current Shape

- `frontend/src/app/router.tsx` is intentionally minimal and renders `MainPage`.
- `frontend/src/pages/main/ui/MainPage.tsx` owns the desktop shell, settings toggle, and per-config full-height workspace tabs for dashboard, stream, and search views.
- `frontend/src/pages/settings/ui/SettingsPage.tsx` owns saved Pulsar config management, import/export, update checks, and plugin management entry points.
- `frontend/src/shared/api/index.ts` is the only supported import surface for Wails RPC bindings and runtime events.
- `frontend/src/shared/lib/i18n.tsx` provides lightweight English/Chinese UI localization. Chinese is the default locale, and the top bar language button switches locales.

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
- Preserve the current alias scheme from `frontend/vite.config.ts` and `frontend/tsconfig.json`.
- Treat `frontend/wailsjs/` as derived output. Fix the Go source of truth, then regenerate.
- Keep Pulsar terms aligned with common Pulsar Chinese usage: topic = 主题, subscription = 订阅, tenant = 租户, namespace = 命名空间, producer = 生产者, consumer = 消费者.
- For Codex browser smoke checks, use the documented Wails browser path in [SELF_TEST.md](SELF_TEST.md).

## Browser Smoke Mode

- `make dev` starts Wails dev mode and prints the browser-capable endpoint `http://localhost:34115/`.
- Use that `34115` endpoint for Codex browser tests, not the raw Vite watcher port.
- The `34115` endpoint is wired through Wails and can call bound Go methods from the browser session.
- Real native shell behavior still requires testing the desktop app itself.

## High-Value Files

- `frontend/src/pages/main/ui/MainPage.tsx`: top-level shell and workspace tab behavior
- `frontend/src/pages/settings/ui/SettingsPage.tsx`: settings workflows and saved config management
- `frontend/src/widgets/profile-bar/ui/ProfileBar.tsx`: top shell controls, excluding config selection
- `frontend/src/widgets/sidebar/ui/Sidebar.tsx`: config/resource navigation and sidebar sizing/collapse behavior
- `frontend/src/widgets/sidebar/ui/ResourceTree.tsx`: config, tenant, and namespace discovery tree
- `frontend/src/widgets/broker-dashboard/ui/BrokerDashboard.tsx`: active-profile tabs and namespace-scoped dashboard state
- `frontend/src/widgets/broker-dashboard/ui/TopicsTab.tsx`: selected-namespace topic list, pinned topics, topic groups, and topic actions
- `frontend/src/widgets/stream-pane/ui/SessionTabBar.tsx`: dashboard, stream, and search workspace tabs
- `frontend/src/widgets/stream-pane/ui/StreamPane.tsx`: active message stream rendering and stream event bridge
- `frontend/src/entities/profile/model/store.ts`: profile cache and active-profile bootstrap
- `frontend/src/entities/session/model/store.ts`: active session state

## Discovery Model

- A saved profile stores connection endpoints plus auth-related settings only; it does not persist a default tenant or namespace.
- The active profile dashboard loads tenants, namespaces, and topics live through Wails RPC calls backed by Pulsar admin APIs.
- Config selection in the sidebar switches the active profile. Namespace selection below that config opens or focuses a dashboard workspace tab keyed by profile, tenant, and namespace; that dashboard drives stats, subscription listing, topic listing, and create-topic actions.
- Pinned topics and topic groups store full topic names so they remain unambiguous across tenants and namespaces.
- Batch stream opening keeps one source per tab. The batch dialog may browse topics from any saved profile by passing explicit profile IDs to discovery RPCs; it must not call `SwitchProfile` just to browse another config.
- Stream tabs must keep collecting backend `stream:<sessionId>` events while inactive. Batch-opened observer/consumer tabs are expected to run concurrently, not only after the user focuses each tab.
- Stream and search event subscriptions live in workspace-level bridge components, not only inside the visible pane. Do not move those subscriptions back into tab content unless inactive tabs still receive events.

## Shell Navigation

- The left sidebar is the canonical place to choose the active config and browse that config's tenants and namespaces.
- Switching configs from the sidebar calls `SwitchProfile` and scopes the visible workspace tab strip to that config. Existing dashboard, stream, and search tabs for the same config are kept and restored when the user returns to that config.
- Selecting a namespace opens or focuses a dashboard workspace tab. Dashboard tabs are frontend view state only; they do not create backend stream/search sessions.
- The dashboard and every reader/consumer/search session share one browser-style workspace tab strip. Opening a stream session should switch the main content area to a full-height tab, not split the dashboard and stream vertically.
- Topic rows, topic groups, pinned topics, and topic action menus belong in the main `Topics` view for the selected namespace.
- Batch stream opening belongs behind the `Topics` view's dedicated `Batch open` entry. The batch dialog owns its temporary source basket, including additions from the current config and other saved configs. Starting a batch creates ordinary one-topic stream tabs.
- Do not add another config picker to the top bar; duplicate config selection makes it unclear whether the user is switching connections or browsing resources.
- When no config exists, the sidebar should show an empty state that points users to Settings.
- Switching configs loads the selected config's namespace tree without clearing that config's existing workspace tabs.

## Current Gaps

- There is no dedicated frontend interaction test suite yet.
- The app does not use a real route library today; view switching is local state.
- Browser-driven smoke checks are repeatable through `make dev`, but they are still manual.
