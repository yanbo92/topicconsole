# Split Windows GitHub Actions package outputs

## Goal

Allow a manually triggered GitHub Actions build to independently request the
portable Windows executable, the NSIS installer, or both, without changing the
existing target selection for macOS and Linux.

## Background

- `.github/workflows/build.yml` currently exposes one `target` input with
  `windows-amd64`, `darwin-amd64`, `darwin-arm64`, `linux-amd64`, and `all`.
- A Windows build currently always runs Wails with `-nsis` and uploads two
  artifacts: `pulsardesk.exe` and `pulsardesk-amd64-installer.exe`.
- Tag-triggered `v*` builds have no manual inputs and currently build all
  targets for a draft GitHub Release.

## Requirements

- Add a Windows package-selection input with exactly three choices:
  `exe`, `installer`, and `both`.
- Default the selection to `both` so existing manual and tag-triggered behavior
  remains compatible.
- Apply the selection whenever the chosen target includes Windows, including
  both `windows-amd64` and `all`.
- For `exe`, do not request NSIS packaging and upload only the portable
  executable artifact.
- For `installer`, run NSIS packaging and upload only the installer artifact.
  The portable executable may exist as an intermediate build output but must
  not be exposed as a separate GitHub Actions artifact or Release asset.
- For `both`, run NSIS packaging and upload both existing Windows artifacts.
- Ignore the Windows package selection when the selected target does not
  include Windows.
- Preserve the existing four platform/architecture targets, artifact names,
  tag trigger, and draft Release behavior.

## Acceptance Criteria

- [x] A manual `windows-amd64` run with `exe` uploads
  `pulsardesk-windows-amd64` only.
- [x] A manual `windows-amd64` run with `installer` uploads
  `pulsardesk-windows-amd64-installer` only.
- [x] A manual `windows-amd64` run with `both` uploads both Windows artifacts.
- [x] An `all` run applies the same Windows selection while still producing
  both macOS artifacts and the Linux artifact.
- [x] A `v*` tag push defaults to both Windows artifacts and retains all five
  existing draft Release assets.
- [x] The workflow remains valid YAML and its target-selection matrix remains
  unchanged.

## Out of Scope

- Adding new operating systems or CPU architectures.
- Adding arbitrary combinations of platform targets.
- Changing signing, notarization, release drafting, or artifact retention.
- Changing local Windows packaging was outside that historical task; Windows
  artifacts are now produced only by GitHub Actions.

## Notes

- This is a lightweight, single-workflow change, so PRD-only planning is
  sufficient.
- The acceptance criteria were verified statically with `actionlint`, YAML
  parsing, and assertions over the input, build, and upload conditions. A
  remote GitHub Actions run requires the committed workflow and was not part of
  this local verification.
