# Publish first TopicConsole release

## Goal

Replace the zero-download PulsarDesk draft releases with a verified TopicConsole
`v0.3.0` release built from the current remote `main`, so every downloadable
artifact and packaged application uses the canonical TopicConsole identity.

## Background

- `v0.1.0`, `v0.1.1`, and `v0.2.0` each have one mutable Draft Release with five
  `pulsardesk-*` assets and zero downloads.
- Those tags predate the product rename. Their `wails.json` files name the product
  `PulsarDesk`, and their workflows package `PulsarDesk.app`, `pulsardesk`, and
  the old Windows executable and installer. Renaming only the outer assets would
  misrepresent their contents.
- Current `origin/main` is `9e9b738a89d0037076b163be348b3dab78b0d5ee`.
  Its Wails metadata and tag workflow use TopicConsole names on every platform.
- `v0.3.0` does not exist locally or remotely. GitHub Actions is enabled and the
  tag workflow creates a draft release after building all four platform targets.
- The GitHub repository is private. Release publication does not change repository
  visibility and does not make anonymous downloads available.

## Requirements

1. Create annotated tag `v0.3.0` at exactly
   `9e9b738a89d0037076b163be348b3dab78b0d5ee`; do not include local uncommitted
   files or move any historical tag.
2. Run the existing tag workflow unchanged and require all build and release jobs
   to succeed before any old Draft Release is deleted.
3. Download and inspect all five new assets:
   - `topicconsole-darwin-amd64.zip`
   - `topicconsole-darwin-arm64.zip`
   - `topicconsole.exe`
   - `topicconsole-amd64-installer.exe`
   - `topicconsole-linux-amd64.tar.gz`
4. Verify the archives contain `TopicConsole.app` and `topicconsole`, platform
   architectures match their filenames, the macOS bundle metadata uses
   TopicConsole, and no inspected active package identity uses PulsarDesk.
5. Delete only Draft Release IDs `365517597`, `365517083`, and `365517703` after
   the new draft passes verification. Preserve tags `v0.1.0`, `v0.1.1`, and
   `v0.2.0` and their Git history.
6. Publish the verified `v0.3.0` draft as the latest non-prerelease Release.
7. Verify the remote tag target, workflow conclusion, release state, asset names,
   asset sizes, and downloadable responses after publication.

## Acceptance Criteria

- [x] Remote tag `v0.3.0` points to commit `9e9b738a89d0037076b163be348b3dab78b0d5ee`.
- [x] The tag-triggered Build workflow completes successfully for macOS amd64,
      macOS arm64, Windows amd64, Linux amd64, and the release job.
- [x] The published `v0.3.0` Release is latest, non-draft, and non-prerelease.
- [x] The release exposes exactly the five required TopicConsole assets with
      non-zero sizes and no `pulsardesk` name.
- [x] Downloaded archive roots, executable names, bundle metadata, and inspected
      package identity use TopicConsole and match the declared architecture.
- [x] The three old Draft Releases no longer exist, while their three historical
      tags still point to their original commits.
- [x] The unrelated local `frontend/wailsjs/go/models.ts` change remains unstaged
      and unmodified.

## Out of Scope

- Retagging or rebuilding `v0.1.0`, `v0.1.1`, or `v0.2.0` under the new brand.
- Rewriting Git history or deleting historical tags.
- Changing application code, the release workflow, release notes content, or
  version semantics beyond creating `v0.3.0`.
- Changing the GitHub repository from private to public.
- Publishing checksums, signatures, notarization, or additional platforms.

## Risks And Rollback

- If pre-tag checks fail, stop before creating the tag.
- If the workflow or downloaded artifacts fail, keep the new release as a draft,
  retain all old drafts, and report the failure.
- Before deleting old drafts, record their release and asset metadata. Their tags,
  source, and successful workflow runs remain available to reproduce the assets.
- If final publication fails after old-draft deletion, keep the verified `v0.3.0`
  draft and retry publication without changing tags or binaries.
