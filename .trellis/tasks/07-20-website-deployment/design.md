# PulsarDesk website deployment design

## Boundary

Vercel hosts only the static Hugo output from `website/public/`. The desktop application build, GitHub Releases, and Wails frontend remain independent.

## Planned project settings

- Root Directory: `website`
- Build Command: `hugo --gc --minify --baseURL <confirmed-production-url>/`
- Output Directory: `public`
- Environment Variable: `HUGO_VERSION=0.164.0`

Use Vercel project settings first. Add `vercel.json` only if a verified production requirement cannot be represented there and the repository change is reviewed separately.

## URL and indexing contract

- Production builds emit the confirmed public origin in canonical, social, feed, sitemap, and JSON-LD URLs.
- Preview deployments remain protected or emit `noindex` without changing the production contract.
- Repository metadata changes only after the production URL is reachable and validated.

## Validation flow

1. Build locally with the candidate final URL and run `scripts/check-website.py` against the output.
2. Configure and deploy the Vercel project.
3. Inspect both localized live pages, theme changes, responsive media, navigation, overflow, accessibility, and console output.
4. Fetch and validate robots, sitemap, RSS, social metadata, and JSON-LD from the public origin.
5. Update the repository base URL and homepage metadata, then redeploy and repeat validation.

## Rollback

- Keep the last known-good Vercel deployment available for instant rollback.
- Revert repository metadata if the final domain changes or live SEO validation fails.
- Do not expose a failed preview as the production alias.
