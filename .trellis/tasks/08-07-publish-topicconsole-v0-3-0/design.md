# TopicConsole v0.3.0 release design

## Design Summary

Treat the old assets as historical PulsarDesk binaries, not files that can be
truthfully renamed. Produce one new release from the first fully renamed source
line, verify it while still a draft, then retire only the superseded draft
release records.

## Boundaries

- Source boundary: tag the immutable remote commit `9e9b738`, not the dirty local
  working tree.
- Build boundary: use the existing `.github/workflows/build.yml` tag path without
  workflow edits or manual replacement binaries.
- Release boundary: mutate only the four release records involved in this task;
  preserve old tag refs and commits.
- Visibility boundary: the repository remains private.

## Release Flow

1. Fetch remote refs and prove local `origin/main` still equals the approved SHA.
2. Validate that exact commit from a detached temporary worktree.
3. Create and push annotated `v0.3.0` at the approved SHA.
4. Monitor the tag-triggered workflow until it reaches a terminal state.
5. Inspect the new draft through the API, download every asset to a temporary
   directory, and validate filenames, archive members, metadata, architecture,
   and stale-brand absence.
6. Save a JSON metadata snapshot for the three old drafts, then delete those
   release records by their exact IDs.
7. Publish `v0.3.0` and verify its final API and download state.

## Verification Contract

- Git refs: compare local tag, remote tag API object, and peeled annotated-tag
  target with the approved commit.
- Workflow: require overall success and inspect every job conclusion.
- macOS: list both ZIPs, require `TopicConsole.app`, inspect `Info.plist`, and
  verify Mach-O architecture.
- Linux: list the tarball, require `topicconsole`, and verify ELF amd64.
- Windows: require both canonical filenames and verify PE32+ amd64; inspect the
  installer contents when supported by local tooling.
- Release: require exactly five non-empty assets and reject case-insensitive
  `pulsardesk` matches in names and inspected package metadata.

## Failure And Rollback

- No old release is removed before a verified replacement exists.
- A failed tag build leaves the pushed tag in place for diagnosis and the
  generated release in draft state; do not publish or delete old drafts.
- Old release deletion is recoverable from preserved tags, source workflows,
  recorded metadata, and the existing successful workflow runs.
- Publication changes release visibility only. It does not alter tag or asset
  bytes and can be returned to draft if a post-publication check fails.
