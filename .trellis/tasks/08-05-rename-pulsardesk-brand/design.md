# TopicConsole rename design

## Design Summary

Treat the rename as one identity migration with a single mapping, not a sequence
of unrelated text replacements. Product behavior and Apache Pulsar terminology
stay unchanged; only product-owned names, paths, assets, and public endpoints
move to TopicConsole.

## Boundaries

The migration crosses these ownership boundaries:

1. Desktop identity: Wails metadata, window title, executable, macOS bundle,
   Windows installer, version injection, and platform icons.
2. Runtime identity: Go module/imports, config/data paths, product-owned JSON
   namespaces, environment variables, temporary prefixes, local test resources,
   and frontend browser event/storage keys.
3. Distribution identity: GitHub repository, updater URL, CI artifact names,
   draft release globs, documentation download examples, and security links.
4. Website identity: Hugo base URL, project links, localized metadata/content,
   shortcode paths, manifest, favicon, wordmark, screenshots/social-card names,
   and website validation expectations.
5. Historical boundary: Git history and archived Trellis records remain
   unchanged. The active rename task may name the old brand as evidence.

## Storage Contract

`internal/config` remains the sole owner of local path resolution:

- `Dir()` resolves `<os.UserConfigDir()>/topicconsole` and creates it as today.
- `ConnectionsFilePath()` searches only for `.topicconsole.json` in the current
  working directory, executable directory, and home directory using the current
  precedence.
- No compatibility branch or migration helper is added.
- Tests create old paths beside the new paths and prove that old data is ignored
  and not modified.

This is intentionally a clean break. It avoids dual-write, precedence, partial
copy, and rollback ambiguity at the cost of empty state for existing users.

## Identity Replacement Rules

- Use `TopicConsole` only for human-facing product and bundle names.
- Use `topicconsole` for repository, executable, directory, package, temporary,
  container, demo-resource, and filename identifiers.
- Use `TOPICCONSOLE_` for build and integration environment variables.
- Use `github.com/yanbo92/topicconsole` as the Go module and import prefix so the
  public module identity matches the canonical repository.
- Rename `_pulsardesk` serialized output keys to `_topicconsole`; no compatibility
  alias is retained.
- Rename `pulsardesk:` frontend events/storage keys to `topicconsole:`; saved
  browser preferences do not migrate.
- Preserve `Apache Pulsar`, Pulsar protocol/package names, official URLs, and
  ordinary domain terminology. Residual review must distinguish these valid
  references from product-brand references.

## Visual Identity

The new mark consists of three compact horizontal Topic rows with one selected
row and a small `>_` console cursor. It should remain legible at favicon size and
work without text.

- Build icon: replace `build/appicon.svg`, render the canonical 1024px PNG, and
  regenerate platform icon resources used by Wails packaging.
- Website: derive favicon, light/dark horizontal wordmarks, and localized social
  cards from the same geometry and palette.
- Use restrained neutral surfaces with a high-contrast operational accent. Do
  not retain the old concentric rings, Pulsar waveform, or derivative geometry.
- Keep text as text in editable social-card SVG sources; raster outputs remain
  committed where the existing website validation requires them.
- Validate transparent edges, square-mask padding, small-size legibility,
  light/dark contrast, raster dimensions, and Windows multi-resolution icon
  contents.

## Repository and Deployment Cutover

Local changes are completed and verified before remote mutations:

1. Verify source, tests, website, workflows, assets, and packaging under the new
   identity.
2. Confirm the target GitHub repository name and Vercel deployment slug remain
   available.
3. Rename `yanbo92/pulsardesk` to `yanbo92/topicconsole` and update the local
   `origin` URL if GitHub does not do so automatically.
4. Cut the Vercel project/deployment identity to `topicconsole.vercel.app` and
   verify both localized pages and assets.
5. Push the coordinated rename and verify live repository links, updater API,
   Actions, and release destinations.

GitHub redirects may help old links temporarily, but the product must not rely
on those redirects as its canonical identity.

## Failure and Rollback

- Before remote cutover, rollback is a normal source revert; no user data has
  been migrated.
- If the target GitHub name or Vercel slug is unavailable, stop before changing
  either public identity and return to planning. Do not invent a suffix.
- If remote cutover partially succeeds, restore the previous remote name or
  deployment alias first, then repair local URLs. Do not publish a release while
  repository, updater, and website identities disagree.
- Existing old user data is never deleted, so rolling back the binary restores
  access through the old application without a reverse migration.

## Verification Strategy

- Focused Go tests own new path precedence and rejection of old storage.
- Existing frontend tests and build catch renamed package/event/storage keys.
- Website validation owns localized titles, canonical URLs, asset names,
  dimensions, and absence of stale brand links.
- `actionlint` and YAML parsing own release matrix, package paths, and upload
  globs.
- A case-insensitive residual audit classifies every remaining old-name hit as
  allowed history/evidence or a defect.
- Representative local builds inspect macOS bundle and executable names; CI
  validates Windows and Linux artifacts when those runners are available.
