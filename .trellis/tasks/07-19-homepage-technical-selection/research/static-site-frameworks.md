# Static blog and static site framework candidate inventory

Research date: 2026-07-19

## Inventory boundary

This inventory covers credible, actively maintained generators that can produce a static product homepage plus blog-like content. It intentionally excludes abandoned generators, hosted no-code site builders, and headless CMS products that still require a separate renderer.

No framework is selected in this document. The purpose is to establish the full candidate pool before narrowing it against PulsarDesk requirements.

Versions are current versions observed on the research date. They are evidence of current maintenance, not proposed version pins.

## 1. Traditional and content-first static site generators

These are the most direct interpretation of the selected "static blog" direction.

| Framework | Current version | Toolchain | Authoring and templates | Multilingual support | Main characteristics |
|---|---:|---|---|---|---|
| Hugo | 0.164.0 | Single Go binary | Markdown, HTML, Go templates, partials, shortcodes | Strong built-in multilingual model | Very fast builds, image and asset pipelines, large theme ecosystem, mature blog/content features, no npm dependency required. |
| Zola | 0.22.1 | Single Rust binary | Markdown, Tera templates, shortcodes | Built in | Similar operational shape to Hugo with a smaller ecosystem and simpler surface. Includes Sass compilation, search index support, taxonomies, and feeds. |
| Jekyll | 4.4.1 | Ruby + Bundler | Markdown, Liquid templates, collections, plugins | Usually structure/plugins rather than a complete built-in model | GitHub Pages' traditional native generator, very large theme/plugin history, but Ruby environment and GitHub Pages dependency versions can add friction. The repository's existing prototype already uses it. |
| Eleventy (11ty) | 3.1.6 | Node.js 18+ | Markdown plus Liquid, Nunjucks, WebC, JavaScript, TypeScript and other template languages | Official i18n plugin and documented patterns | Minimal client runtime, highly flexible, low opinion, good for custom sites. More assembly and project-level decisions than Hugo. |
| Hexo | 8.1.2 | Node.js 20.19+ | Markdown, EJS/Pug/other renderers, plugins, themes | Built-in language configuration and language files; content structure remains project-defined | Blog-first, large theme/plugin ecosystem, familiar in the Chinese developer community, simple publishing model. Less product-site-oriented than Hugo/Eleventy/Astro without custom theme work. |
| Pelican | 4.12.0 | Python 3.11+ | Markdown/reStructuredText, Jinja2 templates, plugins | Built-in translation relationships and language settings | Mature Python blog generator with feeds, taxonomies, and plugins. Smaller modern design ecosystem than Hugo or JavaScript options. |
| Nikola | 8.3.3 | Python 3.8+ | Markdown/reStructuredText/notebooks, Mako/Jinja-like themes | Supported | Mature, feature-rich blog generator with galleries and notebook support. More niche and less aligned with the repository's existing toolchains. |
| Lume | 3.2.6 | Deno | Markdown, Nunjucks, JSX/TSX and plugin-based processors | Available through project patterns/plugins | Modern and flexible with a clean Deno toolchain. Smaller ecosystem and introduces Deno only for the homepage. |
| Jigsaw | 1.8.8 | PHP + Composer | Markdown, Laravel Blade templates, collections | Manual/project-defined | Strong if the team already uses Laravel/PHP. Adds an otherwise unused language ecosystem to PulsarDesk. |
| Metalsmith | 2.7.0 | Node.js 16+ | Plugin pipeline over files and metadata | Manual/plugin-based | Very small and unopinionated. Useful as a toolkit, but requires assembling functionality that complete generators already provide. |

## 2. Modern content-focused web frameworks with static output

These can build static blogs and product sites, but they are broader web frameworks rather than traditional blog generators.

