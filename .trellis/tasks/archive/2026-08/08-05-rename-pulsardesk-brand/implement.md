# TopicConsole rename implementation plan

## 1. Establish the baseline

- Record the current branch, worktree scope, remotes, and existing ignored build
  outputs without modifying unrelated files.
- Run focused config tests and `make verify` before editing so pre-existing
  failures are separated from rename regressions.
- Re-run the exact-name and target-identifier availability checks immediately
  before any remote cutover.

## 2. Rename code and runtime identifiers

- Change the Go module to `github.com/yanbo92/topicconsole` and mechanically
  update repository-owned Go imports.
- Update Wails metadata, window title, executable, bundle, version-build script,
  temporary prefixes, environment variables, updater URL, demo/test resources,
  comments, and product-owned serialized namespaces.
- Rename frontend package metadata, application constant, user-facing copy,
  browser event/storage prefixes, and tests.
- Keep Apache Pulsar library imports, protocol terms, feature names, and official
  attribution unchanged.

Verify:

```bash
go test ./internal/config ./internal/schema ./...
cd frontend && npm test && npm run build
```

## 3. Apply the clean storage break

- Change the application-data directory to `topicconsole` and connection config
  filename to `.topicconsole.json` without compatibility logic.
- Update backend, settings backup/restore, discovery, security copy, UI copy,
  architecture documentation, fixtures, and path tests.
- Add focused tests proving new local/executable/home precedence, new app-data
  directory creation, and non-use/non-modification of old storage.

Verify:

```bash
go test ./internal/config ./internal/profile ./internal/discovery ./internal/settingsbackup -count=1
```

## 4. Replace the visual identity

- Draw the canonical layered-Topic plus console-cursor mark in
  `build/appicon.svg` with no old-logo geometry.
- Render `build/appicon.png`, regenerate the Windows icon resource and any
  platform icon artifacts required by Wails, and inspect their formats/sizes.
- Replace website favicon, light/dark wordmarks, localized social-card SVG
  sources and PNG outputs; rename old-brand asset filenames and references.
- Verify the icon at native, 64px, 32px, and 16px sizes and inspect both website
  themes.

## 5. Rename website and documentation surfaces

- Update Hugo base URL, project metadata, localized titles/descriptions,
  navigation, manifests, i18n attribution, content, shortcode namespace, image
  names, README files, repository guidance, contribution/security documents,
  NOTICE, and live links.
- Update `scripts/check-website.py` expectations so it validates TopicConsole
  canonical URLs and assets rather than accepting redirects.

Verify:

```bash
make website-check WEBSITE_BASE_URL=https://topicconsole.vercel.app/
```

## 6. Rename build, CI, and release outputs

- Update Make targets and build scripts to expect `TopicConsole.app`,
  `topicconsole`, and `TOPICCONSOLE_VERSION`.
- Update the GitHub Actions matrix, packaging commands, uploads, installer paths,
  and release globs while preserving existing triggers and `windows_package`
  semantics.
- Update current CI specs if their executable contract still names old artifacts.

Verify:

```bash
actionlint .github/workflows/build.yml .github/workflows/verify.yml
git diff --check
make build
find build/bin -maxdepth 4 -type f -print
```

On macOS, inspect `build/bin/TopicConsole.app`, its `Info.plist`, embedded icon,
and executable metadata. Use CI for authoritative Windows installer and Linux
archive verification when those runners are available.

## 7. Audit the complete rename

- Run a case-insensitive residual search across tracked active source, config,
  docs, tests, and assets, excluding Git history, archived Trellis evidence,
  generated dependency/build directories, and this rename task.
- Review every remaining match; preserve legitimate `Apache Pulsar` terms while
  removing product-brand remnants.
- Check renamed files with `rg --files`, inspect generated binary/image metadata,
  and verify no unrelated files entered the diff.

Verify:

```bash
make verify
make website-check WEBSITE_BASE_URL=https://topicconsole.vercel.app/
git diff --check
git status --short
```

## 8. Perform the coordinated remote cutover

- Confirm `yanbo92/topicconsole` and `topicconsole.vercel.app` are still
  available. Stop for a new naming decision if either canonical target cannot
  be reserved.
- Rename the GitHub repository, update/verify the local `origin`, and cut over
  the Vercel project/deployment identity.
- Push the verified changes according to the repository workflow, then check the
  live repository, Actions links, updater endpoint, website, localized assets,
  and release destination.
- Do not tag a release until all canonical live endpoints agree.

## Rollback Points

- Before Step 8: revert only this task's source changes; remote systems and old
  user data remain untouched.
- During Step 8: restore the previous GitHub name or Vercel alias before any
  release if the cutover is incomplete.
- Never delete old `.pulsardesk.json` files or old application-data directories.
