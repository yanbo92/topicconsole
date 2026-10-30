# Implementation

1. [x] Inspect inherited changes; repair workspace-owned restart, cancellation, stale-event and A-B-A lifecycle races with regressions.
2. [x] Verify shared matcher/Search compatibility; add loopback-only opt-in Pulsar integration coverage and fake Reader activation/filtering tests.
3. [x] Regenerate Wails bindings; pass Go tests/vet, frontend tests/lint/build, focused race checks and git diff --check; complete independent Trellis review. Full make verify remains blocked by pre-existing harness metadata failures, documented in verification.md.
4. [x] Build the final native app, verify its signature and relaunch its process. Complete isolated Wails browser/RPC smoke. Native-window visual acceptance and real Pulsar integration remain unverified; Docker Hub TLS timeouts prevented obtaining the broker image.
5. [x] Complete independent review of the 36 staged files for secrets and private configuration; prepare v0.4.0 using the existing tag-based build pipeline. Commit/archive/session recording and remote push are coordinated by the main session; the release tag creates a draft GitHub Release.

The user accepted the feature and authorized commit/push on 2026-10-30, then requested a version update and a sensitive-content review. Preserve user configuration and exclude runtime-generated connectors from the commit. Do not claim unavailable runtime evidence or a passing full harness gate.
