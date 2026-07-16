# Flatten Broker UI

## Goal

- Present and manage brokers as one flat list. The "profile" grouping layer disappears from the UI entirely.
- Backend data model, credential persistence, Wails bindings, and `profiles.json` stay unchanged.

## Scope

- Frontend only:
  - `frontend/src/entities/profile/model/store.ts` — derive a flat broker list, each entry carrying its `profileId`; add `activeBrokerId` selection state.
  - `frontend/src/pages/settings/ui/SettingsPage.tsx` — collapse two-layer profile→broker cards into a single broker list.
  - `frontend/src/widgets/sidebar/ui/Sidebar.tsx` — list brokers across all profiles flatly.
  - `frontend/src/widgets/profile-bar/`, `frontend/src/features/profile-switcher/` — remove profile switching UI; migrate ⌘K.
  - `frontend/src/pages/main/ui/MainPage.tsx` — empty state and active-broker selection.
  - `frontend/src/shared/lib/i18n.tsx` — profile wording.
- Explicitly out of scope: `internal/`, `app.go`, credential persistence, Wails bindings, `profiles.json` format.

## Decisions

- **Path C: hide the profile layer in the UI only.** Backend keeps `Profile{brokers:[]Broker}`, all credential persistence, all Wails `profileID` params, and the `profiles.json` shape. Chosen over flattening the backend because the user goal is "stop being bothered by profiles", and this avoids rewriting store/credential persistence/bindings while leaving the `SwitchProfile`-backed cleanup of `DeleteBroker`/`UpdateBroker` intact.
- **No compatibility constraint.** No old users or stored configs to preserve; migration code is explicitly not required. Mostly moot under Path C since the backend is untouched, but recorded so future readers do not add migration debt.
- **Switching brokers does not call `SwitchProfile`.** Selecting a broker is a frontend-only `activeBrokerId` change. Safe because backend runtime never reads active profile — every method takes an explicit `profileID` (`app.go` `findBroker`). This keeps multiple brokers usable in parallel. `SwitchProfile` stays as a backend method, just unreached from the UI.
- **All brokers live under one implicit `Default` profile (choice b).** First load creates a profile named `Default` if none exists; every new broker is added to it. Deleting a broker uses `DeleteBroker`, which already clears that broker's credentials. Chosen over one-hidden-profile-per-broker (choice a) because it keeps the backend's multi-broker model honest, keeps active state self-consistent, yields a readable export file, and needs no broker↔profile mapping in the frontend.
- **⌘K is migrated, not silently dropped.** It currently lives in `ProfileSwitcher`; it becomes a broker quick-switcher or is explicitly removed.

## Steps

1. Store: add a derived flat broker list (`allBrokers = profiles.flatMap(...)`, each entry carrying `profileId`); add `activeBrokerId` state and `setActiveBroker`. Keep `profiles`/`upsertProfile` for RPC writes.
   - Verify: `make frontend-build`
   - Commit: `refactor(frontend): derive flat broker list in store`

2. Default-profile bootstrap: on first load, if `ListProfiles()` is empty, `CreateProfile("Default")`.
   - Verify: manual — fresh state shows one `Default` profile.
   - Commit: `feat(frontend): bootstrap default profile`

3. Sidebar: render `allBrokers` flatly; selecting a broker sets `activeBrokerId` (no `SwitchProfile`).
   - Verify: manual — brokers from any profile appear in one list; switching does not kill running sessions.
   - Commit: `refactor(frontend): flat broker sidebar`

4. SettingsPage: collapse the two-layer profile cards into a single broker list (New Broker / edit / delete all via the `Default` profile id). Remove the "New Profile" affordance from the UI.
   - Verify: `make frontend-build`; manual — add/edit/delete broker works.
   - Commit: `refactor(frontend): flat broker settings list`

5. Remove profile-switching UI: delete/repurpose `ProfileSwitcher` and `ProfileBar`'s switcher; migrate ⌘K to a broker quick-switcher (or remove).
   - Verify: `make frontend-build`; manual — ⌘K still does something useful.
   - Commit: `refactor(frontend): replace profile switcher with broker switcher`

6. MainPage: empty state keys off `allBrokers.length === 0`; `activeBroker` selection drives the dashboard.
   - Verify: manual — empty state and broker selection correct.
   - Commit: `refactor(frontend): main page uses active broker`

7. i18n: remove or reword profile-only strings; confirm no stray user-facing "profile" remains.
   - Verify: `grep -rin profile frontend/src/shared/lib/i18n.tsx` shows only intended entries.
   - Commit: `chore(frontend): drop profile wording`

8. Docs sync: update README "Profile system" section, ARCHITECTURE profile/broker description, and any doc that states the two-layer model as fact, to describe the flat broker UI (backend model unchanged).
   - Verify: `make harness-check`
   - Commit: `docs(frontend): describe flat broker ui`

## Open Questions

- ⌘K final form: broker quick-switcher vs removal. (Lean: quick-switcher.)
- Whether to mark `SwitchProfile`/`SetActive` deprecated in the backend, or leave them silent. (Lean: leave, zero-cost.)
- Whether the `Default` profile name is localized or a fixed identifier. (Lean: fixed `Default`, so export files stay stable.)
