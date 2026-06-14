# RELIABILITY.md

## Current Safeguards

- Pulsar Admin network operations use explicit request contexts and short app-level timeouts.
- Pulsar client work is scoped to feature packages and long-running sessions so lifecycle ownership stays visible.
- `internal/stream/Manager` and `internal/search/Manager` own long-lived session lifecycle and provide stop paths for single sessions, per-broker sessions, and global shutdown.
- `App.shutdown()` stops stream and search sessions.
- Schema Registry lookups are cached with an LRU in `internal/schema/registry.go`.
- Update checks run asynchronously after startup instead of blocking app boot.

## Reliability Invariants

- Any new long-running goroutine should have a clear owner and a shutdown path.
- Profile switches must not leave stale stream or search sessions behind.
- Network calls should keep explicit deadlines rather than relying on unbounded default contexts.
- Cache layers should be safe to rebuild from source data; avoid hidden singleton state when possible.

## Verification Paths

- Backend verification: `make check`
- Full local verification: `make verify`
- Harness structure verification: `make harness-check`
- Browser smoke verification: follow [SELF_TEST.md](SELF_TEST.md) with `make dev`

## Known Gaps

- There is not yet a broad automated regression suite for stream/search lifecycle behavior.
- Browser smoke checks cover UI boot and navigation through the Wails dev bridge, but not every native-shell or Pulsar-backed behavior.
- The repo does not yet expose a standardized local observability or replay harness for agent use.
