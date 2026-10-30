# Observer Backend Filtering

## 1. Scope / Trigger
Observer column filters apply in Go after reading/decoding and before stream events. Nonmatches never enter the frontend event queue or retained message store. This does not reduce broker traffic or eliminate bounded Reader prefetch. Consumer filtering remains local; acknowledgement semantics do not change.

## 2. Signatures
```go
StartObserverWithFilter(profileID, topic, startPosition string, timestampMs int64, filter messagefilter.Filter, decodeOptions schema.DecodeOptions, receiverQueueSize int) (string, error)
ActivateObserver(sessionID string) error
```
`messagefilter.Filter` carries `partition`, `entryIdMin`, `entryIdMax`, `timestampFrom`, `timestampTo`, `keyPattern`, `valuePattern`, and `valueMode` (`contains`, `jsonpath`, `jmespath`). Times are Unix milliseconds; entry bounds stay decimal strings to avoid additional JavaScript precision loss.

## 3. Contracts
- Apply metadata and value conditions conjunctively. Time and entry endpoints are inclusive.
- For historical/timestamp starts, intersect original start time and filter lower bound in both seek and matcher. Latest/default starts retain latest semantics.
- Compile and validate the filter before opening a Reader. Filtered RPC readers start paused; install EventsOn listeners before ActivateObserver, otherwise historical matches can be emitted before subscription. Stop/cancel must release a paused reader and close its resources. Legacy Observer RPCs retain immediate starts.
- Every Observer start path (normal, timestamp, batch, manual restart) sends current topic filters. Manual restarts clear earlier buffered records as well. A workspace-owned controller handles 450 ms debounced replacements for inactive tabs as well as visible panes. Keep its StreamEventBridge mounted across Settings navigation.
- Mark restart/stop/close intent before awaited RPCs. Serialize per source session; recheck existence/status/filter after Stop and Start. Stop obsolete replacement readers. Ignore old event batches while restarting/stopped or while the backend filter signature is invalid, and keep applied filter identity in session state across pane remounts.
- Search and Observer share the Go matcher. Preserve Search literal contains whitespace and projection behavior; frontend column serialization trims its own text inputs.
- JSONPath uses PaesslerAG/jsonpath, matching Search. It is not the full jsonpath-plus language used by the old frontend: JavaScript `===`, `&&`, and computed length expressions may fail compilation. Surface the error; never silently switch to an unfiltered reader.

## 4. Validation & Error Matrix
| Input / event | Required result |
| --- | --- |
| Invalid integer, reversed bounds, invalid mode/path | Reject with visible validation error; create no new reader. |
| Invalid nonempty frontend timestamp | Throw rather than omit the constraint. |
| Stop/close while replacement RPC is pending | Never replace or resurrect the stopped/removed session; stop orphan result. |
| Filter A to B to A while Stop/Start is pending | Restore a running reader with A; an applied signature cannot prove a stopped reader still exists. |
| Another tab changes IDs during replacement | Do not re-activate a stopped/restarting source ID or let its stale error cancel replacement. |
| Activation fails for a current running reader | Stop it and expose the error. |

## 5. Good / Base / Bad Cases
Good: a timestamp-start observer rejects earlier batched messages and a key/value miss before emission. Base: an empty filter retains the existing queue limit and start semantics. Bad: remount resets an applied filter, a background reader remains unfiltered, or a stale Start result survives closing its tab.

## 6. Tests Required
- Go matcher tests: bounds, AND conditions, invalid expressions, projection truthiness/raw fallback; Search literal whitespace regression.
- Reader-loop tests: no reads before activation, only matching messages emitted, cancel-before-activation closes resources.
- Frontend deferred-RPC tests: fast edits, same-topic background sessions, stop/close at each await, A-B-A rollback, manual restart, errors, remount, subscribe-before-activate.
- Opt-in local Pulsar integration: timestamp/filter intersection and paused delivery; report skipped runs separately.
- Regenerate Wails bindings with make generate; run make verify.

## 7. Wrong vs Correct
Wrong: start a historical reader, then subscribe after the RPC returns. Its earliest matches can already be lost.

Correct: StartObserverWithFilter creates a paused reader; register stream:<id> in the workspace bridge, then call ActivateObserver(id). Keep cancellation active while waiting.
