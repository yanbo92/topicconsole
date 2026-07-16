# Batch Open Stream Sessions

Completed. Users can select topics from the current namespace or add topics from any saved config in a batch dialog, then open one observer or consumer tab per selected source.

## Goal

Let users select multiple Pulsar topics, potentially from different saved configs, and open them as separate reader or consumer tabs in one action.

Success means:

- The core invariant stays unchanged: one stream session equals one `profileId + topic + mode` and renders as one tab.
- Users can launch multiple observer sessions from one dialog.
- Users can launch multiple consumer sessions from one dialog.
- Topics may come from different saved configs without requiring the user to switch the active config during selection.
- Partial failure is visible: successfully opened tabs remain open and failed sources are reported clearly.
- Existing publish-time seek warnings remain accurate for each consumer source.

## Scope

- Frontend selection and launch orchestration:
  - `frontend/src/widgets/broker-dashboard/ui/TopicsTab.tsx`
  - `frontend/src/features/batch-open-streams/ui/BatchOpenStreamsDialog.tsx`
  - `frontend/src/shared/lib/i18n.tsx`
- Existing Wails RPCs should be reused first:
  - `StartObserver`
  - `StartObserverAtTimestamp`
  - `StartConsumer`
  - `StartConsumerAtTimestamp`
  - `SubscriptionExists`
  - `ListProfiles`
  - `ListTenants`
  - `ListNamespaces`
  - `ListTopics`
- Backend changes should be avoided unless frontend orchestration exposes a real gap.

## Non-Goals

- Do not build a multi-topic Pulsar consumer session.
- Do not build a multi-topic reader abstraction in `internal/stream`.
- Do not merge messages from different topics or configs into a single tab.
- Do not change commit semantics: each consumer tab keeps its own pending ack list.
- Do not change `SwitchProfile` behavior as part of the first implementation.

## Design

### Keep one source per tab

The feature is "batch open sessions", not "multi-topic session".

Each selected source becomes one existing stream session:

```ts
interface StreamSource {
  profileId: string
  profileName: string
  topic: string
}
```

Starting three topics from two configs creates three independent tabs. Each tab still has exactly one `StreamSession.topic`, one `StreamSession.profileId`, and one backend stream session ID.

This preserves the current message table, sorting, filtering, export, ack, and stop behavior.

### Cross-config selection must not switch the active config

Current `SwitchProfile` stops all active stream and search sessions. That behavior is intentional today and should not be changed inside this feature.

Therefore, cross-config batch selection must use APIs that take an explicit `profileId`:

- `ListTenants(profileId)`
- `ListNamespaces(profileId, tenant)`
- `ListTopics(profileId, tenant, namespace)`

The picker can inspect saved configs and their topics without calling `SwitchProfile`. The active config remains the navigation context for the main dashboard, while the batch launcher owns its own temporary source basket.

### Source basket

Introduce a frontend-only selection basket keyed by `profileId + topic`.

The basket should store:

- profile ID and profile name
- full topic name
- display namespace or group context when available

The basket can be populated in two ways:

1. From the current `TopicsTab` by selecting multiple visible topics in the active config.
2. From a batch launcher picker that can browse saved configs without switching the active config.

The first implementation can start with current-profile multi-select if that ships faster, but the source data shape must include `profileId` from day one so cross-config support does not require another model rewrite.

### UI flow

Current-profile fast path:

1. User selects multiple topic rows.
2. Toolbar appears: `Observe selected`, `Consume selected`, `Clear selection`.
3. User chooses Observe or Consume.
4. A batch dialog shows selected sources and shared start options.
5. Starting creates one tab per source.

Cross-config path:

1. User opens `Batch open streams` from a dashboard or global action.
2. Dialog lists saved configs.
3. User chooses a config, browses tenant/namespace/topic using explicit profile-scoped APIs, and adds topics to the basket.
4. User may switch picker config without changing the app's active config.
5. User starts Observe or Consume from the basket.
6. Starting creates one tab per source.

Keep the cross-config picker modest. It does not need grouping, regex filtering, or every topic-management action in the first version; it only needs enough discovery to build a source list.

### Observe batch behavior

Observe options apply to all sources:

- latest
- earliest
- publish time

For each source:

- call `StartObserver(source.profileId, source.topic, startPosition)`, or
- call `StartObserverAtTimestamp(source.profileId, source.topic, timestampMs)`
- add the returned session to `useSessionStore`

If one source fails, continue starting the remaining sources. After the loop, show a summary toast or inline result:

- `Opened 7 observers`
- `2 failed`
- failed rows with `profileName / topic / error`

### Consume batch behavior

Consume options apply to all sources:

- subscription naming mode
- latest / earliest / publish time

Subscription naming modes:

1. Shared name: one subscription name used for every source.
2. Template name: a pattern such as `{topic}-debug` or `{profile}-{topic}-debug`.

For first implementation, shared name is enough. Template naming can be added if shared names prove too blunt.

For each source:

- `latest` / `earliest`: call `StartConsumer(source.profileId, source.topic, subscriptionName, startPosition)`
- publish time: call `SubscriptionExists(source.profileId, source.topic, subscriptionName)` first, then call `StartConsumerAtTimestamp(...)` after warning confirmation when needed

As with Observe, partial failure should not roll back successful tabs.

### Publish-time warning for batch consumers

Batch warning extends the single-topic warning without changing its meaning.

For publish-time Consume, classify each source before starting:

