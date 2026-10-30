# Complete Observer backend filtering

## Goal
Finish the existing authorized implementation so nonmatching Observer messages do not enter frontend events or retained buffers. Broker-to-reader traffic may remain unchanged.

## Requirements
- Apply partition, entry ID, publish time, key, contains, JSONPath and JMESPath filters in Go before emitting Observer messages.
- Combine the original start mode/time and filter publish-time lower bound, preserving latest semantics.
- Keep the existing 450 ms automatic application behavior; no new Apply UI in this takeover.
- Filter changes clear the old buffer and restart the Observer safely. Fast edits, switching tabs, stopping, closing, and failures must not leak sessions or resurrect stopped sessions. Background tabs must retain their filters.
- Consumer acknowledgement behavior and existing Search projection behavior remain intact.
- Preserve local credentials and unrelated edits. No production-cluster writes.

## Acceptance
- Meaningful regression tests exercise filter/time combinations and restart lifecycle failures.
- make generate and make verify pass; generated binding changes are traceable and git diff --check passes.
- Run isolated local Pulsar filtering integration if Docker/image availability permits; clearly record unavailable runtime evidence.
- Build and relaunch the verified native app. Report runtime evidence separately from build/test evidence.

## Authorization
The user approved the feature at 2026-10-30 16:27 Asia/Shanghai and explicitly requested this takeover.
