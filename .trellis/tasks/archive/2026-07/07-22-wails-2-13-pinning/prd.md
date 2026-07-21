# Upgrade and pin Wails build toolchain

## Goal

Upgrade PulsarDesk from Wails v2.11.0 to v2.13.0 and make release builds use
reviewed, immutable tool and GitHub Action versions.

## Requirements

- Upgrade the Go module dependency and installed Wails CLI to v2.13.0.
- Raise the repository and GitHub Actions Go baseline from 1.24 to 1.25,
  matching the minimum declared by Wails v2.13.0.
- Replace every floating Wails `@latest` installation instruction with the
  reviewed v2.13.0 version in CI and both README files.
- Pin every third-party `uses:` entry in `.github/workflows/build.yml` to an
  immutable commit SHA, with a readable release-version comment.
- Keep the existing workflow triggers, target matrix, Windows package choices,
  artifact names, and draft-release behavior unchanged.
- Regenerate Wails-derived frontend files with the upgraded CLI and include
  only genuine generated changes.

## Acceptance Criteria

- [x] `go.mod` requires Go 1.25 and `github.com/wailsapp/wails/v2 v2.13.0`;
      `go.sum` is consistent after `go mod tidy`.
- [x] CI and both README files install Wails with `@v2.13.0`; no applicable
      `wails@latest` reference remains.
- [x] All third-party actions in `.github/workflows/build.yml` use reviewed
      commit SHAs rather than mutable tags.
- [x] Wails bindings/runtime generation completes with v2.13.0, and generated
      changes are reviewed for unexpected churn.
- [x] `actionlint .github/workflows/build.yml` passes and a YAML parser accepts
      the workflow.
- [x] Existing assertions for Windows `exe`, `installer`, `both`, and tag-build
      defaults still pass.
- [x] `make verify` passes with the upgraded dependency.
- [x] A local production build succeeds on macOS; remote Windows validation is
      attempted when GitHub Actions execution is available, with any external
      account-level blocker reported explicitly.

## Validation Notes

- Ran the final `make verify` with `GOTOOLCHAIN=go1.25.0`.
- Built and ad-hoc signed the macOS arm64 application with Wails v2.13.0.
- Ran actionlint v1.7.7, Ruby YAML parsing, `git diff --check`, module
  verification, immutable-action assertions, and Trellis task validation.
- Remote Windows execution requires the changed workflow to be committed and
  pushed, so it was not dispatched from the uncommitted checkout.

## Notes

- Keep `prd.md` focused on requirements, constraints, and acceptance criteria.
- Lightweight tasks can remain PRD-only.
- For complex tasks, add `design.md` for technical design and `implement.md` for execution planning before `task.py start`.