| Framework | Current version | Toolchain | Static/content model | Multilingual support | Main characteristics |
|---|---:|---|---|---|---|
| Astro | 7.1.1 | Node.js 22.12+ | Static by default, `.astro` components, Markdown/MDX, content collections, optional islands | Built-in i18n routing plus project-defined translation content | Strong product-page composition, zero client JS by default, easy selective interactivity. Adds a separate npm dependency tree and a fast-moving major-version ecosystem. |
| Gatsby | 5.16.1 | Node.js 18+ + React | React SSG with GraphQL data layer and plugins | Plugins/project-defined | Mature ecosystem and powerful data sourcing, but substantially heavier than the homepage requirement and tightly coupled to React. |
| Next.js static export | 16.2.10 | Node.js 20.9+ + React | General React framework configured for static export | Routing/libraries/project-defined | Excellent for sites that may become applications. Static export has framework-specific constraints and adds complexity without a current server or app requirement. |
| Nuxt generate | 4.5.0 | Node.js 22.19+ + Vue | Vue framework with prerender/static generation and Nuxt Content options | Module/project-defined | Relevant because MQTTX uses Nuxt. Appropriate for a Vue-oriented team or interactive site, but broader than a content-only PulsarDesk homepage. |
| SvelteKit + adapter-static | 2.70.0 / adapter 3.0.10 | Node.js 18.13+ | Svelte application framework with static adapter | Libraries/project-defined | Lightweight client output and good component authoring, but still introduces an application framework and a new UI ecosystem. |

## 3. Documentation-first static generators

These include blogs or custom pages, but their defaults optimize for documentation navigation rather than a product marketing homepage.

| Framework | Current version | Toolchain | Primary strength | Multilingual support | Main characteristics |
|---|---:|---|---|---|---|
| VitePress | 1.6.4 | Node.js | Markdown documentation with Vue-powered theme customization | Locale configuration | Very low setup for docs and guides. A custom landing page is possible, but product-site composition is secondary to documentation. |
| Docusaurus | 3.10.2 | Node.js 20+ + React | Versioned documentation, blog, search and docs navigation | Strong built-in i18n workflow | Excellent if PulsarDesk needs versioned documentation and a blog immediately. React and documentation conventions are unnecessary for a homepage-only launch. |
| MkDocs | 1.6.1 | Python 3.8+ | Markdown project documentation; Material theme ecosystem | Plugins/theme support | Simple and polished for documentation. A bespoke marketing homepage requires working against its docs-first structure. |
| Sphinx | 9.1.0 | Python 3.12+ | Technical/API documentation and cross-references | Extension/project-defined | Powerful documentation system, especially for Python/API reference. Poor fit for a product landing page as the primary requirement. |
| VuePress 2 | 2.0.0-rc.30 | Node.js 22.18+ + Vue | Markdown documentation with Vue theme/components | Locale configuration | Capable, but still release-candidate software and generally overshadowed by VitePress for new Vue documentation sites. |

## 4. Legacy or niche options acknowledged but not expanded

These exist and can generate static sites, but they are not credible primary candidates for this project without a specific maintainer preference:

- Middleman — Ruby-based general SSG; historically important but less active for new projects.
- Wintersmith — Node.js blog generator with a much smaller current ecosystem.
- DocPad — older Node.js generator with reduced relevance for new work.
- Octopress — Jekyll-derived blogging workflow, largely superseded by modern Jekyll/Hugo themes.
- Quartz — optimized for Obsidian-style digital gardens and knowledge graphs rather than product homepages.
- Statiq Web — .NET static generation toolkit; only attractive to a .NET-centered team.
- Franklin.jl — Julia static site generator; intended for Julia-centric technical sites.

## Candidate family summary

The complete credible pool for the next comparison stage is:

### General static blog/product-site candidates

- Hugo
- Zola
- Jekyll
- Eleventy
- Hexo
- Pelican
- Nikola
- Lume
- Jigsaw
- Metalsmith

### Modern static-capable content frameworks

- Astro
- Gatsby
- Next.js static export
- Nuxt generate
- SvelteKit with adapter-static

### Documentation-first candidates

- VitePress
- Docusaurus
- MkDocs
- Sphinx
- VuePress 2

## Sources

- https://gohugo.io/
- https://www.getzola.org/
- https://jekyllrb.com/
- https://www.11ty.dev/
- https://hexo.io/
- https://getpelican.com/
- https://getnikola.com/
- https://lume.land/
- https://jigsaw.tighten.com/
- https://metalsmith.io/
- https://astro.build/
- https://www.gatsbyjs.com/
- https://nextjs.org/docs/app/building-your-application/deploying/static-exports
- https://nuxt.com/docs/getting-started/deployment#static-hosting
- https://svelte.dev/docs/kit/adapter-static
- https://vitepress.dev/
- https://docusaurus.io/
- https://www.mkdocs.org/
- https://www.sphinx-doc.org/
- https://v2.vuepress.vuejs.org/
