# PulsarDesk homepage

## Goal

Implement a public-facing, bilingual PulsarDesk product homepage in this repository using Hugo, Hextra, and project-owned SEO partials.

The site must present PulsarDesk as a lightweight Apache Pulsar desktop client, direct visitors to GitHub Releases, provide a content/blog-ready static foundation, and emit complete, verifiable technical SEO output without coupling the site to the Wails desktop frontend.

## Background and Confirmed Facts

- PulsarDesk is a Wails v2 desktop application with a Go backend and a React/Vite desktop frontend under `frontend/`.
- Wails embeds `frontend/dist`; website source must not enter that build target.
- The repository contains a legacy root Jekyll/Cayman prototype in `_config.yml` and `index.md`.
- Product binaries are distributed through GitHub Releases.
- Comparable modern tools use product-first pages with a direct download action, real product imagery, concise differentiators, platform information, and community/open-source trust signals.
- The selected stack is **Hugo + Hextra + project-owned SEO partials**.
- The planned hosting provider is **Vercel**. The candidate production URL is `https://pulsardesk.vercel.app/`, but the project name and final URL are not confirmed yet.

## Technical Decisions

- TD1: Place the site in an isolated `website/` directory in this repository.
- TD2: Use Hugo Extended `0.164.0` for local validation and future hosted builds.
- TD3: Import Hextra `v0.12.3` as a pinned Hugo Module from a nested `website/go.mod`; do not vendor or fork the theme.
- TD4: Use Hextra's `hextra-home` layout and shortcodes for the product homepage, with project-owned CSS and media assets.
- TD5: Publish English at `/` and Simplified Chinese at `/zh-cn/`; English is the default language and is not placed in a language subdirectory.
- TD6: Link downloads to GitHub Releases. Do not publish or duplicate application binaries from the website build.
- TD7: Own SEO additions under `website/layouts/_partials/custom/` so canonical, multilingual, structured-data, and feed behavior can be validated independently from theme upgrades.
- TD8: Keep generated static output host-neutral. Do not add a deployment workflow or hosting-provider configuration until a host is selected.
- TD9: Keep the first release product-homepage-first and blog-ready. Do not fabricate blog posts merely to populate the theme.
- TD10: Treat Vercel as the planned external host, without committing `vercel.json` initially. Keep Hugo's default `baseURL` non-production until `https://pulsardesk.vercel.app/` is confirmed.

## Requirements

### R1. Repository and build boundaries

- Website source lives under `website/`.
- `frontend/`, Wails bindings, Go application packages, and desktop packaging behavior remain unchanged.
- The website has its own Hugo module metadata and generated output ignore rules.

### R2. Bilingual content and URLs

- English homepage is available at `/`.
- Simplified Chinese homepage is available at `/zh-cn/`.
- Both pages contain equivalent product intent and link to one another through Hextra's language switcher.
- Site navigation, footer labels, page titles, descriptions, and key CTAs are localized.
- Each homepage uses a product screenshot and social card whose visible interface copy matches that page's language.

### R3. Product homepage structure

The first homepage includes:

1. PulsarDesk name, category statement, and primary download CTA.
2. A real PulsarDesk application image or screenshot; no broken or inherited kafkalet imagery.
3. Three to five outcome-focused differentiators, including observer mode and the lightweight no-Docker/no-JVM model.
4. A concise workflow section covering connect, inspect/observe, search or consume, and export/produce where appropriate.
5. Supported platform and open-source information.
6. GitHub, Releases, issues/feedback, license, and language links.
7. A final download CTA.

### R4. Content foundation

- Hugo content organization supports future blog or changelog entries in both languages.
- RSS output is enabled and linked in generated HTML.
- The launch does not expose empty or misleading blog navigation when no posts exist.

### R5. Technical SEO

Generated production output includes and validates:

- unique title and description per language;
- canonical URLs;
- index/follow controls and `robots.txt`;
- sitemap output with both language URLs;
- RSS output and `<link rel="alternate">` discovery;
- Open Graph and Twitter/X card metadata with a real social image;
- reciprocal English/Chinese `hreflang` links plus `x-default`;
- JSON-LD for `WebSite` and `SoftwareApplication` on the homepage;
- truthful application category, operating systems, license, GitHub/Release URLs, and free offer data;
- no duplicate or contradictory structured-data blocks after combining Hextra and project partials.

