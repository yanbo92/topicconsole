# PulsarDesk website deployment implementation plan

## 1. Confirm deployment identity

- [ ] Confirm the Vercel project name and whether the generated domain or a custom domain is final.
- [ ] Record the exact production origin, including trailing-slash convention.

## 2. Preflight the production build

- [ ] Build locally with the confirmed origin through `WEBSITE_BASE_URL`.
- [ ] Run `make website-check` against that origin.
- [ ] Inspect generated canonical, language, social, sitemap, robots, RSS, and JSON-LD URLs.

## 3. Configure and deploy Vercel

- [ ] Configure root `website`, output `public`, Hugo `0.164.0`, and the production build command.
- [ ] Protect or mark preview deployments as non-indexable.
- [ ] Deploy without adding provider credentials to the repository.

## 4. Validate the live site

- [ ] Verify English and Chinese pages, navigation, downloads, language switching, theme switching, and responsive light/dark hero media.
- [ ] Check console errors, missing assets, horizontal overflow, focus visibility, and live color contrast.
- [ ] Validate all SEO and discovery endpoints against the confirmed origin.

## 5. Finalize repository metadata

- [ ] Replace the placeholder Hugo base URL only after production verification.
- [ ] Update the GitHub repository homepage to the verified live URL.
- [ ] Redeploy and repeat the live validation set.

## 6. Finish

- [ ] Record final project settings and validation evidence without secrets.
- [ ] Run repository checks, commit the scoped deployment metadata changes, and archive this task.
