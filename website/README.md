# TopicConsole website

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
make website-check WEBSITE_BASE_URL=https://example.test/topicconsole/
```

Generated output is written to `website/public/` and is not committed.

## Content

- English is served at `/`.
- Simplified Chinese is served at `/zh-cn/`.
- Future blog posts belong under `content/blog/`, using paired language files where translations exist.
- Downloads always point to GitHub Releases; website builds never publish application binaries.

## Media

- `assets/images/topicconsole-window.{en,zh-cn}.png` and their `.dark.png` counterparts are 2560×1440 high-DPI build sources for localized, theme-aware, responsive PNG homepage images.
- `assets/images/topicconsole-social-card.en.svg` and `assets/images/topicconsole-social-card.zh-cn.svg` are the editable sources for the committed 1200×630 PNG files under `static/images/`. Regenerate the matching PNG whenever an SVG changes; `make website-check` validates both languages, formats, and dimensions.

## Hosting

This repository intentionally contains no deployment workflow or hosting-provider configuration. Build `website/public/` with the final public base URL when a host is selected.

Preview or staging hosts should either use an unguessable URL or add `noindex` at the hosting layer. Production Hugo builds emit indexable metadata.
