# SELF_TEST.md

This repo supports a browser-based smoke test path for Codex through Wails dev mode. Use it when you want the agent to run the real local app and validate the UI through the built-in browser.

## Recommended Flow

1. Start the real app in dev mode: `make dev`
2. Wait for Wails to print: `To develop in the browser and call your bound Go methods from Javascript, navigate to: http://localhost:34115`
3. Open `http://localhost:34115/` in the Codex in-app browser.
4. Verify the empty-state shell loads instead of crashing.
5. Click `Get Started` to enter Settings.
6. Verify the Settings page renders and the version label matches the current app build, such as `dev`.
7. Optionally create a throwaway profile to confirm basic interactive state changes work through the real Wails dev bridge.

## Important Port Distinction

- Use the Wails browser endpoint on `http://localhost:34115/` for Codex self-tests.
- Do not point Codex at the raw Vite watcher URL, usually `http://localhost:5173/` or `http://localhost:5174/`.
- The raw Vite watcher is only the frontend asset server. The Wails browser endpoint is the one that exposes bound Go methods and runtime wiring.

## Scope And Limits

- This path is the closest Codex can get to an end-to-end local self-test using the in-app browser.
- It exercises the real Wails dev bridge, so profile CRUD and other bound Go methods can work.
- It still does not replace native window behavior checks that depend on the actual desktop shell.
- Real Pulsar integration checks should use the Docker-backed local harness unless a specific external cluster is required.

## Expected Use In Codex

- For harness-oriented self-checks after frontend, Wails API, or docs changes, prefer `make dev` plus the in-app browser on `http://localhost:34115/`.
- For backend-only or non-visual changes, `make verify` is usually enough.
- For Wails API changes, run `make generate` first, then re-run the browser smoke path.
- For Pulsar-backed UI work, run `make pulsar-seed` before testing the app against local Pulsar. Run `make pulsar-smoke` when the produce/consume path also needs verification.
- For Go Pulsar client integration work, run `make pulsar-go-smoke`.
- For the bundled Docker discovery connector, run `make pulsar-token-seed`,
  enter container `pulsar`, and use
  `make pulsar-token-go-smoke` to verify port/token discovery and authenticated
  access together.
