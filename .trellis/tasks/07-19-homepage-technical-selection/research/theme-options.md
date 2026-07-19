# Static site theme and starter evaluation

Research date: 2026-07-19

## Evaluation definition

A "killer" theme for PulsarDesk must satisfy more than popularity:

1. It can present a desktop developer product rather than only a personal blog.
2. The first screen supports product positioning, download actions, and a real application screenshot.
3. Blog or documentation content can coexist without rebuilding the entire layout system.
4. The repository is active and the license is usable.
5. Adapting the theme does not require overriding most of its markup and CSS.

Stars and activity are snapshots from the research date and are used only as ecosystem-health signals.

## Product landing-page themes and starters

| Framework | Theme/starter | Evidence | PulsarDesk fit | Main caution |
|---|---|---|---|---|
| Astro | AstroWind | ~5.8k stars, MIT, active in 2026; landing pages, marketing pages, blog, widgets, SEO, multiple layouts | **Excellent.** Best ready-made product-site structure in the inspected set. Hero, CTA, feature blocks, content pages, blog, dark mode, and responsive layouts are already present. | Uses Tailwind and currently advertises Astro v6 while Astro v7 is current. It brings a larger starter codebase and needs dependency/version review before adoption. |
| Astro | Astroship | ~2.0k stars, GPL-3.0; concise marketing page plus blog | **Good.** Smaller and easier to understand than AstroWind, with a clean product hero and static output. | Less complete, older last source push than AstroWind, and GPL licensing should be reviewed for the website source boundary. |
| Hugo | HugoBlox SaaS Landing Page | HugoBlox kit ~9.6k stars; landing template MIT and active in 2026; hero, features, pricing, testimonials, FAQ | **Very good.** Exact landing-page category, Markdown/block content, reusable product sections, and no npm application framework. | HugoBlox is an opinionated block/builder ecosystem rather than a small conventional Hugo theme. Adopting it means accepting its content and customization model. The specific landing template has far fewer users than the parent kit. |
| Zola | Juice | ~200 stars, active in 2026; explicitly designed for product sites | **Fair to good.** Simple product hero plus documentation structure, very small operational footprint, easy to understand. | Visual style is distinctive but dated, theme ecosystem is small, and a PulsarDesk-quality marketing page would need substantial visual customization. |
| Jekyll | Automatic App Landing Page | ~3.6k stars; app screenshot/device preview and store CTA | **Weak for PulsarDesk despite category match.** It proves Jekyll can serve an application landing page. | Strongly optimized for a mobile app and App Store flow. The inspected demo had broken image assets and the visual model is no longer competitive for a desktop developer tool. |

## Hugo content and hybrid themes

| Theme | Evidence | Best use | PulsarDesk fit |
|---|---|---|---|
| Hextra | ~2.3k stars, MIT, actively maintained; landing hero, feature cards, docs, blog, search, dark mode, multilingual support | Product plus documentation/blog hybrid | **Excellent hybrid candidate.** Its demo already resembles a modern open-source product site. It would still need a custom hero with PulsarDesk imagery and download CTA, but the required override is contained. |
| Blowfish | ~2.8k stars, MIT, very active; multiple homepage layouts, multilingual UI, rich content features | Blog/content site with a strong branded homepage | **Good if blog is primary.** Flexible and polished, but the default identity remains personal/content-oriented. A product-first homepage needs custom layout work. |
| PaperMod | ~13.8k stars, MIT, active; fast, minimal, mature | Minimal technical blog | **Good blog, poor product homepage.** Excellent if content and release notes dominate; too sparse for the MQTTX/Bruno-style product story without replacing the homepage. |

## Blog-first standout themes

| Framework | Themes | Evidence | PulsarDesk fit |
|---|---|---|---|
| Hexo | Butterfly, Fluid | Each has ~8k stars and active 2026 maintenance; strong Chinese community, card layouts, search, language UI, rich blog features | **Killer themes for a personal or editorial blog, not for a product landing page.** They are visually polished but would frame PulsarDesk as a blog rather than a downloadable application. |
| Jekyll | Chirpy, Minimal Mistakes | ~10k and ~13.5k stars, MIT, active; technical writing, archives, tags, search, responsive layouts | **Strong technical-blog themes.** Neither gives PulsarDesk an appropriate product-first hero and download flow without major homepage replacement. |
| Zola | tabi, Serene, Terminimal | Active, accessible, fast, generally a few hundred stars | **High-quality small themes.** Best for personal/technical blogs; not comparable to AstroWind or HugoBlox for a product site. |
| Eleventy | Various starters | Search found small and fragmented starters, generally tens rather than thousands of stars | **No clear killer product theme.** Eleventy is attractive when building custom layouts, not because of a dominant ready-made theme ecosystem. |

