# RELIABILITY.md

## Current Safeguards

- Pulsar Admin network operations use explicit request contexts and bounded timeouts.
- Pulsar client work is scoped to feature packages and long-running sessions so lifecycle ownership stays visible.
- `internal/stream/Manager` and `internal/search/Manager` own long-lived session lifecycle and provide stop paths for single sessions, per-broker sessions, and global shutdown.
- `internal/pulsarmeta/ScanManager` owns topic and subscription namespace scans. It uses four workers, gives each Admin request its own 10-second timeout, emits results in batches, and treats individual topic failures as partial results.
- Topic discovery returns names before partition metadata enrichment completes. Subscription scans emit each completed batch instead of waiting for every topic stat request.
- Tenant and namespace discovery preserves Pulsar Admin error details. Tokens without list permission return warnings alongside manually saved fallback resources so the tree stays usable without hiding the permission failure.
- `App.shutdown()` stops stream, search, and metadata scan sessions.
- Update checks run asynchronously after startup instead of blocking app boot.

## Reliability Invariants

- Any new long-running goroutine should have a clear owner and a shutdown path.
- Profile switches must not leave stale stream or search sessions behind.
- Network calls should keep explicit deadlines rather than relying on unbounded default contexts.
- Namespace scans must remain cancellable when the selected namespace changes or the user refreshes, and stale request IDs must not update the new view.
- A single missing, slow, or failed topic metadata request must not discard successful results from other topics.
- Cache layers should be safe to rebuild from source data; avoid hidden singleton state when possible.

## Verification Paths

- Backend verification: `make check`
- Full local verification: `make verify`
- Harness structure verification: `make harness-check`
- Browser smoke verification: follow the [Self-test guide](./self-test-guide.md) with `make dev`

## Known Gaps

- There is not yet a broad automated regression suite for stream/search lifecycle behavior.
- Browser smoke checks cover UI boot and navigation through the Wails dev bridge, but not every native-shell or Pulsar-backed behavior.
- The repo does not yet expose a standardized local observability or replay harness for agent use.
