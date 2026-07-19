# Homepage technical options research

## Evidence from the repository

- `frontend/` is the Wails desktop UI build target. Its `dist/` output is embedded in the desktop binary, so it is not a safe homepage package boundary.
- `_config.yml` and `index.md` are a legacy Jekyll/Cayman prototype inherited from the earlier kafkalet project.
- GitHub currently reports `visibility: private`, `has_pages: false`, and the stale homepage URL `https://sneiko.github.io/kafkalet/`.
- GitHub Releases are already the distribution source for macOS, Windows, and Linux artifacts.
- The existing release workflow uses Node.js 20 only to build the Wails frontend. A homepage workflow can select its own Node version without changing desktop packaging.
- No screenshots are currently tracked under `screenshots/`, although README and the legacy page reference that directory.

## External constraints verified on 2026-07-19

- GitHub Pages is available for public repositories on GitHub Free. Private-repository Pages requires GitHub Pro, Team, Enterprise Cloud, or Enterprise Server.
- Astro officially supports static, prerendered deployment to GitHub Pages through GitHub Actions.
- The current Astro release is 7.1.1 and requires Node.js 22.12 or newer.
- Vite can deploy static output to GitHub Pages, but a React SPA remains client-rendered unless an additional prerendering or static-site layer is introduced.
- GitHub Pages can continue to build Jekyll directly, but a custom product design would move beyond the value of the current Cayman theme.
- Hugo is a general-purpose static site generator rather than only a blog engine. It provides templates, partials, multilingual sites, image processing, content formats, and an asset pipeline from a single cross-platform executable.
- The current Hugo release is 0.164.0. Hugo has an official GitHub Pages deployment workflow and does not require a Node.js dependency graph when ordinary CSS and JavaScript are sufficient.

Official references:

- https://docs.github.com/en/pages/getting-started-with-github-pages/about-github-pages
- https://docs.astro.build/en/guides/deploy/github/
- https://vite.dev/guide/static-deploy.html#github-pages
- https://jekyllrb.com/docs/github-pages/
- https://gohugo.io/about/features/
- https://gohugo.io/content-management/multilingual/
- https://gohugo.io/hosting-and-deployment/hosting-on-github/

## First-principles constraints

The homepage needs to publish product information and direct visitors to GitHub Releases. It does not need a runtime server, user accounts, application state, or Wails bindings.

Therefore:

1. Static HTML output is sufficient.
2. Client-side JavaScript should be opt-in, not the rendering foundation.
3. The homepage package must be isolated from the desktop frontend.
4. Hosting and framework should remain separable: the same static `dist/` should be deployable to GitHub Pages or another static host.

## Comparable-product evidence

The inspected market sample includes Pulsar Assistant, MQTTX, Offset Explorer, Bruno, Redpanda Console, Conduktor, and DBeaver Community. Their implementations range from plain static HTML to Nuxt, Next.js, WordPress, and Webflow.

The closest modern structural references are MQTTX and Bruno. Both use long product-first landing pages with immediate download actions, real application imagery, concise differentiators, documentation links, and community or trust signals. Their richer JavaScript frameworks reflect broader sites and larger content/commercial surfaces; the core homepage content remains statically renderable.

See `research/competitor-homepages.md` for the full matrix.

## Options

The full static-blog and static-site generator inventory is maintained in `research/static-site-frameworks.md`. The table below is the initial high-signal comparison, not the complete candidate list.

Scores use 1 (poor) to 5 (strong).

