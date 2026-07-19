# PulsarDesk homepage implementation plan

## Review gate

Do not run `task.py start` or edit homepage implementation files until the user reviews this plan. After approval, start the existing Trellis task and execute the checklist in order.

## 1. Establish the Hugo package boundary

- [x] Create `website/` with `hugo.yaml`, `go.mod`, `go.sum`, content, assets, layouts, static files, and a short contributor README.
- [x] Set the nested module Go version to a value compatible with the repository baseline and Hextra.
- [x] Pin `github.com/imfing/hextra v0.12.3`.
- [x] Configure Hugo Extended `0.164.0` as the tested tool version.
- [x] Add website-generated paths to `.gitignore`.

Verify:

```bash
cd website
go mod tidy
go list -m all
hugo version
hugo mod graph
```

Expected:

- Hextra resolves at exactly `v0.12.3`.
- No root application module dependency changes are required.

Rollback point: remove the new `website/` directory before any root workflow or legacy-file change.

## 2. Configure language, theme, and navigation

- [x] Configure English as the default root language.
- [x] Configure Simplified Chinese at `/zh-cn/`.
- [x] Enable Hextra language switcher, light/dark mode, and project navigation.
- [x] Configure localized site titles, descriptions, menu entries, footer links, and GitHub/Releases URLs.
- [x] Keep blog navigation hidden while there are no real posts.

Verify:

```bash
cd website
hugo --gc --minify --baseURL https://example.test/pulsardesk/
test -f public/index.html
test -f public/zh-cn/index.html
```

Expected:

- Both language roots exist under a project-style base path.
- Asset and navigation URLs retain `/pulsardesk/` correctly.

## 3. Build the bilingual product homepage

- [x] Create paired English and Chinese `_index` content using `layout: hextra-home`.
- [x] Implement hero badge, headline, subtitle, Releases CTA, and GitHub CTA.
- [x] Add real application imagery and project icon assets.
- [x] Provide language-matched application screenshots and social cards for English and Chinese.
- [x] Add differentiator cards and workflow/platform/open-source sections.
- [x] Add final CTA and project links.
- [x] Add narrowly scoped `website/assets/css/custom.css`; do not fork Hextra's stylesheet.

Content source:

- current `README.md` and `README.zh-CN.md`;
- current product behavior and terminology from `.trellis/spec/guides/product-sense.md` and `.trellis/spec/frontend/index.md`;
- competitor structure findings in `research/competitor-homepages.md`.

Verify:

- Every English claim has a Chinese counterpart.
- Current product behavior is described without stale kafkalet/Kafka terminology.
- Screenshot/media inspection shows no sensitive data.

Rollback point: site still builds with minimal Hextra starter content if custom homepage content is temporarily removed.

## 4. Implement project-owned SEO partials

- [x] Add `layouts/_partials/schema.html` to own JSON-LD output.
- [x] Add `layouts/_partials/seo/alternates.html` for reciprocal translations and `x-default`.
- [x] Add `layouts/_partials/seo/rss.html` for feed discovery.
- [x] Add `layouts/_partials/custom/head-end.html` to invoke project SEO additions.
- [x] Configure site/page metadata and real social-card media.

Generated-output requirements:

- one canonical URL per page;
- English and Chinese alternates plus `x-default`;
- one valid JSON-LD graph containing `WebSite` and `SoftwareApplication` on each language homepage;
- no volatile hard-coded release version;
- correct Open Graph/Twitter image and description;
- RSS discovery and parseable RSS;
- parseable sitemap containing both language homepage URLs;
- production pages indexable, preview behavior documented.

Rollback point: SEO partials can be removed independently while Hextra's baseline head output continues to build.

## 5. Add deterministic website validation

- [x] Add `scripts/check-website.py` using only Python standard-library parsers.
- [x] Validate both generated homepages, JSON-LD, canonical URLs, `hreflang`, social metadata, RSS discovery, robots, sitemap, and absence of inherited kafkalet URLs.
- [x] Reject shared or mismatched English/Chinese product screenshots and social cards.
- [x] Add Makefile targets `website-dev`, `website-build`, and `website-check`.
- [x] Keep existing desktop `verify` semantics unchanged.

Verify:

```bash
make website-check
make verify
git diff --check
```

Expected:

- Website validation fails if a required SEO or language output is removed.
- Desktop validation remains green.

## 6. Keep deployment host-neutral

- [x] Do not add a deployment action or hosting-provider configuration.
- [x] Keep the default Hugo base URL as an explicit non-production placeholder.
- [x] Require callers to provide the final public base URL for production builds.
- [x] Preserve the existing application build/release workflow unchanged.
- [x] Record Vercel as the planned host and `https://pulsardesk.vercel.app/` as a provisional, not-yet-confirmed production URL.
- [x] Document the future Vercel project settings without adding `vercel.json`.

