# GitHub Actions Build Workflow

## 1. Scope / Trigger

This contract applies when changing `.github/workflows/build.yml`, especially
the manual build inputs, Windows packaging, uploaded artifacts, or tag release
assets.

## 2. Signatures

The `Build` workflow has two entry points:

- `push.tags: v*` builds every target and creates a draft GitHub Release.
- `workflow_dispatch` accepts:
  - `target`: `windows-amd64`, `darwin-amd64`, `darwin-arm64`, `linux-amd64`,
    or `all`.
  - `windows_package`: `exe`, `installer`, or `both`; default `both`.

The local Windows builder entry point is:

```bash
./scripts/package-win-amd64.sh
```

It requires Docker and `rsync`, builds `pulsardesk-win-builder:latest` when
absent, and calls the container-only `make build-win` target.

## 3. Contracts

- `WINDOWS_PACKAGE` must resolve from
  `${{ inputs.windows_package || 'both' }}` so tag pushes retain both Windows
  outputs even though `workflow_dispatch` inputs are absent.
- `exe` runs Wails without `-nsis` and uploads
  `pulsardesk-windows-amd64` from `build/bin/pulsardesk.exe`.
- `installer` runs Wails with `-nsis` and uploads only
  `pulsardesk-windows-amd64-installer` from
  `build/bin/pulsardesk-amd64-installer.exe`.
- `both` runs Wails with `-nsis` and uploads both artifacts.
- Non-Windows matrix jobs ignore `windows_package`.
- Release file globs use the same artifact names as the upload steps.
- Every third-party `uses:` reference is pinned to a full commit SHA with the
  reviewed release version retained as an inline comment.
- The Go version configured by `actions/setup-go` matches the repository's
  `go.mod` baseline, and the installed Wails CLI version matches the Wails
  module dependency. Release builds must not use `wails@latest`.
- `scripts/wails-build.sh` is the single entry point for Wails production
  builds. It normalizes a `vX.Y.Z` tag to `X.Y.Z`, temporarily injects that
  value into `wails.json` package metadata, and passes the same value to
  `main.Version` through `-ldflags`.
- `wails.json` must not contain a fixed `productVersion`. Manual Actions builds
  use `0.0.<run number>`; local non-tag builds use `0.0.<commit count>`.
- GitHub Actions is the release build path. Local Windows packages use the
  Docker builder image and the same `scripts/wails-build.sh` entry point; its
  Go and Wails versions must match `go.mod` and the Wails dependency.

## 4. Validation & Error Matrix

| Condition | Expected behavior |
|-----------|-------------------|
| `windows_package=exe` | Plain executable build and upload only |
| `windows_package=installer` | NSIS build and installer upload only |
| `windows_package=both` | NSIS build and both uploads |
| Input absent on `v*` push | Resolve to `both` |
| Non-Windows target | Ignore the Windows selection |
| Invalid manual value | Rejected by the GitHub Actions `choice` input |
| Tag is not `vX.Y.Z` | Fail before Wails builds invalid package metadata |
| Local Docker or `rsync` missing | `package-win-amd64.sh` exits before building |
| Local builder image absent | Build it from `build/Dockerfile.win-builder` |

## 5. Good / Base / Bad Cases

- Good: a manual `windows-amd64` + `installer` run exposes only the installer
  artifact.
- Base: a `v*` tag push builds all targets and exposes both Windows artifacts.
- Bad: testing `inputs.windows_package` directly without an explicit fallback
  makes tag-triggered behavior depend on an empty input value.
- Good: the local builder emits only `build/bin/pulsardesk.exe` with a PE
  x86-64 header.

## 6. Tests Required

- `actionlint .github/workflows/build.yml` must pass.
- A YAML parser must accept the workflow.
- Assertions must cover the input choices and default, the two mutually
  exclusive Windows build commands, and both upload conditions.
- Assertions must reject mutable action tags and floating Wails CLI versions.
- Assertions must verify that every platform uses `scripts/wails-build.sh`,
  the source `wails.json` has no fixed version, and tag/package/application
  versions resolve to the same numeric value.
- For local Windows-builder changes, run `sh -n scripts/package-win-amd64.sh`,
  `make -n build-win`, and a Docker build; verify the generated executable with
  `file build/bin/pulsardesk.exe`.
- `make verify` must pass before commit.
- When GitHub Actions execution is available, verify all three manual Windows
  selections and one tag build through uploaded artifact names.

## 7. Wrong vs Correct

### Wrong

```yaml
if: runner.os == 'Windows' && inputs.windows_package != 'exe'
```

This relies on the implicit empty value supplied by a tag-triggered run.

### Correct

```yaml
env:
  WINDOWS_PACKAGE: ${{ inputs.windows_package || 'both' }}

steps:
  - if: runner.os == 'Windows' && env.WINDOWS_PACKAGE != 'exe'
```

The fallback makes the tag-build contract explicit and reusable across build
and upload steps.

### Wrong

```bash
wails build -platform windows/amd64
```

Running the Windows target directly on a development Mac or Linux host assumes
the required MinGW tools are installed.

### Correct

```bash
./scripts/package-win-amd64.sh
```

The script supplies those dependencies in the version-aligned Docker builder.

## 8. Pull request verification workflow

- `.github/workflows/verify.yml` runs on `pull_request` with
  `contents: read` permissions only.
- It uses the same pinned checkout, Go 1.25, and Node 20 actions as the release
  workflow.
- It installs `frontend/package-lock.json` dependencies with `npm ci` and runs
  `make verify`.
