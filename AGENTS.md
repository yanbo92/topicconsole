# TopicConsole — Repository Guide

TopicConsole is a cross-platform Wails v2 desktop client for Apache Pulsar: a Go
backend (`app.go` + `internal/`) exposing RPC to a React 18 + TypeScript
frontend (`frontend/src/`).

## Where things live

- `main.go` — Wails bootstrap; embeds `frontend/dist`, binds one `App`.
- `app.go` — the RPC boundary; public `App` methods are callable from the frontend.
- `internal/` — backend domain logic (`broker`, `pulsarmeta`, `profile`, `schema`,
  `stream`, `search`, `config`, `updater`…).
- `frontend/src/` — React UI; all Wails calls go through `@shared/api`, never the
  generated `frontend/wailsjs/` directly.

See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for the full package map, event flow,
invariants, and "common change routing" — read it before backend or cross-layer work.

## Everyday commands

| Command | Purpose |
|---|---|
| `make dev` | Run with hot reload |
| `make generate` | Regenerate TS bindings — required after changing public `App` methods |
| `make check` | `go vet` + `go test` |
| `make verify` | Full local gate (lint + tests + frontend build) — run before a PR |

> Setup: `make` targets assume Go, Node 18+, and the Wails CLI (a separate
> `go install github.com/wailsapp/wails/v2/cmd/wails@v2.13.0`) are already on
> your PATH. First-time prerequisites and per-OS packages live in
> [README → Building from Source](./README.md#building-from-source).

## Must-know constraints

- Public repo, plaintext secrets: `.topicconsole.json` stores tokens in plaintext;
  never commit secrets, credentials, or private endpoints. See
  [`CONTRIBUTING.md`](./CONTRIBUTING.md) and [`SECURITY.md`](./SECURITY.md).
- `App` orchestrates; business logic lives in `internal/*`.
- Long-lived background work (streams, scans) needs an explicit shutdown path on
  app shutdown and profile switch.

For build/install details and the tech-stack table, see [`README.md`](./README.md).

---

<!-- TRELLIS:START -->
# Trellis Instructions

These instructions are for AI assistants working in this project.

This project is managed by Trellis. The working knowledge you need lives under `.trellis/`:

- `.trellis/workflow.md` — development phases, when to create tasks, skill routing
- `.trellis/spec/` — package- and layer-scoped coding guidelines (read before writing code in a given layer)
- `.trellis/workspace/` — per-developer journals and session traces
- `.trellis/tasks/` — active and archived tasks (PRDs, research, jsonl context)

If a Trellis command is available on your platform (e.g. `/trellis:finish-work`, `/trellis:continue`), prefer it over manual steps. Not every platform exposes every command.

If you're using Codex or another agent-capable tool, additional project-scoped helpers may live in:
- `.agents/skills/` — reusable Trellis skills
- `.codex/agents/` — optional custom subagents

Managed by Trellis. Edits outside this block are preserved; edits inside may be overwritten by a future `trellis update`.

<!-- TRELLIS:END -->
