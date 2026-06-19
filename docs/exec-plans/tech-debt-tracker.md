# Tech Debt Tracker

## Open Items

These items are tracked by [`active/quality-hardening.md`](active/quality-hardening.md).

1. Add focused Go tests around profile persistence, secret fallback behavior, and stream/search lifecycle teardown.
2. Add a browser-driven smoke test for the main shell and settings workflows.
3. Run `make harness-check` in CI so documentation structure drift is caught automatically.
4. Add a generated artifact under `docs/generated/` for a machine-readable repo inventory if the docs surface grows further.
5. Keep stream-session event subscriptions alive while a search tab is active. `frontend/src/widgets/stream-pane/ui/StreamPane.tsx` currently moves the multi-session `EventsOn("stream:<sessionId>")` wiring inside `StreamPaneInner`, which unmounts when `activeSearchId` renders `SearchResultsPane`. Follow-up: move stream event subscription to an always-mounted owner so inactive stream tabs continue collecting messages even during search views.
