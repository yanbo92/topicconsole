# FRONTEND.md

## Current Shape

- `frontend/src/app/router.tsx` is intentionally minimal and renders `MainPage`.
- `frontend/src/pages/main/ui/MainPage.tsx` owns the desktop shell, broker selection, settings toggle, and dashboard/stream split layout.
- `frontend/src/pages/settings/ui/SettingsPage.tsx` owns broker management, import/export, update checks, and plugin management entry points.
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

- `frontend/src/pages/main/ui/MainPage.tsx`: top-level shell and split layout behavior
- `frontend/src/pages/settings/ui/SettingsPage.tsx`: settings workflows and broker management
- `frontend/src/widgets/sidebar/ui/Sidebar.tsx`: broker and topic navigation
- `frontend/src/widgets/broker-dashboard/ui/BrokerDashboard.tsx`: broker-level tabs and stats
- `frontend/src/widgets/stream-pane/ui/StreamPane.tsx`: active message stream rendering
- `frontend/src/entities/profile/model/store.ts`: profile cache, flat broker selector, and default-profile bootstrap
- `frontend/src/entities/session/model/store.ts`: active session state

## Current Gaps

- There is no dedicated frontend interaction test suite yet.
- The app does not use a real route library today; view switching is local state.
- Browser-driven smoke checks are repeatable through `make dev`, but they are still manual.
