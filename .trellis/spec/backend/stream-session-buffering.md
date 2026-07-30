# Stream Session Buffering

## Scenario: One configurable stream-buffer limit

### 1. Scope / Trigger

Changing stream buffering is a cross-layer contract: the Settings value controls frontend retention, Pulsar Reader/Consumer prefetch, and consumer pending acknowledgement IDs. It requires this spec because the Wails start-method signatures change with the runtime option.

### 2. Signatures

`App` stream-start methods accept `receiverQueueSize int` after `schema.DecodeOptions`:

```go
StartObserver(profileID, topic, startPosition string, decodeOptions schema.DecodeOptions, receiverQueueSize int)
StartObserverAtTimestamp(profileID, topic string, timestampMs int64, decodeOptions schema.DecodeOptions, receiverQueueSize int)
StartConsumer(profileID, topic, subscriptionName, startPosition string, decodeOptions schema.DecodeOptions, receiverQueueSize int)
StartConsumerAtTimestamp(profileID, topic, subscriptionName string, timestampMs int64, decodeOptions schema.DecodeOptions, receiverQueueSize int)
```

After altering these methods, regenerate `frontend/wailsjs/` with `make generate`; frontend callers must import the regenerated methods only through `@shared/api`.

### 3. Contracts

- `receiverQueueSize` is an integer in the inclusive range 100–10,000.
- The desktop default is 1,000 and the user preference is local browser storage, not a Pulsar profile field.
- The same value must cap the frontend `StreamSession.messages` buffer, `pulsar.ReaderOptions.ReceiverQueueSize`, `pulsar.ConsumerOptions.ReceiverQueueSize`, and consumer pending acknowledgement IDs.
- A running Pulsar client cannot safely have its receiver queue resized. Apply a changed setting to the frontend immediately and to the broker runtime only after a new or restarted session.
- Direct internal manager callers that omit the option (`0`) retain the 1,000 default for compatibility.

### 4. Validation & Error Matrix

| Condition | Behavior |
| --- | --- |
| `0` from an internal manager caller | Normalize to 1,000. |
| `100..10,000` | Start the session with that queue size. |
| `<100` or `>10,000` | Return `receiver queue size must be between 100 and 10000`; do not create a client. |
| Consumer reaches pending-ID limit | Pause receive until `CommitSession` successfully acknowledges IDs. |
| `CommitSession` acknowledgement fails | Keep pending IDs and slots; do not receive more than the limit. |

### 5. Good / Base / Bad Cases

- Good: user sets 500, starts an observer, and both the visible buffer and Reader prefetch use 500.
- Base: no saved preference uses 1,000; an existing running session keeps its prior client queue until restarted.
- Bad: expose a second backend-only queue setting or force-restart a consumer after a Settings change; either makes limits disagree or can disrupt acknowledgement state.

### 6. Tests Required

- `internal/stream/manager_test.go` must assert accepted boundaries and rejected values, plus removal of stopped IDs from profile indexes.
- Update every normal, timestamp, batch, and restart frontend start call; `npm --prefix frontend run build` catches stale Wails signatures.
- Run `make generate` after any public `App` signature change, then `make verify` for Go tests, frontend tests, lint, and build.

### 7. Wrong vs Correct

#### Wrong

```go
reader, err := client.CreateReader(pulsar.ReaderOptions{Topic: topic})
```

This silently uses Pulsar's client default and disconnects the backend memory budget from the frontend cap.

#### Correct

```go
reader, err := client.CreateReader(pulsar.ReaderOptions{
	Topic:             topic,
	ReceiverQueueSize: receiverQueueSize,
})
```

Validate the value in `stream.Manager` before creating the client and pass the same user-selected limit through every UI start path.
