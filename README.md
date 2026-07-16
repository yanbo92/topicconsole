<div align="center">
  <img src="build/appicon.png" width="128" height="128" alt="PulsarDesk logo" />

  # PulsarDesk

  **A cross-platform desktop client for Apache Pulsar®.**
  Built for developers who want clarity, not complexity.

  <a href="https://github.com/yanbo92/pulsardesk/actions/workflows/build.yml"><img src="https://github.com/yanbo92/pulsardesk/actions/workflows/build.yml/badge.svg" alt="Build" /></a>
  <a href="https://github.com/yanbo92/pulsardesk/releases"><img src="https://img.shields.io/github/v/release/yanbo92/pulsardesk?include_prereleases" alt="Release" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-AGPL--v3-blue" alt="License: AGPLv3" /></a>
  <img src="https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-blue" alt="Platforms" />
  <img src="https://img.shields.io/github/downloads/yanbo92/pulsardesk/total?color=blue" alt="Downloads" />
  <img src="https://img.shields.io/badge/Go-1.24+-00ADD8?logo=go&logoColor=white" alt="Go" />
  <img src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white" alt="React" />
  <img src="https://img.shields.io/badge/Wails-v2-00b395" alt="Wails" />

  **English** · [简体中文](./README.zh-CN.md)
</div>

---

> **Status:** PulsarDesk is `v0.1.x` — early and actively developed. APIs and UI
> may change before `1.0`. Feedback and bug reports are very welcome.

## Table of Contents

