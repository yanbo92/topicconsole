# Timestamp Start and Existing Subscription Warning

Completed. Observe and Consume now support starting from a selected Pulsar publish time, and Consume warns before seeking an existing subscription cursor.

## Goal

Let topic observe and consume sessions start from a selected publish time, while protecting existing Pulsar subscriptions from accidental cursor movement.

Success means:

- Observe supports `latest`, `earliest`, and selected publish time.
- Consume supports `latest`, `earliest`, and selected publish time.
- If the user selects publish time for Consume and enters an existing subscription name, the UI shows an explicit warning modal before starting.
- The warning makes the destructive part clear: seeking an existing subscription changes that subscription's cursor for future consumers too.

## Scope

- Backend stream start paths:
  - `app.go`
  - `internal/stream/manager.go`
  - `internal/stream/observer.go`
  - `internal/stream/consumer.go`
  - `internal/pulsarmeta/subscription_exists.go`
- Frontend topic dialogs:
  - `frontend/src/features/topic-observe/ui/ObserveDialog.tsx`
  - `frontend/src/features/topic-consume/ui/ConsumeDialog.tsx`
  - `frontend/src/shared/lib/i18n.tsx`
- Generated Wails bindings:
  - `frontend/wailsjs/go/main/App.d.ts`
  - `frontend/wailsjs/go/main/App.js`

## Design

### Start mode model

The existing `latest` and `earliest` behavior stays intact. A third UI mode named "Publish time" is backed by a `datetime-local` input.

"Publish time" is used in labels and warning copy because Pulsar `SeekByTime` seeks by message publish time. Message rows may display event time when present, so the start selector avoids implying event-time seek support.

The existing RPCs remain unchanged for existing behavior:

- `StartObserver(profileID, topic, startPosition)`
- `StartConsumer(profileID, topic, subscriptionName, startPosition)`

Timestamp starts use explicit RPCs:

- `StartObserverAtTimestamp(profileID, topic, timestampMs)`
- `StartConsumerAtTimestamp(profileID, topic, subscriptionName, timestampMs)`

### Observe behavior

Observer is non-durable, so selected publish time does not change a broker subscription owned by the user.

Backend flow:

1. Create a reader with `StartMessageID: pulsar.EarliestMessageID()` and inclusive start when timestamp mode is used.
2. Call `reader.SeekByTime(time.UnixMilli(timestampMs))` before starting the poll loop.
3. If the seek fails, close the reader and client and return the error before creating a session.

No warning modal is needed for Observe.

### Consume behavior

For `latest` and `earliest`, current behavior is preserved: `SubscriptionInitialPosition` is passed to `Subscribe`. Pulsar only uses that initial position for new subscriptions.

For publish-time mode:

1. Subscribe with the provided subscription name.
2. Call `consumer.SeekByTime(time.UnixMilli(timestampMs))` before starting the receive loop.
3. Start the session only after seek succeeds.

Seeking an existing subscription is intentionally allowed, but gated by a warning modal because it moves the subscription cursor.

### Existing subscription detection

The frontend does not parse topic names or scan the whole namespace. It calls the focused backend method:

```go
func (a *App) SubscriptionExists(profileID, topic, subscriptionName string) (bool, error)
```

The method:

1. Trims and validates `subscriptionName`.
2. Parses the full topic name with `pulsartopic.ParseFullName`.
3. Resolves the profile and admin token.
4. Queries stats for that exact topic only.
5. Returns true when the exact subscription name exists.

The implementation checks partitioned stats first and falls back to normal topic stats on 404.

Frontend calls this method only when all of these are true:

- Consume dialog is submitted.
- Start mode is "Publish time".
- A valid publish time is selected.

If existence check succeeds and returns false, Consume starts immediately. If it returns true, the warning modal opens. If the check errors, a conservative warning variant says PulsarDesk could not verify whether the subscription already exists and continuing may move an existing subscription cursor.

### Warning modal UX

The modal uses `frontend/src/shared/ui/alert-dialog.tsx`.

Trigger:

- `ConsumeDialog` submit with publish-time mode and an existing or unverified subscription name.

State:

- Submitted form values and selected timestamp are stored as a pending action.
- The main consume dialog stays open behind the warning.
- Cancel closes only the warning and keeps the user's inputs.
- Confirm performs the timestamp consume start.

Copy:

- Title: `Move existing subscription cursor?`
- Body:
  - `Subscription "{name}" already exists on this topic.`
  - `Starting from a publish time will seek that subscription and change where future consumers resume.`
  - `Continue only if you intend to move this subscription cursor.`
- Cancel: `Cancel`
- Confirm: `Seek and subscribe`

Unverified variant:

- Title: `Subscription existence could not be verified`
- Body:
  - `PulsarDesk could not confirm whether "{name}" already exists.`
  - `If it does, starting from a publish time will move that subscription cursor.`
- Confirm: `Continue and subscribe`

## Validation

- `make check`
- `make generate`
- `make frontend-lint`
- `make frontend-build`
- `make harness-check`
- `make verify`
- `make pulsar-bootstrap`
- `make pulsar-smoke`
- `make pulsar-go-smoke`
- `PULSARDESK_PULSAR_INTEGRATION=1 go test ./internal/stream -run TestLocalPulsarTimestampStartSmoke -count=1 -v`

The timestamp-specific Pulsar smoke test produces messages before and after a cutoff time, then verifies both observer and consumer timestamp starts receive only the post-cutoff message. The consumer path first creates an existing subscription so the test covers seeking an existing subscription cursor.

Wails dev endpoint validation was run with `make dev` and `curl -fsS http://localhost:34115/`. Click-level in-app browser validation was not run because this session did not expose the Browser plugin's required Node/browser control tool.

## Decisions

- The warning is required only for Consume publish-time mode because that path uses `consumer.SeekByTime` and can move an existing subscription cursor.
- Observe publish-time mode does not need the warning because it uses a reader and does not commit offsets or own a durable subscription.
- Timestamp mode uses publish time, matching Pulsar `SeekByTime` and the existing search implementation.
- A focused backend existence check is preferable to frontend topic parsing plus namespace-wide subscription listing.
- Timestamp-specific RPC methods are simpler and safer than changing the existing positional `StartObserver` and `StartConsumer` signatures.
- An explicit warning confirmation button is enough for this iteration; typed confirmation and richer metadata can be added later if user testing shows accidental seeks remain likely.

## Follow-up Options

- Include backlog or active consumer count in the warning modal.
- Make the warning stronger when active consumers are present on the same subscription.
