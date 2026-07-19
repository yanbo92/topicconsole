# PulsarDesk homepage design

## 1. Architecture summary

The homepage is a separate static package inside the PulsarDesk repository:

```text
pulsardesk/
├── frontend/                         # Wails desktop UI, unchanged
├── internal/                         # Go application packages, unchanged
├── website/                          # Hugo site boundary
│   ├── assets/
│   │   ├── css/custom.css
│   │   └── images/
│   ├── content/
│   │   ├── _index.md                 # English homepage
│   │   ├── _index.zh-cn.md           # Chinese homepage
│   │   └── blog/                     # Blog-ready content boundary
│   ├── layouts/_partials/
│   │   ├── custom/head-end.html      # Hextra extension hook
│   │   ├── schema.html               # Project-owned schema override
│   │   └── seo/
│   │       ├── alternates.html
│   │       └── rss.html
│   ├── static/                        # Favicons and passthrough public files
│   ├── go.mod                         # Nested Hugo Module boundary
│   ├── go.sum
│   ├── hugo.yaml
│   └── README.md
└── scripts/check-website.py           # Generated-output validation
```

Generated `website/public/`, Hugo resource caches, and lock files are ignored.

## 2. Dependency and ownership model

### Hugo

- Test with Hugo Extended `0.164.0` and document it as the local website tool version.
- Extended is used because Hextra's current asset pipeline is built and tested against Hugo Extended.
- Do not add Hugo as an application runtime dependency; it is a development/build tool only.

### Hextra

- Pin `github.com/imfing/hextra v0.12.3` in `website/go.mod`.
- Import Hextra from `website/hugo.yaml` through Hugo Modules.
- Do not copy, fork, or edit Hextra source.
- Use documented extension points and project-owned overrides only.

### Project-owned surface

PulsarDesk owns:

- homepage Markdown content;
- product media and custom CSS;
- navigation and localization configuration;
- SEO alternates, RSS discovery, and JSON-LD templates;
- generated-output validation.

This keeps theme upgrades reviewable: updating Hextra changes theme behavior, while SEO contracts remain visible in the project.

## 3. Homepage composition

Use Hextra's `layout: hextra-home` with its hero and feature shortcodes. Avoid replacing the entire home layout unless an acceptance criterion cannot be met through supported shortcodes and custom CSS.

The homepage content order is:

1. Hero: PulsarDesk name, one-sentence Apache Pulsar desktop-client definition, download CTA, GitHub CTA.
2. Real product image showing the current application.
3. Differentiator grid:
   - observer mode without a durable subscription;
   - lightweight native desktop package with no Docker/JVM/cloud requirement;
   - direct broker/admin connectivity;
   - real-time inspection, search, export, and focused administration.
4. Short workflow: connect, browse, observe/consume, inspect/export.
5. Platform and open-source section.
6. Final download CTA and project links.

Copy is derived from the current English and Chinese README files. Do not import stale details from the legacy Jekyll page.

## 4. Multilingual model

`hugo.yaml` configures:

- `defaultContentLanguage: en`
- `defaultContentLanguageInSubdir: false`
- English language code `en`
- Simplified Chinese language code `zh-CN` with URL key `zh-cn`

Homepage translations use Hugo's filename convention:

- `content/_index.md`
- `content/_index.zh-cn.md`

Menus and localized site descriptions are configured per language. Hextra's language switcher is enabled and must resolve paired translations rather than hard-coded URLs.

The blog content boundary follows the same convention when posts are later added. Empty blog navigation is omitted from the first launch.

## 5. SEO ownership and contracts

### Theme-provided behavior retained

Hextra remains responsible for:

- HTML title and meta description rendering;
- canonical link rendering;
- robots index/follow metadata;
- Open Graph and Twitter/X metadata;
- base favicon and social metadata hooks;
- Hugo sitemap generation and content rendering.

### Project overrides

#### `layouts/_partials/schema.html`

This overrides the schema partial invoked by Hextra's head template and emits a single JSON-LD graph owned by PulsarDesk.

Homepage graph:

- `WebSite`
- `SoftwareApplication`

`SoftwareApplication` fields are limited to facts that can remain true without a release-time API call:

- name and description;
- `applicationCategory` as developer application;
- operating systems: macOS, Windows, Linux;
- download/release URL;
- license URL;
- free `Offer` with price `0` and a currency value required by Schema.org consumers;
- project/GitHub URL and social identity where appropriate.

Do not hard-code a software version that can drift from GitHub Releases.

Future blog pages may add `Article` and breadcrumbs through the same owned partial when real posts exist.

#### `layouts/_partials/seo/alternates.html`

- Emit one alternate link for every `.AllTranslations` page, including the current language.
- Emit `x-default` pointing to the default English translation.
- Use absolute permalinks generated from the final build base URL.

#### `layouts/_partials/seo/rss.html`

