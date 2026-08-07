# TopicConsole v0.3.0 implementation plan

## 1. Establish exact release state

- Fetch `origin` and record local/remote `main` and all four tag states.
- Query the three old Draft Releases and save release/asset metadata.
- Confirm `v0.3.0` and a matching Release do not exist.

## 2. Validate the release commit

- Create a detached temporary worktree at `9e9b738` so the user's dirty generated
  file cannot affect verification.
- Run `make verify`, `make website-check
  WEBSITE_BASE_URL=https://topicconsole.vercel.app/`, `actionlint` for both
  workflows, YAML parsing, `go mod verify`, and `make build`.
- Inspect the local `TopicConsole.app` name and metadata.
- Remove only the temporary worktree created by this task.

## 3. Create the tag and monitor CI

- Create annotated tag `v0.3.0` with message `TopicConsole v0.3.0` at the approved
  commit and push only that tag.
- Locate the resulting tag-triggered Build run and wait for completion.
- Require every job conclusion to be `success`.

## 4. Verify the new draft assets

- Query the `v0.3.0` draft and require exactly the five expected asset names.
- Download all assets into a task-owned temporary directory.
- Record sizes and SHA-256 checksums; inspect archive roots, platform formats,
  architectures, macOS metadata, and stale-brand strings.
- Stop with all old drafts intact if any check fails.

## 5. Retire old drafts and publish

- Re-query IDs, tag names, draft state, and zero download counts immediately
  before deletion.
- Delete only Release IDs `365517597`, `365517083`, and `365517703`.
- Confirm historical tags retain their original object IDs.
- Publish `v0.3.0` as latest, non-prerelease.

## 6. Final verification

- Verify API state, exact asset set, non-zero sizes, and authenticated downloads.
- Confirm no old Draft Release remains and no historical tag moved.
- Confirm the local unrelated generated-file edit is unchanged.
- Run the Trellis quality/finish flow and record the release outcome.
