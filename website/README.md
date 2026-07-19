# PulsarDesk website

The public product site is isolated from the Wails desktop frontend and is built with Hugo Extended and Hextra.

## Tool versions

- Hugo Extended `0.164.0`
- Hextra `v0.12.3` through the nested Hugo Module in `go.mod`

## Local development

Install the pinned Hugo Extended release, then run from the repository root:

```bash
make website-dev
make website-check
```

Use `HUGO=/path/to/hugo make website-check` when the pinned binary is not on `PATH`.

Production validation uses a project-style preview URL by default. Override it when needed:

```bash
make website-check WEBSITE_BASE_URL=https://example.test/pulsardesk/
```

Generated output is written to `website/public/` and is not committed.

## Content

- English is served at `/`.
- Simplified Chinese is served at `/zh-cn/`.
- Future blog posts belong under `content/blog/`, using paired language files where translations exist.
- Downloads always point to GitHub Releases; website builds never publish application binaries.

## Media

- `assets/images/pulsardesk-window.png` is the private build source for Hugo-generated responsive WebP homepage images.
- `assets/images/pulsardesk-social-card.svg` is the editable source for the committed 1200×630 `static/images/pulsardesk-social-card.png`. Regenerate the PNG whenever the SVG changes; `make website-check` validates its format and dimensions.

## Hosting

This repository intentionally contains no deployment workflow or hosting-provider configuration. Build `website/public/` with the final public base URL when a host is selected.

Preview or staging hosts should either use an unguessable URL or add `noindex` at the hosting layer. Production Hugo builds emit indexable metadata.
