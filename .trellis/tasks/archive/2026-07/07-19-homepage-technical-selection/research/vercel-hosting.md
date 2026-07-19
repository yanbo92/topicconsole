# Planned Vercel hosting

Research/decision date: 2026-07-19

## Status

- Hosting direction selected by the user: **Vercel**.
- Candidate production URL: `https://pulsardesk.vercel.app/`.
- The Vercel project name and generated production URL are not confirmed yet.
- No Vercel deployment has been created or run.

## Intended project settings

Configure these in the Vercel project dashboard after the project name and URL are confirmed:

| Setting | Value |
|---|---|
| Root Directory | `website` |
| Build Command | `hugo --gc --minify --baseURL https://pulsardesk.vercel.app/` |
| Output Directory | `public` |
| Environment variable | `HUGO_VERSION=0.164.0` |

The build command's base URL must be updated if Vercel assigns a different production domain or a custom domain is selected.

## Repository policy before activation

- Do not add `vercel.json` initially; use Vercel project settings.
- Keep `website/hugo.yaml` at the explicit non-production placeholder `https://example.invalid/` until the production URL is confirmed.
- Do not claim that hosting, DNS, or repository homepage metadata has been configured.
- Keep previews non-indexable through Vercel protection or an environment-specific `noindex` policy.
- Continue validating production-like output locally with an explicit base URL through `make website-check`.

## Activation checklist

1. Create the Vercel project and select this repository.
2. Confirm the project name and generated production URL.
3. Apply the root, build, output, and Hugo-version settings above.
4. Build once and run the generated-output SEO verifier against the production artifact.
5. Confirm canonical, `hreflang`, sitemap, robots, RSS, OG/Twitter, and JSON-LD URLs use the real production domain.
6. Only then replace the placeholder `baseURL` and update repository homepage metadata.
