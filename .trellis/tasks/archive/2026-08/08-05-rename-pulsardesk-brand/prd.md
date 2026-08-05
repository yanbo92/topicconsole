# Rename PulsarDesk product and repository

## Goal

Rename the product and repository to `TopicConsole` before public release. The
result must be a coherent independent brand for the existing cross-platform
Apache Pulsar desktop client, without retaining `PulsarDesk` as an active
product or runtime identity.

## Background

- A public GitHub organization at `github.com/PulsarDesk` already uses the old
  name for an unrelated remote-desktop and game-streaming product.
- ASF policy prohibits third parties from using Apache project marks in primary
  or secondary software-product branding. Descriptive compatibility references
  such as "for Apache Pulsar" remain permitted when they do not imply
  affiliation or endorsement.
- The private repository is currently `yanbo92/pulsardesk`. The old identity is
  embedded in the Go module and imports, Wails metadata, storage paths,
  frontend metadata and browser events, internal serialized keys, build scripts,
  CI artifacts, updater URLs, website content/assets, and documentation.
- Planning found 609 case-insensitive old-name matches in 152 files after
  excluding `.git`, `frontend/node_modules`, and `frontend/dist`.
- The final-round collision screen found no exact TopicConsole match in the
  checked GitHub identities, common package registries, US/China Mac App Store,
  or `.com` registration data. The user selected `TopicConsole` on 2026-08-05.

## Requirements

1. Replace the active product identity across application, source, repository,
   build/release, website, documentation, and current tests in one coordinated
   migration.
2. Use the canonical identifiers below. Casing may change only where a platform
   convention requires it.
3. Make a clean storage break. TopicConsole must not detect, read, copy,
   migrate, delete, or fall back to `.pulsardesk.json` or old `pulsardesk`
   application-data directories.
4. Keep the product positioned as an independent desktop client for Apache
   Pulsar. First and prominent descriptive references must use the full project
   name, link to the official project where appropriate, retain trademark
   attribution, and avoid any claim of ASF affiliation or endorsement.
5. Replace every current application and website logo asset with an independent
   visual identity. The selected mark is a layered Topic-list motif combined
   with a console cursor; it must not reuse, trace, recolor, or visually combine
   the Apache Pulsar project mark.
6. Rename the website identity to the new brand and remove ASF marks from the
   domain or deployment slug.

## Canonical Identity

| Surface | Identifier |
| --- | --- |
| Product and Wails display name | `TopicConsole` |
| GitHub repository | `yanbo92/topicconsole` |
| Go module | `github.com/yanbo92/topicconsole` |
| Executable | `topicconsole` / `topicconsole.exe` |
| macOS bundle | `TopicConsole.app` |
| Application-data directory | `topicconsole` under `os.UserConfigDir()` |
| Connection config | `.topicconsole.json` |
| Frontend package | `topicconsole-frontend` |
| Environment-variable prefix | `TOPICCONSOLE_` |
| Browser event/storage prefix | `topicconsole:` |
| Product-owned serialized namespace | `_topicconsole` |
| Release artifact prefix | `topicconsole-` |
| Website deployment identity | `topicconsole.vercel.app` |
| Logo source motif | Layered Topic rows plus console cursor |

## Acceptance Criteria

- [ ] All active user-facing product names, repository links, Wails metadata,
      module/import paths, binaries, packages, runtime identifiers, CI outputs,
      updater endpoints, website content, and current documentation use the
      canonical TopicConsole identity.
- [ ] TopicConsole uses only `.topicconsole.json` and the new `topicconsole`
      application-data directory. With only old storage present, it starts with
      empty state and leaves the old files unchanged.
- [ ] macOS, Windows, and Linux build/release outputs use the canonical bundle,
      executable, installer, and archive names.
- [ ] English and Chinese product copy describes TopicConsole as an independent
      desktop client for Apache Pulsar and retains accurate ASF attribution.
- [ ] Application icon, website logo, favicon, social cards, and light/dark
      variants consistently use the new layered-Topic and cursor mark and contain
      no Apache Pulsar logo geometry.
- [ ] A reviewed residual search finds no active `PulsarDesk`/`pulsardesk`
      references. Historical Git commits, archived Trellis evidence, and the
      current rename task may retain the old name as historical context.
- [ ] `make verify`, website validation, workflow linting, focused config-path
      tests, and representative platform packaging checks pass.
- [ ] The GitHub repository and website deployment identity are cut over only
      after local verification, and live repository, release, updater, and
      website links resolve to TopicConsole afterward.

## Out of Scope

- Changing Apache Pulsar features or the application's core UX.
- Automatically importing, migrating, or deleting old user data.
- Rewriting historical Git commits solely to replace the old brand.
- Rewriting archived Trellis evidence except where a current validation rule or
  live link requires a targeted change.
- Changing licenses or third-party attributions.

## Risks and Deferred Checks

- The collision screen is not a legal trademark clearance. Formal registered-
  mark review remains a pre-public-release responsibility.
- An HTTP 404 at `topicconsole.vercel.app` did not prove that the Vercel project
  slug can be reserved. Verify availability during cutover and stop rather than
  silently choosing a different public identity if it is unavailable.
- Existing users will see empty TopicConsole state after upgrading. This is an
  explicit product decision, not a migration defect.

## Evidence

- Current storage ownership: `internal/config/paths.go`.
- Current desktop identity: `wails.json`, `main.go`, and `go.mod`.
- Current release identity: `.github/workflows/build.yml` and
  `scripts/wails-build.sh`.
- Current website identity: `website/hugo.yaml` and `scripts/check-website.py`.
- ASF findings: `research/apache-trademark-requirements.md`.
- Candidate findings: `research/name-candidates.md`.
