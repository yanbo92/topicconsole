# Design

Retain the current shared internal/messagefilter matcher, Observer Filter option, and StartObserverWithFilter RPC. Inspect and repair only demonstrated lifecycle and matching gaps.

Frontend filtering stays immediate for display and consumer compatibility. Backend filter state and restart ownership must survive visible-pane remounts and cover open Observer sessions. Serialize or invalidate overlapping restart work; verify the source session still exists and is running before replacing it, and stop orphaned results. A filter on a manually restarted Observer must be passed at start rather than briefly starting unfiltered. Errors must be surfaced and rejected filters must not silently broaden a running reader.

Avoid new dependencies. Use the repository Node test runner and TypeScript compiler for focused frontend tests, plus Go matcher/manager tests and an opt-in local Pulsar test. Do not expose tokens or private endpoints. No user-config migration, consumer changes, or new broker filtering is planned.


## Observer listener readiness

`StartObserverWithFilter(...)` creates the reader with `ObserverOpts.StartPaused`.
The Go poll loop waits for either its cancellation context or activation before
calling `Next`. `App.ActivateObserver(sessionID string) error` delegates to the
manager's idempotent activation method. The workspace bridge installs every
`stream:<id>` listener before invoking activation for running, non-restarting
Observer sessions. Legacy `StartObserver`/timestamp starts remain immediately
active; repeated activation is harmless. A stopped or closed pending start is
stopped without activation, and a cancellation while paused closes reader/client.

The applied filter signature, restart flag and visible error live on each session
in the store. Beginning a restart invalidates its old backend signature before
awaiting RPC, so changing the filter back to its previous value still recreates a
reader after the old one has been stopped. Restarting sessions reject old buffered
event batches. Stop/close intent is recorded synchronously before awaiting Stop.
