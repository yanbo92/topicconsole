# PulsarDesk website deployment

## Goal

Deploy the completed bilingual Hugo website to Vercel, confirm its production URL, and verify that the live artifact preserves the local build's SEO, localization, accessibility, and theme contracts.

## Background

- Website coding is complete under `.trellis/tasks/07-19-homepage-technical-selection`.
- The source remains host-neutral and builds from `website/`.
- Vercel is the planned host; the required production URL is `https://pulsardesk.vercel.app/`.
- Hugo Extended is pinned to `0.164.0`; Hextra is pinned through `website/go.mod`.

## Requirements

### R1. Confirm the production identity

- Confirm the Vercel project name and final production URL before changing canonical metadata.
- Keep the candidate URL provisional until it is reachable and verified.

### R2. Configure Vercel

- Create the Vercel project as `pulsardesk` and attach `pulsardesk.vercel.app` as its production domain.
- Connect the project to `yanbo92/pulsardesk` on GitHub, with `main` as the production branch.
- Use root directory `website` and output directory `public`.
- Build with Hugo Extended `0.164.0` and an explicit final production `baseURL`.
- Prefer Vercel project settings; add repository deployment configuration only if a concrete requirement cannot be expressed safely in project settings.
- Do not build or upload Wails application binaries.

### R2.1 Deploy only website changes

- A push that changes `website/**` must create a Vercel deployment: Preview for non-`main` branches and Production for `main`.
- A push with no changes under `website/**` must skip the website build. Configure Vercel's Git deployment filtering explicitly because this repository is not a JavaScript workspace monorepo, so Vercel's affected-project detection would treat unrelated repository changes as global.

### R3. Protect previews

- Keep preview deployments non-indexable through Vercel protection or an environment-specific `noindex` policy.
- Ensure previews do not advertise production canonical URLs incorrectly.

### R4. Validate production output

- Verify English `/` and Simplified Chinese `/zh-cn/` pages, reciprocal language links, navigation, theme switching, and responsive light/dark product screenshots.
- Verify canonical, `hreflang`, `x-default`, sitemap, robots, RSS, Open Graph, Twitter, and `SoftwareApplication` JSON-LD URLs against the real domain.
- Verify no credential, private endpoint, or sensitive data is present.
- Check live light/dark contrast and create a focused coding follow-up only if a blocking defect is found.

### R5. Finalize repository metadata

- Replace the placeholder Hugo `baseURL` only after the production URL is confirmed.
- Update the GitHub repository homepage only after the live site passes validation.
- Document the final deployment command and ownership without storing credentials in the repository.

## Acceptance Criteria

- [ ] The Vercel project name and production URL are confirmed.
- [ ] The project is connected to `yanbo92/pulsardesk`, with `main` as the production branch.
- [ ] The production build uses `website`, `public`, Hugo Extended `0.164.0`, and the confirmed public base URL.
- [ ] Git pushes that change `website/**` deploy automatically; pushes without such changes skip the website build.
- [ ] Preview deployments are protected from indexing.
- [ ] Both localized production pages and theme-specific hero images load correctly.
- [ ] Canonical, multilingual, feed, sitemap, robots, social, and JSON-LD metadata use the confirmed domain.
- [ ] The live site has no blocking console, asset, overflow, navigation, theme, or accessibility defect.
- [ ] Repository `baseURL` and homepage metadata are updated only after live verification.
- [ ] No deployment credential or secret is committed.

## Out of Scope

- Redesigning homepage content or application UI.
- Publishing application binaries or changing the desktop release workflow.
- Adding analytics, authentication, a CMS, or unrelated hosting services.

## Assumption

`main` deployments update `https://pulsardesk.vercel.app/`; pushes to other branches create previews rather than replacing production.
