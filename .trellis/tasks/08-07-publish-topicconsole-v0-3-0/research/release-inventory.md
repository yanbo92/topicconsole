# Live release inventory before v0.3.0

Captured on 2026-08-07 from `yanbo92/topicconsole`.

| Release ID | Tag | State | Assets | Downloads |
| --- | --- | --- | --- | --- |
| `365517597` | `v0.1.0` | draft | 5 `pulsardesk-*` assets | 0 |
| `365517083` | `v0.1.1` | draft | 5 `pulsardesk-*` assets | 0 |
| `365517703` | `v0.2.0` | draft | 5 `pulsardesk-*` assets | 0 |

Each release contains:

- `pulsardesk-darwin-amd64.zip`
- `pulsardesk-darwin-arm64.zip`
- `pulsardesk.exe`
- `pulsardesk-amd64-installer.exe`
- `pulsardesk-linux-amd64.tar.gz`

Tag source inspection confirms all three tags use `PulsarDesk` in `wails.json`
and package `PulsarDesk.app`, `pulsardesk`, and the old Windows names. The current
tag workflow on `main@9e9b738` uses TopicConsole names for all five outputs.

Existing successful tag workflow runs:

- `v0.1.0`: `31006192121`
- `v0.1.1`: `31006192100`
- `v0.2.0`: `31006192246`

GitHub Actions is enabled. The repository is private, and `v0.3.0` does not
exist locally or remotely at capture time.

## Execution checkpoint

- Pre-tag checks passed against detached worktree commit `9e9b738`.
- Annotated tag `v0.3.0` was pushed and peels to the approved commit.
- Tag workflow run `31122156449` was created on 2026-08-06 at 17:07 UTC.
- The run remained queued at `select-targets` because GitHub Status reported an
  Actions `major_outage`; GitHub warned that workflow starts were delayed and
  queued jobs could time out. GitHub then cancelled `select-targets` after about
  15 minutes, so the matrix and release jobs were skipped and the run concluded
  `failure` without executing repository code.
- No `v0.3.0` Release or assets had been created at this checkpoint.
- Old Draft Releases `365517597`, `365517083`, and `365517703` were not deleted
  or edited.
- A rerun was requested at 2026-08-06 17:33 UTC while the outage was still
  active. GitHub returned the run to `queued`, but after three minutes it still
  reported `run_attempt: 1` with an empty job list, so no new runner attempt had
  started.

## Final release verification

- GitHub Actions recovered and run `31122156449` attempt 3 completed successfully.
  The `darwin/amd64`, `darwin/arm64`, `windows/amd64`, `linux/amd64`, and
  `release` jobs all concluded `success` at commit `9e9b738`.
- Release `366452296` for `v0.3.0` was published at `2026-08-07T00:43:42Z` as
  latest, non-draft, and non-prerelease. The repository remained private.
- The published Release contains exactly the five required TopicConsole assets.
  Authenticated post-publication downloads matched GitHub's SHA-256 digests:
  - `topicconsole-amd64-installer.exe`: 12,954,844 bytes; `854a77e42793e40385b79d9fd860c33283fb8ea5d7ba3e690c8fef201fca1447`
  - `topicconsole-darwin-amd64.zip`: 11,104,086 bytes; `4ac2b7dcead8653c172ac2aa6cd6578968e36c2cf4d2f1535cf8efaf0d9f0755`
  - `topicconsole-darwin-arm64.zip`: 10,068,771 bytes; `d44f4029ce076576e09788947ca1d0bffea178e38cb1580d6ad9212ecdd560a7`
  - `topicconsole-linux-amd64.tar.gz`: 10,799,175 bytes; `9f4a496c17d953bc74acddadde31c7c0871a0d3ad8c5dd39fab2ed5b02393ba4`
  - `topicconsole.exe`: 31,698,432 bytes; `34691cc116303361c21d131a48363dbd19ec03ad6c8e0d811bfd46e3187a1290`
- Both macOS archives contain `TopicConsole.app/Contents/MacOS/topicconsole`.
  Their bundle identifier is `com.wails.topicconsole`, version is `0.3.0`, and
  the executables are x86-64 and arm64 respectively. The Linux archive contains
  an x86-64 `topicconsole` executable. The standalone Windows executable and the
  installer payload are x86-64; PE version resources and the NSIS payload use
  `TopicConsole`.
- No inspected active package contained the `PulsarDesk` identity.
- Draft Release IDs `365517597`, `365517083`, and `365517703` were revalidated as
  zero-download drafts immediately before deletion and now return HTTP 404.
- Historical tags remain unchanged: `v0.1.0` peels to `0ccca9b`, `v0.1.1` to
  `4e5e072`, and `v0.2.0` to `0fe943e`. Annotated tag `v0.3.0` peels to
  `9e9b738`.
- The unrelated `frontend/wailsjs/go/models.ts` edit remained unstaged and was
  not modified by this task.
