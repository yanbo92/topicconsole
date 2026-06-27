# Profileless Workspace

## Status

- Completed and archived.
- Closeout validation: `make frontend-build`, `make harness-check`.
- Browser-driven shell/settings smoke automation remains tracked by the active quality-hardening plan.

## Goal

- Remove the product concept of "switching profiles" from the main workspace UI.
- Keep `profileId` as explicit resource/session ownership metadata, not as a global frontend mode the user must enter.
- Allow dashboard, stream, and search workspaces from different profiles to coexist in one tab strip and stay active concurrently.
- Preserve the current backend data model, credential persistence behavior, Wails bindings, `.pulsardesk.json` path precedence, and file shape unless implementation exposes a concrete backend gap.

Success means:

- The main shell no longer asks the user to switch profiles before browsing another cluster.
- Sidebar browsing, dashboard tabs, stream sessions, and search sessions all carry their own `profileId`.
- Selecting a workspace tab focuses that workspace directly; it does not first restore a profile-scoped tab set.
- Cross-profile sessions keep running while the user browses other profiles.
- Any remaining backend `ActiveProfileID` state becomes a persistence/default concern only, not a workspace-scoping mechanism.

## Scope

- Frontend shell and navigation:
  - `frontend/src/pages/main/ui/MainPage.tsx`
  - `frontend/src/widgets/sidebar/ui/Sidebar.tsx`
  - `frontend/src/widgets/sidebar/ui/ResourceTree.tsx`
  - `frontend/src/widgets/stream-pane/ui/SessionTabBar.tsx`
  - `frontend/src/widgets/broker-dashboard/ui/BrokerDashboard.tsx`
- Frontend profile and workspace state:
  - `frontend/src/entities/profile/model/store.ts`
  - `frontend/src/entities/session/model/store.ts`
  - `frontend/src/entities/search/model/store.ts`
- Supporting copy/docs:
  - `frontend/src/shared/lib/i18n.tsx`
  - `docs/FRONTEND.md`
  - `docs/PRODUCT_SENSE.md`
  - Any completed or active plan whose stated invariant would become false
- Explicitly out of scope for the first pass:
  - Changing the backend `Profile` persistence model
  - Flattening profiles out of settings import/export
  - Merging multiple topics or clusters into one backend stream/search session
  - Replacing explicit `profileId` RPC parameters with implicit globals

## Current Problem

- The current shell still treats `activeProfileId` as the main workspace boundary.
- `ResourceTree` calls `SwitchProfile(profileId)` before browsing another profile.
- `MainPage` filters dashboard, stream, and search tabs down to the current `activeProfileId`.
- `SessionTabBar` already has enough metadata to show global tabs, but the parent passes only the active profile's items.
- This creates mode confusion: the user is forced to think "which profile am I in?" before they can think "which workspace do I want?"

That model conflicts with the intended user experience:

- Profiles are saved connection contexts.
- Workspaces are the user-facing units of activity.
- A workspace should be identified by its own `profileId`, not hidden behind one global shell mode.

## Design

### 1. Keep profile identity, remove profile mode

Do not delete `profileId` from frontend models. Instead, remove the idea that exactly one profile owns the main shell at a time.

The durable invariants become:

- Every dashboard tab is keyed by `profileId + tenant + namespace`.
- Every stream session keeps its existing `profileId`.
- Every search session keeps its existing `profileId`.
- The shell owns one global `activeWorkspace`, not one `activeWorkspace` per profile.

`activeProfileId` may still exist in storage as "last used profile" or "default profile for first open", but it must stop deciding which workspace tabs are visible.

### 2. Make the tab strip global

The workspace tab strip should render all open dashboard, stream, and search workspaces together.

Required behavior:

- Do not filter tabs by `activeProfileId`.
- Show the profile identity directly in tab chrome when needed, not only in tooltips.
- Selecting a tab makes that workspace active immediately.
- Closing a tab only closes that workspace; it does not affect unrelated tabs from the same profile.

Recommended presentation:

- Dashboard tab label: `<profileName> / <tenant>/<namespace>`
- Stream tab label: `<profileName> / <topic>`
- Search tab label: `<profileName> / <topic> / search`

If the tab text is too wide, truncate the topic/namespace portion first; do not hide the profile name completely. The problem to solve is ambiguity, not raw string length.

### 3. Make the sidebar a multi-profile browser

The sidebar should browse saved profiles without changing a global runtime mode.

Required behavior:

- Expanding a profile loads its tenants with `ListTenants(profileId)`.
- Expanding a tenant loads namespaces with `ListNamespaces(profileId, tenant)`.
- Selecting a namespace opens or focuses the dashboard tab for that exact `profileId + tenant + namespace`.
- Browsing another profile must not call `SwitchProfile`.

Selection rules:

- The highlighted namespace in the tree should reflect the active dashboard tab when the active workspace is a dashboard.
- If the active workspace is a stream or search tab, the sidebar may either:
  - highlight nothing in the namespace tree, or
  - highlight the dashboard tab most recently associated with the same profile.