### R6. Performance, accessibility, and privacy

- Production output is static and minified.
- Images use responsive dimensions and optimized formats where practical, with separate English and Chinese source media.
- The homepage is usable on mobile and desktop and supports light/dark mode.
- Heading hierarchy, link text, image alternatives, focus behavior, and color contrast are checked.
- No analytics, cookie banner, external font dependency, or tracking script is added in the first implementation.
- No credentials, local configuration, or sensitive screenshots are published.

### R7. Local workflow

- Add clear Makefile targets for website development, build, and validation without changing desktop release semantics.
- Keep deployment and hosting-provider configuration out of the repository for now.
- Allow production builds to receive the final public base URL at build time.
- Document the intended Vercel project settings: root directory `website`, output directory `public`, Hugo Extended `0.164.0`, and a production build command with the confirmed public base URL.

### R8. Legacy migration

- Remove root `_config.yml` and `index.md` after the Hugo replacement builds successfully.
- Do not retain broken `screenshots/` references.
- Document that hosting selection and the final public base URL remain external decisions.

### R9. Deferred Vercel activation

- After the Vercel project name and production URL are confirmed, configure the documented Vercel project settings.
- Validate the deployed production artifact against the same SEO contract as the local build.
- Replace the placeholder `baseURL` and update repository homepage metadata only after the production URL is reachable and verified.

## Acceptance Criteria

- [x] `website/go.mod` pins `github.com/imfing/hextra` to `v0.12.3`.
- [x] A Hugo Extended `0.164.0` production build succeeds from `website/` with no missing resources.
- [x] `/index.html` and `/zh-cn/index.html` are generated with localized content and working language links.
- [x] Both homepages contain the required product sections and a GitHub Releases download CTA.
- [x] The homepage uses current PulsarDesk branding and real application imagery.
- [x] English and Chinese homepages use language-matched application screenshots and social cards.
- [x] Generated English and Chinese pages contain correct canonical, Open Graph, Twitter, reciprocal `hreflang`, `x-default`, RSS discovery, and `SoftwareApplication` JSON-LD output.
- [x] `robots.txt`, sitemap XML, and RSS XML are generated and parse successfully.
- [x] No empty blog navigation is exposed.
- [x] No deployment action or hosting-provider configuration is included in the repository.
- [x] The planned Vercel settings and provisional `https://pulsardesk.vercel.app/` URL are recorded without treating the URL as confirmed.
- [x] Root `_config.yml` and `index.md` are removed only after the Hugo build is verified.
- [x] Existing desktop validation still passes with `make verify`.
- [x] Website-specific build and SEO validation commands pass.
- [x] Desktop and mobile browser review finds no blocking layout, navigation, accessibility, or missing-asset defect.
- [x] No secret, credential, local broker URL, or sensitive application data appears in website source or generated output.
- [ ] The Vercel project and final production URL are confirmed and configured.
- [ ] The deployed production artifact passes the generated-output SEO validation against its real public URL.

## Out of Scope

- Creating or configuring the Vercel project before the user confirms the project name and production URL.
- Updating GitHub repository homepage metadata before a real deployment URL exists.
- Publishing a GitHub Release or changing application packaging.
- Building a documentation corpus, CMS, comments, authentication, analytics, or newsletter system.
- Fabricating user testimonials, download counts, customer logos, or blog content.
- Refactoring the Wails desktop frontend or backend.

## Remaining External Decision

- Create the Vercel project with root directory `website`, build command `hugo --gc --minify --baseURL https://pulsardesk.vercel.app/`, output directory `public`, and `HUGO_VERSION=0.164.0` only after the candidate project name and URL are confirmed.
- Keep `website/hugo.yaml` on a non-production placeholder before confirmation so canonical and social URLs do not prematurely claim the candidate domain.
- Preview deployments must remain non-indexable through Vercel protection or an environment-specific `noindex` policy.
