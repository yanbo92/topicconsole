# AGENTS.md

This file is the map, not the manual. Start here, then follow the links that match the task.

## Quick Start

- Product: `PulsarDesk` is a Wails desktop Pulsar client optimized for direct broker access and low operational overhead.
- Stack: Go backend, Wails RPC bridge, React + TypeScript frontend.
- Full local verification: `make verify`
- Backend verification: `make check`
- Frontend verification: `make frontend-lint frontend-build`
- Harness verification: `make harness-check`
- Browser smoke self-test: `make dev`, then open `http://localhost:34115/` in the Codex in-app browser
- After changing public `App` methods or exported Go models: `make generate`

## Read Next

- System map: [ARCHITECTURE.md](ARCHITECTURE.md)
- Docs index: [docs/index.md](docs/index.md)
- Frontend structure: [docs/FRONTEND.md](docs/FRONTEND.md)
- Browser smoke self-test: [docs/SELF_TEST.md](docs/SELF_TEST.md)
- Product principles: [docs/PRODUCT_SENSE.md](docs/PRODUCT_SENSE.md)
- Reliability guardrails: [docs/RELIABILITY.md](docs/RELIABILITY.md)
- Security and secret handling: [docs/SECURITY.md](docs/SECURITY.md)
- Design invariants: [docs/design-docs/core-beliefs.md](docs/design-docs/core-beliefs.md)
- Product specs: [docs/product-specs/index.md](docs/product-specs/index.md)
- Plans and debt: [docs/PLANS.md](docs/PLANS.md)

## Repository Rules

- Keep `main.go` as bootstrap only.
- Keep `app.go` methods thin. Business logic belongs under `internal/`.
- Treat `frontend/wailsjs/` as generated output. Do not hand-edit it.
- Frontend code should import Wails bindings via `frontend/src/shared/api/index.ts`, not directly from generated files.
- Persist user config through `internal/config` and `internal/profile`; do not add repo-local state for runtime user data.
- Pulsar tokens and Schema Registry passwords are stored plainly in `.pulsardesk.json`; decoder plugins are stored in `.pulsardesk.plugins.json`. For both files, current working directory wins when the file exists, otherwise use `$HOME`. Do not add separate secret stores.
- Match the current repo shape before introducing new abstraction layers.
- Update the docs when architecture, product behavior, or validation workflow changes.

## Change Routing

- Pulsar client creation, auth, pooling, metadata, produce, timeouts: `internal/broker/`
- Profile model, broker config, credential persistence, import/export: `internal/profile/`
- Stream session lifecycle: `internal/stream/`
- Search session lifecycle: `internal/search/`
- Schema Registry and Avro decode: `internal/schema/`
- Decoder plugin persistence: `internal/plugin/`
- App bootstrap and Wails RPC surface: `main.go`, `app.go`
- Main desktop shell UI: `frontend/src/pages/`, `frontend/src/widgets/`
- Generated Wails bindings: `frontend/wailsjs/`

## Validation Expectations

- For Go behavior or backend refactors, run `make check`.
- For UI or TypeScript changes, run `make frontend-lint frontend-build`.
- For UI smoke validation in Codex, run `make dev` and verify `http://localhost:34115/` in the in-app browser.
- For Wails-bound API changes, run `make generate` before frontend verification.
- For doc or harness changes, run `make harness-check`.
- For cross-cutting changes, prefer `make verify`.

## Plans

- Use `docs/exec-plans/active/` for work that spans multiple commits, sessions, or reviewers.
- Move completed plans into `docs/exec-plans/completed/`.
- Record unresolved follow-up work in `docs/exec-plans/tech-debt-tracker.md`.
- Keep plans executable: include acceptance checks, decision logs, and exact files or commands.

## Avoid

- Do not add a second RPC surface beside Wails without a clear product need.
- Do not store credentials in repo files, fixtures, or screenshots.
- Do not edit generated bindings to make TypeScript compile; change the Go source of truth and regenerate.
- Do not bury durable guidance in PR comments or chat when it should live in `docs/`.
