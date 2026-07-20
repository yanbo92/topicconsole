# PulsarDesk website deployment implementation plan

## 1. Confirm deployment identity

- [x] Create the Vercel project as `pulsardesk` and confirm `https://pulsardesk.vercel.app/` is assigned.
- [x] Record the exact production origin, including trailing-slash convention: `https://pulsardesk.vercel.app/`.

## 2. Preflight the production build

- [x] Build locally with the confirmed origin through `WEBSITE_BASE_URL`.
- [x] Run `make website-check` against that origin.
- [ ] Inspect generated canonical, language, social, sitemap, robots, RSS, and JSON-LD URLs.

## 3. Configure and deploy Vercel

- [x] Connect the project to `yanbo92/pulsardesk`, set `main` as the production branch, and configure root `website`, output `public`, Hugo `0.164.0`, and the production build command.
- [x] Configure Vercel's Git-diff folder filter so only changes in `website/**` issue a website build; the configured command runs from `website/` as `git diff HEAD^ HEAD --quiet -- .`.
- [x] Vendor the pinned Hextra Hugo Module under `website/_vendor/`; Vercel's Hugo image does not include Go for downloading Hugo Modules.
- [ ] Protect or mark preview deployments as non-indexable.
- [ ] Deploy without adding provider credentials to the repository. Blocked pending Vercel account GitHub Login Connection: private-repository deployments currently reject the commit author `yanbo92@139.com` as unassociated.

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
