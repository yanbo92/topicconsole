# PulsarDesk website deployment implementation plan

## 1. Confirm deployment identity

- [x] Create the Vercel project as `pulsardesk` and confirm `https://pulsardesk.vercel.app/` is assigned.
- [x] Record the exact production origin, including trailing-slash convention: `https://pulsardesk.vercel.app/`.

## 2. Preflight the production build

- [x] Build locally with the confirmed origin through `WEBSITE_BASE_URL`.
- [x] Run `make website-check` against that origin.
- [x] Inspect generated canonical, language, social, sitemap, robots, RSS, and JSON-LD URLs against `https://pulsardesk.vercel.app/`.

## 3. Configure and deploy Vercel

- [x] Connect the project to `yanbo92/pulsardesk`, set `main` as the production branch, and configure root `website`, output `public`, Hugo `0.164.0`, and the production build command.
- [x] Configure Vercel's Git-diff folder filter so only changes in `website/**` issue a website build; the configured command runs from `website/` as `git diff HEAD^ HEAD --quiet -- .`.
- [x] Vendor the pinned Hextra Hugo Module under `website/_vendor/`; Vercel's Hugo image does not include Go for downloading Hugo Modules.
- [x] Keep previews protected with the project's SSO protection policy; the public production domain remains accessible.
- [x] Deploy without adding provider credentials to the repository. The Vercel GitHub Login Connection now recognizes commit author `yanbo92@139.com`.

## 4. Validate the live site

- [x] Verify the English and Chinese page responses, localized hero media asset, and language metadata. Interactive browser-only checks (theme switching, responsive layout, console and focus state) were not available in this environment.
- [x] Check live HTML and static-resource responses for missing assets; interactive visual checks are documented above as unavailable.
- [x] Validate all SEO and discovery endpoints against the confirmed origin.

## 5. Finalize repository metadata

- [x] Replace the placeholder Hugo base URL after production verification.
- [x] Update the GitHub repository homepage to the verified live URL.
- [x] Redeploy from the Git-connected `main` branch and repeat the live validation set.

## 6. Finish

- [x] Record final project settings and validation evidence without secrets.
- [x] Run website checks and commit the scoped deployment changes.