Verify:

```bash
test ! -e .github/workflows/pages.yml
test ! -e vercel.json
test ! -e website/vercel.json
rg -n -i 'configure-pages|upload-pages|deploy-pages|github\.io' \
  .github website --glob '!website/public/**'
rg -n 'Root Directory: `website`|HUGO_VERSION=0.164.0|pulsardesk\.vercel\.app' \
  .trellis/tasks/07-19-homepage-technical-selection
```

Expected:

- no deployment action or provider-specific configuration is present;
- website output remains a portable static directory.
- the planned Vercel settings are durable in Trellis while the source remains provider-neutral.

## 7. Replace the legacy Jekyll prototype

- [x] Build and validate Hugo successfully before deletion.
- [x] Remove root `_config.yml` and `index.md`.
- [x] Sweep the repository for stale homepage references, inherited kafkalet URLs, and broken website screenshot paths.
- [x] Update README homepage links only if a real reachable URL is available; otherwise document that hosting remains external in `website/README.md`.

Verify:

```bash
rg -n -i 'sneiko|kafkalet|_config\.yml|jekyll|screenshots/Screenshot' \
  --glob '!\.git/**' --glob '!\.trellis/tasks/archive/**' .
```

Expected:

- Any remaining hit is intentional historical/task evidence or unrelated product text.
- No active website source depends on the deleted Jekyll files.

## 8. Production and visual validation

- [x] Perform a clean production build under a project base path.
- [x] Serve `website/public/` locally.
- [x] Inspect English and Chinese pages in a browser at desktop and mobile widths.
- [x] Verify download, GitHub, language, navigation, footer, and theme-toggle behavior.
- [x] Check missing assets, console errors, horizontal overflow, focus visibility, heading hierarchy, and image alternatives.
- [x] Check Lighthouse availability; the local runtime has no compatible Chrome binary, so the conditional Lighthouse run is deferred to hosted validation.
- [x] Inspect the final screenshots/social image directly before commit.

Final command set:

```bash
make website-check
make verify
git diff --check
git status --short
```

## 9. Completion audit

Before marking the task complete:

- [x] Map every currently applicable PRD acceptance criterion to a file or command result.
- [x] Confirm no required external hosting action is claimed as completed.
- [x] Inspect the exact changed-file list and ensure every change belongs to the homepage scope.
- [x] Run a final secret/stale-brand sweep.
- [x] Update Trellis specs only if implementation establishes a reusable repository convention; no reusable spec change is required yet.
- [x] Commit only after user approval under the repository's normal commit workflow.

## 10. Deferred Vercel activation — task remains in progress

- [ ] Confirm the Vercel project name and real production URL.
- [ ] Configure Vercel with root directory `website`, output directory `public`, the documented Hugo build command, and `HUGO_VERSION=0.164.0`.
- [ ] Keep preview deployments non-indexable.
- [ ] Validate the deployed artifact's canonical, `hreflang`, sitemap, robots, RSS, OG/Twitter, and JSON-LD URLs.
- [ ] Replace the placeholder `baseURL` and update repository homepage metadata only after the production URL is verified.

## 11. Homepage v2 — competitor-informed iteration

- [x] Review live Conduktor, Redpanda Console, Offset Explorer, MongoDB Compass, and TablePlus homepages.
- [x] Record adopted and rejected patterns in `research/competitor-homepages-v2.md`.
- [x] Replace the card-heavy first iteration with a category-first hero and dominant product image.
- [x] Reframe features as three paired English/Chinese workflow stories.
- [x] Add an explicit local/direct product-boundary section without unsupported security claims.
- [x] Keep SEO templates, URLs, Hugo dependencies, and deployment boundaries unchanged.
- [x] Run generated-output validation and desktop verification.
- [x] Inspect desktop and mobile rendering in a browser, including overflow and console output.

## 12. Current checkpoint — detail polish remains

The homepage v2 structure and bilingual content are implemented as a reviewable checkpoint, but the website task remains `in_progress`. Do not archive it or treat the current visual treatment as final.

- [x] Refine the bilingual hero headline and supporting product facts.
- [x] Remove the version-stage label from the hero and its generated-output assertion.
- [x] Make the VS Code `Website` launch configuration open the Hugo preview automatically.
- [x] Remove lossy and transformed hero-image rendering; use lossless responsive PNG output near its native size.
- [ ] Continue visual, spacing, and copy-detail review across desktop and mobile layouts.
- [ ] Raise dark-mode secondary-text contrast to at least the normal-text accessibility target.
- [ ] Repeat browser overflow, theme, navigation, and console checks after the final polish pass.
- [ ] Complete the deferred Vercel activation work in section 10 after the public URL is confirmed.
