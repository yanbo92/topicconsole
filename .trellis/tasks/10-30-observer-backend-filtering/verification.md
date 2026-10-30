# Verification evidence

## Baseline
- Existing working tree at takeover: 11 tracked modified files, untracked internal/messagefilter and generated build/darwin/Info.plist.
- Existing native process PID 98975 started 2026-10-30 15:35 Asia/Shanghai; previous binary build completed 16:56.
- User configuration fingerprints recorded privately outside repository for unchanged-content checks; values and paths are never copied here.

## Runtime environment
- Docker daemon is available, no cached apachepulsar/pulsar image.
- Two bounded docker compose pulls of apachepulsar/pulsar:4.1.0 failed with Docker Hub TLS handshake timeout. No external cluster contacted or modified.
- A temporary empty connection config outside the repository is prepared for isolated Wails browser smoke tests.

## Browser bridge smoke
- Built a separate dev binary outside the repository, using the current SDK-required UniformTypeIdentifiers linker framework. Started from an isolated temporary directory with an empty config and bound Wails at localhost:34115.
- Named agent-browser session loaded the actual Wails page; empty-state shell and Settings rendered.
- Real RPC calls returned GetAppVersion = dev and ListProfiles = 0; ActivateObserver on a nonexistent test ID rejected with not-found as expected.
- StartObserverWithFilter and ActivateObserver bindings are available. No browser page errors recorded. The Wails server emitted an unknown runtime:ready message, so this is not evidence of entirely clean server logs.
- This is bridge/UI boot evidence, not Pulsar filtering or native-shell visual acceptance. The temporary browser session and dev processes were closed after verification.

## Focused checks
- Main independently ran go test -race ./internal/messagefilter ./internal/search ./internal/stream: pass.
- Independent reviewer reproduced A-B-A stale reader and stale activation races; these were repaired and covered by deferred-RPC tests plus a real Zustand create/subscribe regression.
- make check passed: go vet ./... and all Go tests.
- make frontend-test frontend-lint frontend-build passed; frontend tests: 33/33.
- Wails bindings regenerated; git diff --check passed after removing generated trailing whitespace.

## Full gate limitation
- make verify did not pass because harness-check fails on pre-existing metadata: archived 08-07-publish-topicconsole-v0-3-0 context manifests reference pre-archive research paths, and Trellis .version (0.6.15) differs from NOTICE metadata (0.6.12).
- These failures were confirmed in HEAD and left unchanged as unrelated work. The Go/frontend checks that follow harness-check were run separately and passed.

## Final native build and relaunch
- wails build -debug -devtools -clean passed; codesign --verify --deep --strict build/bin/TopicConsole.app passed.
- Final native executable built at 2026-10-30 17:28:26 Asia/Shanghai; the old process was stopped and the rebuilt executable launched at 17:30:36.
- The new process was observed running. Native window visibility was not independently observable through the available UI probes; do not treat process existence as visual acceptance.
- User configuration fingerprints remained unchanged. Temporary fingerprints, configs, logs, screenshots and binaries stay outside tracked source.

## Completion evidence
- Independent implementation and full-scope review completed with no remaining concrete task-induced defects reported.
- User accepted the feature and explicitly authorized commit/push on 2026-10-30.
- The user requested a version update before pushing. Existing release contract uses a vX.Y.Z tag to inject both application and package versions; this feature targets v0.4.0, with a draft GitHub Release created by the tag workflow.
- Initial scan of all 37 dirty/untracked candidate files found no VDI references, private IPv4/domain matches, credential-like literals, private-key/token fingerprints or personal absolute paths. A filename/content check of the current tracked tree found no VDI/SSH/proxy configuration references or tracked user secret-config files; this is not an exhaustive Git-history audit.
- Local user config files are ignored. The untracked runtime-generated connectors/docker-pulsar.hcl is byte-identical to the bundled default and excluded from staging.
- Independent final review of the 36 staged files passed. Local configuration files do contain private endpoints and credential fields, but they are ignored, untracked and unstaged. A private comparison of their sensitive values against tracked/candidate content found no matches; no values were logged or modified. No raw session dumps are staged. Existing binary/non-UTF8 assets and Git history were not included in the text audit.
- Real Pulsar end-to-end filtering remains unexecuted because no local broker image could be obtained. Fake Reader tests cover pre-emission matching, activation ordering and resource release.
