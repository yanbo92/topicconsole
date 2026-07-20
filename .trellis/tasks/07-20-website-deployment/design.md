# PulsarDesk website deployment design

## Boundary

Vercel hosts only the static Hugo output from `website/public/`. The `pulsardesk` Vercel project connects directly to `yanbo92/pulsardesk`; the desktop application build, GitHub Releases, and Wails frontend remain independent.

## Planned project settings

- Root Directory: `website`
- Build Command: `hugo --gc --minify --baseURL <confirmed-production-url>/`
- Output Directory: `public`
- Environment Variable: `HUGO_VERSION=0.164.0`
- Production branch: `main`
- Ignored Build Step: Vercel's “only build if there are changes in a folder” filter for `website`, evaluated against the Git diff.

Use Vercel project settings first. Add `vercel.json` only if a verified production requirement cannot be represented there and the repository change is reviewed separately.

Hextra is a pinned Hugo Module. Its resolved source is committed under `website/_vendor/` so the Vercel Hugo build does not require a Go binary to download modules.

The repository is not an npm/yarn/pnpm/Bun workspace, so the automatic unaffected-project feature cannot reliably classify non-website changes. The explicit Git-diff filter is therefore required. It may leave a cancelled deployment record for unrelated pushes, but does not run a website build or update the production alias.

## URL and indexing contract

- Production builds emit `https://pulsardesk.vercel.app/` in canonical, social, feed, sitemap, and JSON-LD URLs.
- Preview deployments use their preview origin (or are protected and non-indexable), without advertising production canonical URLs incorrectly.
- Repository metadata changes only after the production URL is reachable and validated.

## Validation flow

1. Build locally with the candidate final URL and run `scripts/check-website.py` against the output.
2. Create the `pulsardesk` project, connect the GitHub repository, configure the root directory and website-only Git filter, then deploy it.
3. Inspect both localized live pages, theme changes, responsive media, navigation, overflow, accessibility, and console output.
4. Fetch and validate robots, sitemap, RSS, social metadata, and JSON-LD from the public origin.
5. Update the repository base URL and homepage metadata, then redeploy and repeat validation.

## Rollback

- Keep the last known-good Vercel deployment available for instant rollback.
- Revert repository metadata if the final domain changes or live SEO validation fails.
- Do not expose a failed preview as the production alias.