For the first implementation, "highlight nothing unless a dashboard tab is active" is simpler and less misleading.

### 4. Let workspace selection drive visible context

Once the shell is profileless, the active tab becomes the only authoritative context for the main content area.

Behavior by workspace type:

- Active dashboard tab:
  - Render `BrokerDashboard` with that tab's `profileId`, `profileName`, `tenant`, and `namespace`.
- Active stream session:
  - Render `StreamPane` for that session ID and show `SubscriptionPanel` for that session only.
- Active search session:
  - Render `StreamPane` in search mode for that search ID.

The shell should not attempt to "restore the current profile's last workspace" after a profile change, because profile change is no longer a first-class action.

### 5. Stop calling `SwitchProfile` from main-shell navigation

For the first implementation, `SwitchProfile` should become unreachable from:

- sidebar profile selection
- namespace selection
- tab selection
- top-shell switching UI

This is the critical product change. As long as main-shell navigation still calls `SwitchProfile`, the app still behaves like a profile mode UI.

`SwitchProfile` may remain in the backend and in settings-oriented flows where the app still needs a stored default or credential-affinity update. That is acceptable as an implementation detail, not as a primary user interaction.

### 6. Reframe active-profile persistence

There are two distinct concerns today that are conflated under `activeProfileId`:

1. Which profile should the app default to when it starts?
2. Which workspace should the user see right now?

The design separates them:

- Startup default:
  - Keep a persisted profile hint if it is still useful for initial expansion, initial dashboard creation, or settings defaults.
- Runtime navigation:
  - Use `activeWorkspace`, never `activeProfileId`, as the source of truth for visible content.

This means `useProfileStore` should eventually stop exposing `activeProfileId` as the shell's primary selector. A later cleanup can rename it to something more honest, such as `lastUsedProfileId` or `defaultProfileId`.

### 7. Preserve concurrent session semantics

The repo already proved that sessions from different profiles can coexist when started through APIs that accept explicit `profileId`.

This design keeps that rule:

- Never infer a session's cluster from global frontend state.
- Never stop all sessions just because the user browsed another profile in the sidebar.
- Continue treating one stream/search tab as one backend session with one `profileId`.

## Implementation Path

1. Remove profile-scoped tab filtering in `MainPage`.
   - Introduce one global `activeWorkspace`.
   - Stop storing `activeWorkspaceByProfile`.
   - Verify: `make frontend-build`

2. Turn `SessionTabBar` into a truly global workspace strip.
   - Render all dashboard tabs, stream sessions, and search sessions together.
   - Surface profile identity directly in visible labels.
   - Verify: `make frontend-build`

3. Remove `SwitchProfile` from `ResourceTree` browsing.
   - Load tenants/namespaces via explicit `profileId`.
   - Open dashboard tabs directly from namespace selection.
   - Verify: manual browser smoke of browsing two profiles without stopping existing sessions

4. Rework sidebar selection/highlight rules around `activeWorkspace`.
   - Dashboard tab active: matching namespace highlighted.
   - Stream/search active: no misleading namespace highlight.
   - Verify: manual browser smoke

5. Trim main-shell dependence on `useProfileStore().activeProfileId`.
   - Keep only the minimum startup/default behavior still needed.
   - Remove or downgrade UI that implies the user is "switching profiles".
   - Verify: `make frontend-build`

6. Update docs and copy.
   - Rewrite `docs/FRONTEND.md` shell-navigation and discovery sections.
   - Rewrite any product copy that describes profile switching as a normal user job.
   - Verify: `make harness-check`

## Decisions

- **Keep backend profile persistence unchanged in the first pass.** The user asked to remove profile switching as a product behavior, not to rewrite storage and credential persistence semantics.
- **Keep explicit `profileId` parameters everywhere.** That is the mechanism that makes cross-profile concurrency reliable.
- **Prefer global workspaces over per-profile workspace restoration.** The old model optimizes for returning to a profile-local tab set; the new model optimizes for direct workspace access.
- **Do not invent a multi-cluster "super dashboard".** Each dashboard tab still belongs to exactly one `profileId + tenant + namespace`.
- **Avoid hidden context switching.** If selecting a tab needs sidebar context to update, update it as a consequence of the active workspace, not by silently entering a profile mode.

## Risks

- Some existing flows may still assume `activeProfileId` is always non-null in the main shell.
- Tab labels may become visually noisy once profile names are always visible.
- Settings and credential-management flows may still use backend active-profile state in ways that are harmless but conceptually inconsistent.
- Existing docs currently describe profile switching as an intended interaction, so partial implementation would leave the repo internally contradictory.

## Open Questions

- Should the sidebar show profile names inline on every namespace row once multiple profiles are expanded, or is the enclosing tree level sufficient?
- Should selecting a stream/search tab auto-expand its owning profile in the sidebar, or should sidebar expansion remain user-controlled?
- Should the shell create an initial dashboard tab automatically on startup, or start with no workspace until the user selects a namespace?
- After the main-shell migration lands, should `ActiveProfileID` be renamed in persistence to reduce future confusion, or is that churn not worth it?