## Documentation-first standout themes

| Framework | Theme | Evidence | PulsarDesk fit |
|---|---|---|---|
| MkDocs | Material for MkDocs | ~27k stars, MIT, very active; search, social cards, 60+ languages, responsive custom homepage | **Killer documentation theme.** Its own homepage proves it can look like a product site, but navigation and content architecture remain docs-first. Use only if documentation becomes the site's main product. |
| VitePress | Default theme | Framework repository ~18k stars, MIT, very active; product hero, feature cards, docs navigation, Vue customization | **Excellent docs-led open-source site.** Clean and low-friction, but blog/editorial capabilities and product marketing sections are less complete than AstroWind/Hugo hybrids. |
| Docusaurus | Classic theme | Framework repository ~65k stars, MIT, very active; docs, blog, versioning, search ecosystem, strong i18n | **Excellent when versioned documentation is mandatory.** Too much React/docs machinery for the current homepage-first requirement. |
| Astro | Starlight | ~8.9k stars, MIT, very active; polished documentation, search, internationalization | **Excellent Astro docs layer.** It complements rather than replaces a marketing homepage; combining AstroWind-style pages with Starlight is possible but increases site architecture complexity. |
| Hugo | Hextra | See above | Hybrid product/docs site | **The strongest single Hugo theme if homepage and docs must share one coherent site.** |

## Practical winners by intended site shape

### Product homepage first, blog second

1. Astro + AstroWind
2. Hugo + HugoBlox SaaS Landing Page
3. Astro + Astroship
4. Hugo + custom landing page on Hextra

### Product homepage and documentation equally important

1. Hugo + Hextra
2. VitePress default theme
3. Astro marketing pages + Starlight documentation
4. Material for MkDocs

### Blog first, product download second

1. Hugo + Blowfish
2. Hexo + Butterfly or Fluid
3. Jekyll + Chirpy
4. Hugo + PaperMod
5. Zola + tabi or Serene

## Current implication for PulsarDesk

The strongest ready-made visual starting points are:

- **AstroWind** when maximum product-landing polish is the priority.
- **Hextra** when one coherent homepage + documentation + blog site is the priority.
- **HugoBlox SaaS Landing Page** when Hugo and block-based landing-page construction are preferred.

Blowfish, PaperMod, Butterfly, Fluid, and Chirpy are excellent themes, but they optimize the wrong first impression for PulsarDesk: visitor sees a blog before seeing a desktop product.

When SEO completeness is weighted heavily, see `research/seo-options.md`. The visual ranking changes: HugoBlox has the most complete built-in technical SEO, while Hextra becomes the preferred balance after adding project-owned `hreflang` and structured-data partials.

## Sources and demos

- https://astrowind.vercel.app/
- https://github.com/arthelokyo/astrowind
- https://astroship.web3templates.com/
- https://github.com/surjithctly/astroship
- https://hugoblox.com/templates
- https://github.com/HugoBlox/kit
- https://github.com/HugoBlox/hugo-theme-saas-landing-page
- https://imfing.github.io/hextra/
- https://github.com/imfing/hextra
- https://blowfish.page/
- https://github.com/nunocoracao/blowfish
- https://adityatelange.github.io/hugo-PaperMod/
- https://github.com/adityatelange/hugo-PaperMod
- https://juice.huhu.io/
- https://github.com/huhu/juice
- https://butterfly.js.org/
- https://hexo.fluid-dev.com/
- https://chirpy.cotes.page/
- https://mmistakes.github.io/minimal-mistakes/
- https://squidfunk.github.io/mkdocs-material/
- https://vitepress.dev/
- https://docusaurus.io/
- https://starlight.astro.build/