- `safe`: `SubscriptionExists` returned false
- `existing`: `SubscriptionExists` returned true
- `unverified`: existence check errored

If all sources are `safe`, start immediately.

If any source is `existing` or `unverified`, show one warning modal with grouped rows:

- Existing subscriptions that will be seeked
- Sources whose subscription existence could not be verified

Confirming the modal starts all sources. Cancel keeps the dialog and basket unchanged.

The warning copy must stay explicit that each existing subscription cursor may move independently.

### Result handling

Batch start should be visibly incremental but not noisy.

Recommended behavior:

- Disable dialog controls while launching.
- Create tabs as each source succeeds.
- Keep the last successfully opened tab active, matching current `addSession` behavior.
- On completion, close the dialog only if all sources succeeded.
- If any source failed, keep the result panel open with failed rows and a `Close` button.

Do not silently ignore duplicates. If the same `profileId + topic + mode + subscriptionName/startPosition` is already open, either:

- allow another tab and make that explicit, or
- skip duplicates with a result row.

Prefer allowing duplicates for now because existing single-topic actions already allow repeated sessions.

## Steps

1. Define source and result types in frontend. Completed.
   - Add `StreamSource` and `BatchStartResult` types near the batch launcher.
   - Keep `StreamSession` unchanged.
   - Verify: `make frontend-lint frontend-build`.

2. Add current-profile multi-select in `TopicsTab`. Completed.
   - Support checkbox or modifier selection without breaking row click/focus.
   - Show selected count and batch action toolbar.
   - Verify: browser smoke of selecting multiple topics; `make frontend-lint frontend-build`.

3. Add batch observe dialog. Completed.
   - Reuse existing start mode UI where practical.
   - Launch one observer session per selected source.
   - Report partial failures.
   - Verify: frontend build plus local Pulsar smoke with at least two topics.

4. Add batch consume dialog. Completed.
   - Reuse existing consume start mode and timestamp validation.
   - Add shared subscription name.
   - Launch one consumer session per selected source.
   - Verify: frontend build plus local Pulsar smoke with at least two topics.

5. Add batch publish-time warning. Completed.
   - Classify sources with `SubscriptionExists`.
   - Show one grouped warning modal for existing/unverified subscriptions.
   - Confirm starts all sources; cancel preserves selection.
   - Verify: unit-level component checks if available, otherwise browser smoke plus `make verify`.

6. Add cross-config picker. Completed.
   - Use `ListProfiles`, `ListTenants`, `ListNamespaces`, and `ListTopics` with explicit profile IDs.
   - Do not call `SwitchProfile` while browsing the picker.
   - Add selected sources from any saved config into the same basket.
   - Verify: with two saved configs or fixtures, add sources from both and start sessions.

7. Add end-to-end coverage. Completed.
   - Extend local Pulsar integration tests only if backend behavior changes.
   - Prefer browser smoke against `http://localhost:34115/` for UI selection and launch.
   - Verify: `make verify`; if local Pulsar is available, `make pulsar-go-smoke`.

8. Update docs and complete the plan. Completed.
   - Update `docs/FRONTEND.md` or product docs if the workflow becomes user-visible enough to document.
   - Move this plan to `docs/exec-plans/completed/`.
   - Verify: `make harness-check`.

## Validation

- `make frontend-lint`
- `make frontend-build`
- `make harness-check`
- Docker Pulsar cross-config E2E:
  - Used the local standalone broker from `docker-compose.pulsar.yml`.
  - Created two isolated test resources:
    - `persistent://codex_a/default/e2e_a`
    - `persistent://codex_b/default/e2e_b`
  - Started Wails dev with an isolated temporary home at `/tmp/pulsardesk-e2e-home.Sa9msF` so user profiles were not modified.
  - Wrote two saved profiles in that temporary home:
    - `Codex Local A` (`profileId: codex-local-a`)
    - `Codex Local B` (`profileId: codex-local-b`)
  - Drove headless Chromium against `http://localhost:34115/`.
  - Opened `Batch open`, added `e2e_a` from `Codex Local A` and `e2e_b` from `Codex Local B` through the cross-config picker, and launched observer sessions.
  - Produced messages to both topics after launch and verified both observer tabs received their own messages:
    - `OBSERVE_E2E_OK`
  - Repeated the same flow in consumer mode with a generated shared subscription name, produced messages after launch, and verified both consumer tabs received their own messages:
    - `CONSUME_E2E_OK`
- E2E finding fixed during validation:
  - The first cross-config run exposed that `StreamPane` only subscribed to the active session's `stream:<sessionId>` event. Batch-opened inactive tabs could miss live messages.
  - `StreamPane` now subscribes to every open stream session and RAF-batches message merges per session.

## Decisions

- Keep one source per tab. This preserves the current session, ack, filtering, sorting, and export semantics.
- Treat this as frontend orchestration over existing Wails RPCs, not a new backend stream abstraction.
- Cross-config selection must not depend on `SwitchProfile`, because switching profiles currently stops active sessions.
- Preserve partial success. A batch action should not roll back sessions that already opened successfully.
- Start with shared subscription naming for batch consume; template naming is useful but not required for the first implementation.

## Follow-up Options

- Add template subscription naming, such as `{topic}-debug`.
- Add a global command-palette entry for batch open.
- Add richer warning metadata, such as active consumer count or backlog, when available.
- Add a dedicated automated frontend interaction test harness instead of one-off browser smoke scripts.
