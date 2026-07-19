# SEO evaluation for static-site finalists

Research date: 2026-07-19

## Core finding

Static HTML gives all finalists a crawlable baseline. Framework choice does not directly create rankings. The meaningful differences are how completely the selected starter implements metadata, multilingual signals, structured data, content feeds, and performance defaults.

The audit is based on current framework documentation and direct inspection of the theme source, not marketing claims.

## Required SEO surface for PulsarDesk

- Unique page title and meta description.
- Canonical URL.
- `robots` index/follow control.
- XML sitemap and `robots.txt`.
- RSS/Atom for blog or release content.
- Open Graph and Twitter/X cards with an explicit social image.
- `hreflang` alternates for Chinese and English pages.
- JSON-LD for `WebSite`, `Organization` or `SoftwareApplication`, `Article`, `BreadcrumbList`, and optional `FAQPage`.
- Semantic headings, accessible links, descriptive image alternatives, and stable clean URLs.
- Responsive images, explicit dimensions, compressed formats, minimal blocking CSS/JavaScript, and good Core Web Vitals.
- Search Console verification and a validation step for generated output.

## Theme audit

| Capability | AstroWind | Hextra | HugoBlox SaaS Landing |
|---|---|---|---|
| Static crawlable HTML | Yes | Yes | Yes |
| Per-page title/description | Yes, typed content metadata | Yes, page params with fallbacks | Yes, page SEO params and identity fallbacks |
| Canonical URLs | Built in through `astro-seo` and permalink utilities | Built in; optional page override | Built in |
| Robots control | Site defaults plus per-page and blog-list controls | Production-aware index/follow plus per-page `noindex` | Per-page private/noindex support plus generated robots file |
| Sitemap | `@astrojs/sitemap` | Hugo embedded sitemap generation | Custom multilingual-aware sitemap plus Hugo configuration |
| RSS | Explicit `rss.xml` endpoint | Available through Hugo output formats; theme head support should be verified during implementation | Explicit RSS link and Hugo output support |
| Open Graph | Built in with image adaptation | Built in through theme partial | Built in with featured/sharing/logo fallback images |
| Twitter cards | Built in | Built in through Hugo template/partial call | Built in with account and image configuration |
| JSON-LD structured data | No explicit JSON-LD implementation found in the starter audit | Calls Hugo schema template, providing a baseline; advanced product/article types need validation | Strong: `WebSite`, business/organization, article, event, Q&A, FAQ, webpage, collection, and breadcrumbs |
| Multilingual routing | Astro supports i18n routing | Hugo multilingual content model and theme language switcher | Hugo multilingual content model and language switcher |
| HTML `hreflang` links | Not found in the starter audit; must be added | Not found in the theme head audit; must be added with a small custom partial | Built in through page translations |
| Multilingual sitemap alternates | Supported by Astro sitemap configuration, but must be configured | Hugo creates multilingual sitemaps; alternate behavior must be validated against the final build | Built in to the custom sitemap template |
| Image processing | Astro image pipeline and Open Graph image adaptation | Hugo resource pipeline available; usage depends on page implementation | Hugo processing for sharing, featured, avatar, logo, and icon images |
| Performance baseline | Strong static output, but larger Tailwind/starter surface | Very strong; small Hugo theme with fingerprinted/minified assets | Strong static output but a larger block system and more JavaScript/CSS features |
| Blog/article SEO | Canonical, robots, OG/Twitter and RSS; JSON-LD article/breadcrumb schemas need adding | Hugo content plus baseline schema; advanced article/breadcrumb validation needed | Strong built-in article, breadcrumb and optional FAQ schemas |

## Ranking by SEO concern

### Best out-of-box technical SEO completeness

1. **HugoBlox SaaS Landing Page**
2. **Hextra with a small SEO override package**
3. **AstroWind with explicit JSON-LD and multilingual metadata additions**

HugoBlox is first because its source contains the widest structured-data coverage, canonical metadata, social metadata, multilingual alternate links, sitemap, RSS, and robots configuration.

### Best performance-to-complexity ratio

1. **Hextra**
2. **AstroWind**
3. **HugoBlox SaaS Landing Page**

Hextra has the smallest conceptual and runtime surface. Its important gap is not architectural: a custom head partial can emit `hreflang`, and project-specific JSON-LD can be added without changing the theme.

### Best for content-driven organic growth

1. **HugoBlox** when rich schemas and a combined product/blog site are wanted.
2. **Hugo + Hextra or Blowfish with project-owned SEO partials** when low maintenance and editorial content are more important than block-builder features.
3. **AstroWind** when visual landing-page quality is primary and the team accepts owning the SEO component layer.

## Product-specific structured data

None of the inspected options should be accepted without validating the final generated JSON-LD for PulsarDesk.

The homepage should likely declare:

- `WebSite` for the site;
- `Organization` or an appropriate publisher identity;
- `SoftwareApplication` with `applicationCategory`, supported operating systems, offers/free status, download or release URL, and current version where maintainable;
- `BreadcrumbList` on secondary pages;
- `Article` on blog/changelog entries;
- `FAQPage` only when the visible page contains real FAQ content.

Avoid generating schema solely to chase rich results. The structured data must match visible content and actual product behavior.

## Recommendation impact

If SEO is a first-class selection criterion, the shortlist becomes:

1. **Hugo + Hextra with project-owned SEO partials** — recommended balance of control, performance, and content growth.
2. **HugoBlox SaaS Landing Page** — strongest built-in SEO, but greater framework/theme coupling.
3. **AstroWind** — strongest landing-page starter, but requires deliberate SEO completion for structured data and bilingual pages.

The recommendation favors owning a small SEO layer in the repository instead of depending on a theme's defaults indefinitely. Theme upgrades should not be allowed to silently change canonical, multilingual, or structured-data output.

## Verification required during implementation

- Build the production site and inspect final HTML rather than only template source.
- Validate sitemap and robots URLs under the final base URL/custom domain.
- Validate JSON-LD with Schema.org and Google's Rich Results tooling where applicable.
- Verify canonical and `hreflang` pairs across Chinese and English pages.
- Run Lighthouse SEO/performance/accessibility checks on desktop and mobile builds.
- Confirm Open Graph images with a social-card debugger or raw metadata inspection.
- Check that staging and preview deployments use `noindex` where appropriate.
