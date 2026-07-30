# Configurable stream buffer limit

## Goal

Give users one persisted setting that bounds message memory for each Pulsar stream session in both the desktop frontend and Go runtime.

## Background

Before this change, the frontend retained 10,000 complete messages per stream tab while Reader and Consumer receiver queues relied on the Pulsar client default of 1,000. Inactive tabs continued collecting messages, so memory scaled with the number of open sessions. Consumer sessions also retained every unacknowledged message ID until commit, and stopped sessions left IDs in the manager's profile index.

## Requirements

- R1: Settings exposes one local `Messages per stream` numeric preference, persisted in browser storage, with a default of 1,000 and a valid range of 100 through 10,000.
- R2: The setting limits each frontend stream session's retained messages. Reducing it trims existing buffers immediately while preserving the most recently received messages.
- R3: Every observer and consumer start path, including timestamp starts, batch starts, and restarts, passes the same setting to the Go runtime. The runtime validates it and applies it as Pulsar's `ReceiverQueueSize`.
- R4: A consumer must not accumulate more pending acknowledgement IDs than the configured limit; after reaching it, it waits for an explicit commit before receiving more.
- R5: Stopping a session removes its ID from the profile-session index.
- R6: Existing running sessions are not restarted when the setting changes. Their frontend buffer updates immediately; their Pulsar receive queue adopts the setting on the next start or restart.

## Acceptance Criteria

- [x] Settings displays and persists the single buffer-limit value.
- [x] The frontend caps every session's messages at the configured value and trims existing messages when lowered.
- [x] Normal, timestamp, batch, and restart observer/consumer calls supply the configured queue size through regenerated Wails bindings.
- [x] Go validates queue sizes in the 100–10,000 range and configures Reader and Consumer queues with the accepted value.
- [x] Consumer pending acknowledgement IDs and profile session IDs are bounded by session lifecycle.
- [x] `go test ./internal/stream`, frontend lint/build, and `make check` pass.

## Out of Scope

- Measuring process RSS in the desktop app or adding automatic memory-pressure eviction.
- Changing Pulsar broker retention, subscriptions, or acknowledgement semantics beyond pausing receive when the configured pending-ID limit is reached.
- Forcing a running stream session to restart after its setting changes.