- [Why PulsarDesk?](#why-pulsardesk)
- [Features](#features)
- [Screenshots](#screenshots)
- [Installation](#installation)
- [Quick Start](#quick-start)
- [Configuration](#configuration)
- [Building from Source](#building-from-source)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Contributing](#contributing)
- [License](#license)

## Why PulsarDesk?

Most streaming GUIs are heavy, slow, or require a running server. PulsarDesk is a
**single self-contained binary (~15 MB)** that connects directly to your Pulsar
brokers — no Docker, no JVM, no cloud account.

| | PulsarDesk | Typical alternatives |
|---|---|---|
| Install size | ~15 MB binary | 200–500 MB + JVM / Docker |
| Startup | Instant | 5–30 seconds |
| Read without side effects | **Observer mode** — reads without creating a durable subscription | Rare or absent |
| Credentials | Stored in a local config file | Config files |
| Platforms | macOS · Windows · Linux | Often macOS / Linux only |

**No Docker. No JVM. No cloud account.**

## Features

**🔎 Stream messages in real time**
- **Observer mode** — read with a Pulsar *Reader*, without creating a durable subscription
- **Subscription mode** — consume through a Pulsar subscription and acknowledge when you're ready
- **Live regex filter** — filter by key / value while the stream is running
- **Multi-tab** — stream multiple topics side by side
- **Export** — save the message buffer to JSON or CSV
- **Virtualized list** — 50 000+ messages, no freezing

**🛠️ Admin operations**
- Browse live Pulsar tenants and namespaces, then manage topics in the main view
- Create non-partitioned or partitioned persistent topics; delete non-partitioned persistent topics
- View namespace-level topic, producer, consumer, subscription, and backlog counts
- List topic subscriptions from Pulsar Admin
- Produce messages with key, value, and headers

**🔌 Broker connections**
- Pulsar service / admin URLs with live tenant and namespace discovery
- Multiple named credentials per broker — swap active credentials from the dashboard
- Import / export settings as JSON backup (includes topic groups and pinned topics)

**📁 Topic organisation**
- **Pinned topics** — star your most-used topics so they always appear first
- **Topic groups** — organise topics into named folders
- **Advanced search** — scan from the beginning with bounded matches and regex filters

**🖥️ Brokers**
- Manage Pulsar brokers as one flat list — no environment grouping in the UI
- Switch configs instantly from the top bar or <kbd>⌘K</kbd> without disrupting running sessions

## Screenshots

> Screenshots live under [`screenshots/`](./screenshots/). If the folder is empty
> in your checkout, the images below won't render — they're kept out of the repo
> by default. Drop your captures there to enable them.

<table>
  <tr>
    <td width="50%" align="center"><b>Observe a topic — choose your start position</b></td>
    <td width="50%" align="center"><b>Produce a message</b></td>
  </tr>
  <tr>
    <td><img src="screenshots/Screenshot-1.png" alt="Observe topic dialog" /></td>
    <td><img src="screenshots/Screenshot-3.png" alt="Produce message dialog" /></td>
  </tr>
  <tr>
    <td width="50%" align="center"><b>Inspect every message in detail</b></td>
    <td width="50%" align="center"><b>Manage brokers</b></td>
  </tr>
  <tr>
    <td><img src="screenshots/Screenshot-4.png" alt="Message detail view" /></td>
    <td><img src="screenshots/Screenshot-2.png" alt="Settings page" /></td>
  </tr>
</table>

## Installation

Download the latest build from the [Releases](https://github.com/yanbo92/pulsardesk/releases) page.

| Platform | File | Notes |
|---|---|---|
| macOS (Apple Silicon) | `pulsardesk-darwin-arm64.zip` | Drag `PulsarDesk.app` to **Applications** |
| macOS (Intel) | `pulsardesk-darwin-amd64.zip` | Drag `PulsarDesk.app` to **Applications** |
| Windows | `pulsardesk-windows-amd64-installer.exe` | Requires WebView2 (pre-installed on Windows 11) |
| Linux | `pulsardesk-linux-amd64.tar.gz` | See Linux notes below |

**macOS — first launch:** right-click the app → _Open_ if blocked by Gatekeeper.
If you see _"PulsarDesk.app is damaged and can't be opened"_, clear the quarantine
attribute:

```bash
xattr -cr /path/to/PulsarDesk.app
```

**Linux dependencies:**

```bash
sudo apt-get install libgtk-3-0 libwebkit2gtk-4.0-37 libsecret-1-0
```

## Quick Start

1. Launch PulsarDesk — the main window opens with an empty sidebar.
2. Press <kbd>⌘,</kbd> (macOS) or <kbd>Ctrl+,</kbd> (Windows/Linux) to open **Settings**.
3. Click **Add Broker**, fill in the Pulsar service / admin URLs, then **Test Connection**.
4. Save and close Settings — your config appears in the top bar.
5. Use the left sidebar to select a tenant and namespace, then manage topics in the main view.
6. Click a topic → **Observe** (reader, no durable cursor) or **Consume** (subscription with ack).

**Keyboard shortcuts**

| Shortcut | Action |
|---|---|
| <kbd>⌘K</kbd> / <kbd>Ctrl+K</kbd> | Broker switcher |
| <kbd>⌘,</kbd> / <kbd>Ctrl+,</kbd> | Settings |

## Configuration

| File | Location |
|---|---|
| `.pulsardesk.json` | The current working directory if the file already exists there; otherwise `$HOME/.pulsardesk.json` |

`.pulsardesk.json` stores Pulsar broker URLs, connection metadata, topic groups,
pinned topics, and Pulsar bearer tokens **in plaintext**. Back it up or inspect it
freely — and keep in mind that anyone with read access to the file can read your tokens.

## Building from Source

**Prerequisites:** Go 1.24+, Node.js 18+, and the Wails CLI.

```bash
# 1. Install the Wails CLI
go install github.com/wailsapp/wails/v2/cmd/wails@latest
```

Platform prerequisites:

- **macOS:** `xcode-select --install`
- **Linux:** `sudo apt-get install libgtk-3-dev libwebkit2gtk-4.0-dev libsecret-1-dev`
- **Windows:** WebView2 runtime (pre-installed on Windows 11)

```bash
# 2. Clone and run
git clone https://github.com/yanbo92/pulsardesk.git
cd pulsardesk

make dev        # development with hot reload  (equivalent to: wails dev)
make build      # production build for the current platform
```

Cross-compile via the included Makefile targets:

```bash
make build-mac       # macOS Intel        (darwin/amd64)
make build-mac-arm   # macOS Apple Silicon(darwin/arm64)
make build-win       # Windows amd64      (NSIS installer)
make build-linux     # Linux amd64
make build-all       # all four platforms
```

Output lands in `build/bin/`. See `make help` for the full target list, and
[`ARCHITECTURE.md`](./ARCHITECTURE.md) for how the pieces fit together.

Other useful targets:

```bash
make check          # go vet + go test
make lint           # go vet + frontend ESLint
make verify         # full local verification (lint + tests + frontend build)
make pulsar-up      # spin up a local Pulsar standalone via Docker for testing
```

## Architecture

- `main.go` boots Wails, embeds `frontend/dist`, and binds a single `App`.
- `app.go` is the Wails RPC boundary — public methods on `App` are callable from the frontend.
- `internal/` holds the backend domain logic, persistence, broker integrations, and lifecycle managers.
- `frontend/src/` is the React desktop UI; `frontend/src/shared/api/` is the single entry point for Wails bindings.

See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for the full package map, event flow, and invariants.

## Tech Stack

| Layer | Technology |
|---|---|
| Native window & RPC bridge | [Wails v2](https://wails.io) |
| Pulsar client | [pulsar-client-go](https://github.com/apache/pulsar-client-go) |
| UI components | [shadcn/ui](https://ui.shadcn.com/) + Tailwind CSS |
| State management | [Zustand](https://github.com/pmndrs/zustand) |
| Frontend build | Vite + React 18 + TypeScript |
| List virtualisation | [@tanstack/react-virtual](https://tanstack.com/virtual) |

## Contributing

Pull requests are welcome! For larger changes, please open an issue first to
discuss what you'd like to change.

After changing public methods on the `App` struct, regenerate the TypeScript bindings:

```bash
make generate      # equivalent to: wails generate module
```

Before opening a PR, make sure local checks pass:

```bash
make verify
```

## License

PulsarDesk is licensed under the **GNU Affero General Public License v3.0**
([AGPLv3](./LICENSE)).

This project is derived from [kafkalet](https://github.com/sneiko/kafkalet),
which is licensed under the MIT License. MIT-licensed portions originating from
kafkalet remain under MIT; see [`NOTICE`](./NOTICE) for the full attribution
and the third-party license text.

---

<sub>Apache Pulsar® is a registered trademark of the Apache Software Foundation.
PulsarDesk is an independent project and is not affiliated with or endorsed by
the ASF.</sub>