- Discover the current language site's RSS output through Hugo output formats.
- Emit a localized `<link rel="alternate" type="application/rss+xml">`.

#### `layouts/_partials/custom/head-end.html`

- Invoke the alternates and RSS partials.
- Add no analytics or third-party scripts.

### Validation

Validation inspects generated HTML and XML, not only template source. It must detect missing or contradictory canonical, language alternate, social, RSS, sitemap, and JSON-LD output.

## 6. Media and privacy

- Reuse the current PulsarDesk icon as the source for site branding and favicons.
- Capture or export a current application image using non-sensitive local data.
- The image must not contain tokens, broker credentials, private endpoints, usernames, or company-specific resource names.
- Create a dedicated social-card image from public product branding rather than relying on a random feature screenshot.
- Store source media under `website/assets/images/`; let Hugo produce optimized derivatives where possible.
- Include explicit alt text and dimensions.

## 7. Local workflow

Add Makefile targets without changing desktop target behavior:

- `website-dev` — run Hugo's local server from `website/`.
- `website-build` — production build with GC and minification.
- `website-check` — clean build plus generated-output validation.

`make verify` remains the desktop/application validation bundle. Final validation runs both `make verify` and `make website-check`; the website tool requirement is not silently injected into unrelated desktop development commands.

## 8. Deployment boundary

Do not add a deployment workflow or hosting-provider configuration in the first implementation.

- Local and automated callers build `website/public/` with an explicit final base URL.
- The static output remains portable to any future host.
- Hosting selection, credentials, deployment triggers, and public-domain configuration remain external decisions.
- The website build never builds or uploads Wails application binaries.

### Planned Vercel setup

The user-selected hosting direction is Vercel, with `https://pulsardesk.vercel.app/` as the provisional production URL.

Keep these settings outside the repository until the Vercel project name and URL are confirmed:

- Root Directory: `website`
- Build Command: `hugo --gc --minify --baseURL https://pulsardesk.vercel.app/`
- Output Directory: `public`
- Environment variable: `HUGO_VERSION=0.164.0`

Do not add `vercel.json` initially; use Vercel project settings. Keep `website/hugo.yaml` on `https://example.invalid/` until the production URL is confirmed. Preview deployments must be protected from indexing or built with an explicit `noindex` policy so preview URLs do not compete with the production canonical URL.

## 9. Legacy migration

Migration order:

1. Build and validate the Hugo site alongside the legacy files.
2. Confirm the new site has equivalent or better public product information.
3. Remove root `_config.yml` and `index.md`.
4. Sweep for inherited kafkalet URLs, names, and broken `screenshots/` references.
5. Keep repository homepage metadata unchanged until a real deployment URL exists.

## 10. Compatibility and rollback

- Desktop code and packaging are unaffected because `website/` is outside `frontend/` and Wails embed paths.
- Hextra is pinned, so upstream theme changes do not enter builds unexpectedly.
- Rollback before publication is deletion of `website/`, the website Makefile targets, and restoration of the two legacy Jekyll files.
- After publication, rollback uses the prior Git commit or a host-provided prior artifact; do not switch canonical URLs between hosts without redirects.

## 11. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Candidate Vercel URL changes after project creation | Keep the default base URL non-production and confirm the generated Vercel domain before changing canonical metadata. |
| Hosting choice prematurely couples the site to a provider | Keep deployment configuration out of the repository and require the final base URL at build time. |
| Theme upgrade changes head metadata | Pin Hextra and own the schema/alternate/RSS partials; validate generated output. |
| English and Chinese pages drift | Keep paired content files and require reciprocal `hreflang` plus browser review. |
| Homepage becomes a second README | Use product-first content hierarchy and concise outcome-focused sections. |
| Screenshot leaks sensitive data | Use local non-sensitive fixtures and inspect the final raster asset before committing. |
| SEO schema becomes stale or misleading | Omit volatile release fields and validate structured data against visible content. |
| Website tooling disrupts desktop contributors | Keep website targets and workflow isolated; do not add Hugo to the desktop build path. |

## 12. Homepage v2 direction

The second visual/content iteration keeps the Hugo, Hextra, localization, SEO, media, and deployment boundaries above. It changes only the homepage presentation.

Live competitor review is recorded in `research/competitor-homepages-v2.md`. The adopted structure is:

1. category-first centered hero with one download CTA and a dominant real product image;
2. compact proof strip for direct connection, local credentials, and lightweight operation;
3. three alternating scenario narratives: cluster navigation, observer mode, and historical search/export;
4. a dark product-boundary section explaining that PulsarDesk is a local desktop tool rather than a hosted control plane;
5. a concise cross-platform/open-source download close.

The interface-like panels in the narrative sections are decorative HTML/CSS illustrations. They use no fabricated performance metrics or customer data and are hidden from accessibility APIs; the adjacent text carries every product claim.
