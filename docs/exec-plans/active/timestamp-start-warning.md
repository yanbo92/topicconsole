# Timestamp Start and Existing Subscription Warning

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
  - `internal/pulsarmeta/` and/or `internal/pulsaradmin/` for exact subscription existence checks
- Frontend topic dialogs:
  - `frontend/src/features/topic-observe/ui/ObserveDialog.tsx`
  - `frontend/src/features/topic-consume/ui/ConsumeDialog.tsx`
  - `frontend/src/shared/lib/i18n.tsx`
- Generated Wails bindings:
  - `frontend/wailsjs/`
- User-facing docs touched by the implementation if copy or workflow changes materially:
  - `docs/FRONTEND.md`
  - this plan, then move it to `docs/exec-plans/completed/` when done

## Design

### Start mode model

Keep the existing `latest` and `earliest` behavior intact. Add a third UI mode named "Publish time" backed by a `datetime-local` input.

Use "publish time" in labels and warning copy, not just "timestamp", because Pulsar `SeekByTime` seeks by message publish time. Message rows may display event time when present, so the start selector must avoid implying that event-time seek is supported.

Implementation should keep the current RPCs for existing behavior:

- `StartObserver(profileID, topic, startPosition)`
- `StartConsumer(profileID, topic, subscriptionName, startPosition)`

Add timestamp-specific RPCs instead of widening the existing positional method signatures:

- implement the existing placeholder `StartObserverAtTimestamp(profileID, topic, timestampMs)`
- add `StartConsumerAtTimestamp(profileID, topic, subscriptionName, timestampMs)`

This keeps the call sites readable and avoids making `latest`/`earliest` callers pass placeholder timestamp values.

### Observe behavior

Observer is non-durable, so selected publish time does not change a broker subscription owned by the user.

Backend flow:

1. Create a reader with `StartMessageID: pulsar.EarliestMessageID()` and inclusive start.
2. If timestamp mode is used, call `reader.SeekByTime(time.UnixMilli(timestampMs))` before starting the poll loop.
3. If the seek fails, close the reader and client and return the error before creating a session.

No warning modal is needed for Observe.

### Consume behavior

For `latest` and `earliest`, preserve current behavior: pass `SubscriptionInitialPosition` to `Subscribe`. Pulsar only uses that initial position for new subscriptions.

For publish-time mode:

1. Subscribe with the provided subscription name.
2. Call `consumer.SeekByTime(time.UnixMilli(timestampMs))` before starting the receive loop.
3. Start the session only after seek succeeds.

Seeking an existing subscription is intentionally allowed, but must be gated by the warning modal because it moves the subscription cursor.

### Existing subscription detection

Do not make the frontend parse topic names or scan the whole namespace. Add a focused backend method such as:

```go
func (a *App) SubscriptionExists(profileID, topic, subscriptionName string) (bool, error)
```

The method should:

1. Trim and validate `subscriptionName`.
2. Parse the full topic name with `pulsartopic.ParseFullName`.
3. Resolve the profile and admin token.
4. Query subscriptions or stats for that exact topic only.
5. Return true when the exact subscription name exists.

For partitioned topics, prefer an implementation that checks partitioned topic stats when normal topic stats are not the authoritative source.

Frontend should call this method only when all of these are true:

- Consume dialog is submitted.
- Start mode is "Publish time".
- A valid publish time is selected.

If existence check succeeds and returns false, start immediately. If it returns true, open the warning modal. If the check errors, use a conservative warning modal variant that says PulsarDesk could not verify whether the subscription already exists and continuing may move an existing subscription cursor.

### Warning modal UX

Use the existing `frontend/src/shared/ui/alert-dialog.tsx` component.

Trigger:

- `ConsumeDialog` submit with publish-time mode and an existing subscription name.

State:

- Store the submitted form values and selected timestamp as a pending action.
- The main consume dialog stays open behind the warning.
- Cancel closes only the warning and keeps the user's inputs.
- Confirm performs the timestamp consume start.

Suggested copy:

- Title: `Move existing subscription cursor?`
- Body:
  - `Subscription "{name}" already exists on this topic.`
  - `Starting from a publish time will seek that subscription and change where future consumers resume.`
  - `Continue only if you intend to move this subscription cursor.`
- Cancel: `Cancel`
- Confirm: `Seek and subscribe`

For the unverified variant:

- Title: `Subscription existence could not be verified`
- Body:
  - `PulsarDesk could not confirm whether "{name}" already exists.`
  - `If it does, starting from a publish time will move that subscription cursor.`
- Confirm: `Continue and subscribe`

### Validation and edge cases

- Reject empty subscription names before existence checks.
- Reject missing or invalid publish time before existence checks.
- Treat `timestampMs <= 0` as invalid input.
- Use publish time in backend seek calls, even if row display continues to prefer event time.
- Do not warn for `latest` or `earliest` on existing subscriptions; those modes do not seek an existing cursor.
- Do not attempt to "preview" affected messages in this change.

## Steps

1. Add backend timestamp start support.
   - Implement `StartObserverAtTimestamp`.
   - Add `StartConsumerAtTimestamp`.
   - Thread optional start time through `internal/stream` and seek before poll loops start.
   - Verify: focused Go tests where practical, then `make check`.

2. Add exact subscription existence detection.
   - Add `SubscriptionExists(profileID, topic, subscriptionName)` on `App`.
   - Cover normal, missing, empty-name, and partitioned-topic paths where current test helpers allow.
   - Verify: `make check`.

3. Regenerate Wails bindings.
   - Run `make generate`.
   - Verify generated frontend API includes the new App method(s), without hand-editing `frontend/wailsjs/`.

4. Update Observe dialog.
   - Add "Publish time" as a start mode.
   - Validate the `datetime-local` value and call `StartObserverAtTimestamp`.
   - Verify: `make frontend-lint frontend-build`.

5. Update Consume dialog.
   - Add "Publish time" as a start mode.
   - On submit, validate time, call `SubscriptionExists`, and either start immediately or show the warning modal.
   - Confirming the warning calls `StartConsumerAtTimestamp`.
   - Verify: `make frontend-lint frontend-build`.

6. Add or update product/frontend docs if implementation copy changes the documented workflow.
   - Keep durable behavior notes in docs, not only in PR or chat.
   - Verify: `make harness-check`.

7. Run final validation.
   - For cross-cutting changes, prefer `make verify`.
   - If local Pulsar is available, add or run a smoke test proving `SeekByTime` behavior for both observer and consumer.

## Decisions

- The warning is required only for Consume publish-time mode because that path uses `consumer.SeekByTime` and can move an existing subscription cursor.
- Observe publish-time mode does not need the warning because it uses a reader and does not commit offsets or own a durable subscription.
- Timestamp mode uses publish time, matching Pulsar `SeekByTime` and the existing search implementation.
- A focused backend existence check is preferable to frontend topic parsing plus namespace-wide subscription listing.
- Timestamp-specific RPC methods are simpler and safer than changing the existing positional `StartObserver` and `StartConsumer` signatures.

## Open Questions

- Should the warning modal require a stronger confirmation phrase for production profiles, or is an explicit confirm button enough?
- Should `SubscriptionExists` return additional metadata, such as backlog or consumer count, to make the warning more informative?
- Should active consumers on the same subscription make the warning stronger, or should that remain future follow-up?
