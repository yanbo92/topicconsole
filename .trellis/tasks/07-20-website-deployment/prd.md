# PulsarDesk website deployment

## Goal

Deploy the completed bilingual Hugo website to Vercel, confirm its production URL, and verify that the live artifact preserves the local build's SEO, localization, accessibility, and theme contracts.

## Background

- Website coding is complete under `.trellis/tasks/07-19-homepage-technical-selection`.
- The source remains host-neutral and builds from `website/`.
- Vercel is the planned host; `https://pulsardesk.vercel.app/` is provisional until the created project confirms the real domain.
- Hugo Extended is pinned to `0.164.0`; Hextra is pinned through `website/go.mod`.

## Requirements

### R1. Confirm the production identity

- Confirm the Vercel project name and final production URL before changing canonical metadata.
- Keep the candidate URL provisional until it is reachable and verified.

### R2. Configure Vercel

- Use root directory `website` and output directory `public`.
- Build with Hugo Extended `0.164.0` and an explicit final production `baseURL`.
- Prefer Vercel project settings; add repository deployment configuration only if a concrete requirement cannot be expressed safely in project settings.
- Do not build or upload Wails application binaries.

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
- [ ] The production build uses `website`, `public`, Hugo Extended `0.164.0`, and the confirmed public base URL.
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

## Remaining Decision

- Confirm whether the generated Vercel domain is the final public URL or whether a custom domain will be attached before repository metadata is updated.
