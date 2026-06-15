# PulsarDesk

> A desktop Pulsar client for developers who want clarity, not complexity.

[![Build](https://github.com/sneiko/kafkalet/actions/workflows/build.yml/badge.svg)](https://github.com/sneiko/kafkalet/actions/workflows/build.yml)
![Platform](https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-blue)
![License](https://img.shields.io/badge/license-MIT-green)

---

## Why PulsarDesk?

Most streaming GUIs are heavy, slow, or require a running server. PulsarDesk is a **single self-contained binary (~15 MB)** that connects directly to your Pulsar brokers.

| | PulsarDesk | Others |
|---|---|---|
| Install size | ~15 MB binary | 200–500 MB + JVM / Docker |
| Startup | Instant | 5–30 seconds |
| No side effects mode | **Observer** — reads without creating a durable subscription | Rare or absent |
| Credentials | OS keychain — never written to disk | Config files |
| Platforms | macOS · Windows · Linux | Often macOS/Linux only |

**No Docker. No JVM. No cloud account.**

---

## Installation

Download the latest build from the [Releases](https://github.com/sneiko/kafkalet/releases) page.

| Platform | File | Notes |
|---|---|---|
| macOS (Apple Silicon) | `pulsardesk-darwin-arm64.zip` | Drag `PulsarDesk.app` to Applications |
| macOS (Intel) | `pulsardesk-darwin-amd64.zip` | Drag `PulsarDesk.app` to Applications |
| Windows | `pulsardesk-windows-amd64-installer.exe` | Requires WebView2 (pre-installed on Win 11) |
| Linux | `pulsardesk-linux-amd64.tar.gz` | See Linux notes below |

**macOS:** on first launch right-click → _Open_ if blocked by Gatekeeper. If you see _"PulsarDesk.app is damaged and can't be opened"_, run:

```bash
xattr -cr /path/to/PulsarDesk.app
```

**Linux dependencies:**

```bash
sudo apt-get install libgtk-3-0 libwebkit2gtk-4.0-37 libsecret-1-0
```

---

## Features

**Stream messages in real time**
- **Observer mode** — read with a Pulsar reader, without creating a durable subscription
- **Subscription mode** — consume through a Pulsar subscription and acknowledge when you're ready
- **Live regex filter** — filter key/value while the stream is running
- **Multi-tab** — stream multiple topics side by side
- **Export** — save the message buffer to JSON or CSV
- **Virtualized list** — 50 000+ messages, no freezing

**Admin operations**
- Browse Pulsar topics in the configured tenant and namespace
- Create / delete non-partitioned persistent topics
- View namespace-level topic, producer, consumer, subscription, and backlog counts
- List topic subscriptions from Pulsar Admin
- Produce messages with key, value, and headers

**Connection profiles**
- Pulsar service/admin URLs with tenant and namespace settings
- Multiple named credentials per broker — swap active credentials from the sidebar
- Passwords and tokens stored exclusively in the **OS keychain**

**Topic organisation**
- **Pinned topics** — star your most-used topics so they always appear first
- **Topic groups** — organise topics into named folders
- **Advanced search** — scan from the beginning with bounded matches and regex filters

**Profile system**
- Group Pulsar brokers by environment: `production`, `staging`, `dev`
- Hot-swap profiles in one click: streams stop, new profile connects automatically
- Import / export settings as JSON backup (includes topic groups and pinned topics)

**Extensibility**
- **Schema Registry** — automatic Avro decoding via Confluent Schema Registry
- **JS decoder plugins** — transform raw bytes for Protobuf, MessagePack, or any custom format

---

## Quick Start

1. Launch PulsarDesk — the main window opens with an empty sidebar.
2. Press **⌘,** (macOS) or **Ctrl+,** (Windows/Linux) to open Settings.
3. Click **New Profile**, name it (e.g. `Production`).
4. Click **Add Broker**, fill in the Pulsar service/admin URLs and namespace details, then **Test Connection**.
5. Save and close Settings. Your broker appears in the sidebar.
6. Expand the broker to see topics.
7. Click a topic → **Observe** (reader, no durable cursor) or **Consume** (subscription with ack).

**Keyboard shortcuts**

| Shortcut | Action |
|---|---|
| `⌘K` / `Ctrl+K` | Profile switcher |
| `⌘,` / `Ctrl+,` | Settings |

---

## Configuration

| Platform | Config location |
|---|---|
| macOS | `~/Library/Application Support/kafkalet/` |
| Windows | `%APPDATA%\kafkalet\` |
| Linux | `~/.config/kafkalet/` |

PulsarDesk currently keeps this legacy `kafkalet` directory so existing local profiles continue to load after upgrade.

`profiles.json` stores Pulsar broker URLs, tenant/namespace settings, and non-secret connection metadata. Passwords and tokens are stored exclusively in the OS keychain and are **never** written to `profiles.json`.

---

## Building from Source

**Prerequisites:** Go 1.24+, Node.js 18+, Wails CLI

```bash
go install github.com/wailsapp/wails/v2/cmd/wails@latest
```

**macOS:** `xcode-select --install`
**Linux:** `sudo apt-get install libgtk-3-dev libwebkit2gtk-4.0-dev libsecret-1-dev`

```bash
git clone https://github.com/sneiko/kafkalet.git
cd kafkalet
wails dev          # development with hot reload
wails build        # production build for current platform
```

Cross-compile targets:

```bash
wails build -platform darwin/universal    # macOS universal binary
wails build -platform windows/amd64 -nsis # Windows installer
wails build -platform linux/amd64
```

Output lands in `build/bin/`.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Native window & RPC bridge | [Wails v2](https://wails.io) |
| Pulsar client | [pulsar-client-go](https://github.com/apache/pulsar-client-go) |
| Schema Registry / Avro | [goavro](https://github.com/linkedin/goavro) |
| OS keychain | [go-keyring](https://github.com/zalando/go-keyring) |
| UI components | [shadcn/ui](https://ui.shadcn.com/) + Tailwind CSS |
| State management | [Zustand](https://github.com/pmndrs/zustand) |
| Frontend build | Vite + React 18 + TypeScript |
| List virtualisation | [@tanstack/react-virtual](https://tanstack.com/virtual) |

---

## Contributing

Pull requests are welcome. For larger changes please open an issue first.

After changing public methods on the `App` struct, regenerate TypeScript bindings:

```bash
wails generate module
```

---

## License

[MIT](LICENSE)