| Option | Static HTML / SEO | Design flexibility | Maintenance | Growth beyond one page | Repository fit | Notes |
|---|---:|---:|---:|---:|---:|---|
| Plain HTML + CSS + minimal JS | 5 | 4 | 4 for one page, 2 after growth | 2 | 5 | Smallest possible stack; repeated layout and metadata become manual if pages or languages grow. |
| Existing Jekyll + Cayman | 5 | 2 | 3 | 3 | 3 | Lowest migration effort, but the inherited theme looks like rendered project documentation rather than a designed product homepage. Customizing it erodes the simplicity advantage. |
| Hugo, custom layouts and no third-party theme | 5 | 4 | 5 | 5 | 5 | Single Go binary, mature multilingual/content model, image pipeline, and no npm dependency tree. Go templates are less ergonomic for highly interactive component work. |
| Astro, no UI framework | 5 | 5 | 4 | 5 | 4 | Produces static HTML, supports components and content pages, and adds JavaScript only where explicitly requested. Requires an isolated Node 22 and npm toolchain. |
| React + Vite SPA | 3 | 5 | 4 | 3 | 3 | Familiar technology, but client rendering and hydration solve application problems the homepage does not have. SEO/prerendering would require extra machinery. |
| Next.js static export | 5 | 5 | 2 | 5 | 2 | Capable but significantly heavier than the product requirement; introduces framework and deployment rules without a server-side use case. |

## Provisional recommendation

The finalists are **Hugo with custom layouts** and **Astro without a UI framework**.

The current default recommendation is now **Hugo with custom layouts and ordinary CSS**, without a third-party theme, Tailwind, or a JavaScript framework.

Proposed boundary:

```text
website/
  hugo.yaml
  assets/
    css/
    js/
  content/
  i18n/
  layouts/
    _default/
    partials/
  static/
```

Why Hugo is currently ahead:

- It preserves static HTML and needs only one build executable.
- Its multilingual and Markdown content model is more mature if the existing bilingual README becomes a bilingual homepage.
- Partials provide enough reuse for the hero, feature sections, screenshots, download CTA, metadata, and footer.
- Its image processing is useful for responsive screenshots and social preview assets.
- It fits a Go repository without adding a second npm dependency tree beside the Wails frontend.
- It can grow into product documentation or a changelog without changing generators.
- It can reproduce the product-page structure observed on MQTTX and Bruno without adopting their Nuxt/Next.js runtime and dependency complexity.

Why Hugo was not in the initial recommendation:

- The initial model treated the site as a bespoke single landing page, where Hugo's content model may be unnecessary.
- Many Hugo sites start from a third-party blog theme. Heavy theme overrides are a poor fit for a distinct product homepage and create upgrade friction.
- Astro components are more ergonomic than Go templates when the work is primarily front-end layout composition or requires interactive islands.

Those concerns do not rule out Hugo. They imply that PulsarDesk should use custom layouts rather than adopt a generic theme.

When Astro would be preferable:

- The homepage is treated as a front-end product with frequent component-level visual iteration.
- Interactive demos or richer client-side components become a first-class requirement.
- The maintainers prefer TypeScript component authoring enough to accept Node 22 and npm maintenance.
- The final visual direction relies on richer motion or interactive product demonstrations similar to a front-end product surface rather than a mostly static marketing page.

Why the recommendation remains provisional:

- If the confirmed scope is permanently one page in one language with no content growth, plain HTML and CSS is simpler than both Hugo and Astro and should be preferred.
- If the homepage is bilingual or expected to add documentation, changelog entries, or other content pages, Hugo should be preferred.
- The deployment recommendation depends on whether the repository will become public or remain private when the homepage launches.

## Hosting paths

### GitHub Pages

Recommended when the repository will be public, or when the account plan supports Pages from private repositories.

- Deploy `website/dist/` with a separate Pages workflow.
- Configure Astro `site` and `base` for either `yanbo92.github.io/pulsardesk` or a custom domain.
- Keep the Wails release workflow unchanged.

### External static hosting

Recommended when the repository must remain private and private GitHub Pages is unavailable.

- Use the same `website/` build and `dist/` output with Cloudflare Pages, Netlify, or another static host.
- Do not change framework selection solely because the host changes.

## Legacy migration

- Replace and remove root `_config.yml` and `index.md` once the new site deploys successfully.
- Update the GitHub repository homepage metadata from the stale kafkalet URL to the final homepage URL.
- Add real, repository-tracked screenshots or purpose-built homepage media; do not retain broken `screenshots/` references.
