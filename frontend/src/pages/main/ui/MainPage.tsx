import { useCallback, useEffect, useMemo, useState } from 'react'
import { ProfileBar } from '@widgets/profile-bar'
import { Sidebar } from '@widgets/sidebar'
import { StreamEventBridge, StreamPane, SessionTabBar } from '@widgets/stream-pane'
import type { ActiveWorkspaceRef, DashboardWorkspaceTab } from '@widgets/stream-pane'
import { SubscriptionPanel } from '@widgets/subscription-panel'
import { BrokerDashboard } from '@widgets/broker-dashboard'
import { SettingsPage } from '@pages/settings'
import { Button } from '@/shared/ui/button'
import { useProfileStore } from '@entities/profile'
import { useSessionStore } from '@entities/session'
import { useSearchStore } from '@entities/search'
import { SearchEventBridge } from '@features/topic-search'
import { useI18n } from '@/shared/lib/i18n'

const dashboardTabId = (profileId: string, tenant: string, namespace: string) =>
  `${profileId}\u0000${tenant}\u0000${namespace}`

export function MainPage() {
  const { t } = useI18n()
  const [view, setView] = useState<'main' | 'settings'>('main')
  const profiles = useProfileStore((s) => s.profiles)
  const activeProfileId = useProfileStore((s) => s.activeProfileId)
  const isLoading = useProfileStore((s) => s.isLoading)
  const [dashboardTabs, setDashboardTabs] = useState<Record<string, DashboardWorkspaceTab>>({})
  const [activeWorkspaceByProfile, setActiveWorkspaceByProfile] = useState<
    Record<string, ActiveWorkspaceRef | null>
  >({})

  const activeProfile = useMemo(
    () => profiles.find((x) => x.id === activeProfileId) ?? null,
    [profiles, activeProfileId],
  )

  const sessions = useSessionStore((s) => s.sessions)
  const activeSessionId = useSessionStore((s) => s.activeSessionId)
  const setActiveSessionId = useSessionStore((s) => s.setActiveSessionId)
  const searchSessions = useSearchStore((s) => s.sessions)
  const activeSearchId = useSearchStore((s) => s.activeSearchId)
  const setActiveSearchId = useSearchStore((s) => s.setActiveSearchId)

  const visibleDashboardTabs = useMemo(
    () => Object.values(dashboardTabs).filter((tab) => tab.profileId === activeProfileId),
    [activeProfileId, dashboardTabs],
  )
  const visibleStreamSessions = useMemo(
    () => Object.values(sessions).filter((session) => session.profileId === activeProfileId),
    [activeProfileId, sessions],
  )
  const visibleSearchSessions = useMemo(
    () => Object.values(searchSessions).filter((session) => session.profileId === activeProfileId),
    [activeProfileId, searchSessions],
  )

  const rememberActiveWorkspace = useCallback((profileId: string, workspace: ActiveWorkspaceRef | null) => {
    setActiveWorkspaceByProfile((prev) => {
      const current = prev[profileId] ?? null
      if (current?.kind === workspace?.kind && current?.id === workspace?.id) return prev
      return { ...prev, [profileId]: workspace }
    })
  }, [])

  useEffect(() => {
    const session = activeSessionId ? sessions[activeSessionId] : null
    if (!session) return
    rememberActiveWorkspace(session.profileId, { kind: 'stream', id: session.id })
  }, [activeSessionId, rememberActiveWorkspace, sessions])

  useEffect(() => {
    const session = activeSearchId ? searchSessions[activeSearchId] : null
    if (!session) return
    rememberActiveWorkspace(session.profileId, { kind: 'search', id: session.id })
  }, [activeSearchId, rememberActiveWorkspace, searchSessions])

  const storedActiveWorkspace = activeProfileId
    ? activeWorkspaceByProfile[activeProfileId] ?? null
    : null

  const activeWorkspace = useMemo<ActiveWorkspaceRef | null>(() => {
    if (!activeProfileId) return null

    if (storedActiveWorkspace?.kind === 'dashboard') {
      const tab = dashboardTabs[storedActiveWorkspace.id]
      if (tab?.profileId === activeProfileId) return storedActiveWorkspace
    }
    if (storedActiveWorkspace?.kind === 'stream') {
      const session = sessions[storedActiveWorkspace.id]
      if (session?.profileId === activeProfileId) return storedActiveWorkspace
    }
    if (storedActiveWorkspace?.kind === 'search') {
      const session = searchSessions[storedActiveWorkspace.id]
      if (session?.profileId === activeProfileId) return storedActiveWorkspace
    }

    const dashboard = visibleDashboardTabs[0]
    if (dashboard) return { kind: 'dashboard', id: dashboard.id }

    const stream = visibleStreamSessions[0]
    if (stream) return { kind: 'stream', id: stream.id }

    const search = visibleSearchSessions[0]
    if (search) return { kind: 'search', id: search.id }

    return null
  }, [
    activeProfileId,
    dashboardTabs,
    searchSessions,
    sessions,
    storedActiveWorkspace,
    visibleDashboardTabs,
    visibleSearchSessions,
    visibleStreamSessions,
  ])

  const activeDashboardTab =
    activeWorkspace?.kind === 'dashboard' ? dashboardTabs[activeWorkspace.id] ?? null : null
  const activeStreamSession =
    activeWorkspace?.kind === 'stream' ? sessions[activeWorkspace.id] ?? null : null
  const activeSearchSession =
    activeWorkspace?.kind === 'search' ? searchSessions[activeWorkspace.id] ?? null : null

  const hasWorkspaceTabs =
    visibleDashboardTabs.length > 0 ||
    visibleStreamSessions.length > 0 ||
    visibleSearchSessions.length > 0

  useEffect(() => {
    if (!activeProfileId) {
      if (activeSessionId !== null) setActiveSessionId(null)
      if (activeSearchId !== null) setActiveSearchId(null)
      return
    }

    if (activeWorkspace?.kind === 'stream') {
      if (activeSessionId !== activeWorkspace.id) setActiveSessionId(activeWorkspace.id)
      if (activeSearchId !== null) setActiveSearchId(null)
      return
    }

    if (activeWorkspace?.kind === 'search') {
      if (activeSearchId !== activeWorkspace.id) setActiveSearchId(activeWorkspace.id)
      if (activeSessionId !== null) setActiveSessionId(null)
      return
    }

    if (activeSessionId !== null) setActiveSessionId(null)
    if (activeSearchId !== null) setActiveSearchId(null)
  }, [
    activeProfileId,
    activeSearchId,
    activeSessionId,
    activeWorkspace,
    setActiveSearchId,
    setActiveSessionId,
  ])

  const openDashboardTab = useCallback((profileId: string, tenant: string, namespace: string) => {
    const profile = profiles.find((x) => x.id === profileId)
    const id = dashboardTabId(profileId, tenant, namespace)
    setDashboardTabs((prev) => {
      if (prev[id]) return prev
      return {
        ...prev,
        [id]: {
          id,
          profileId,
          profileName: profile?.name ?? profileId,
          tenant,
          namespace,
        },
      }
    })
    rememberActiveWorkspace(profileId, { kind: 'dashboard', id })
    setActiveSessionId(null)
    setActiveSearchId(null)
  }, [profiles, rememberActiveWorkspace, setActiveSearchId, setActiveSessionId])

  const closeDashboardTab = useCallback((tab: DashboardWorkspaceTab) => {
    setDashboardTabs((prev) => {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { [tab.id]: _removed, ...rest } = prev
      return rest
    })
    setActiveWorkspaceByProfile((prev) => {
      const current = prev[tab.profileId]
      if (current?.kind !== 'dashboard' || current.id !== tab.id) return prev
      return { ...prev, [tab.profileId]: null }
    })
  }, [])

  if (view === 'settings') {
    return <SettingsPage onBack={() => setView('main')} />
  }

  return (
    <div className="flex h-full flex-col">
      <ProfileBar onSettingsClick={() => setView('settings')} />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar
          selectedTenant={activeDashboardTab?.tenant ?? null}
          selectedNamespace={activeDashboardTab?.namespace ?? null}
          onNamespaceSelect={openDashboardTab}
          onSettingsClick={() => setView('settings')}
        />
        <main className="flex flex-1 flex-col overflow-hidden">
          {!isLoading && profiles.length === 0 ? (
            <div className="flex h-full items-center justify-center">
              <div className="space-y-3 text-center">
                <p className="text-sm text-muted-foreground">
                  {t('No configs yet. Add one to connect to a Pulsar cluster.')}
                </p>
                <Button onClick={() => setView('settings')}>{t('Get Started')}</Button>
              </div>
            </div>
          ) : activeProfile ? (
            <div className="flex flex-1 flex-col overflow-hidden">
              <StreamEventBridge />
              <SearchEventBridge />

              {hasWorkspaceTabs && (
                <SessionTabBar
                  profileId={activeProfile.id}
                  dashboardTabs={visibleDashboardTabs}
                  activeWorkspace={activeWorkspace}
                  onDashboardSelect={(tab) => {
                    rememberActiveWorkspace(tab.profileId, { kind: 'dashboard', id: tab.id })
                    setActiveSessionId(null)
                    setActiveSearchId(null)
                  }}
                  onDashboardClose={closeDashboardTab}
                  onWorkspaceSelect={(workspace, profileId) => {
                    rememberActiveWorkspace(profileId, workspace)
                  }}
                  onWorkspaceClose={(workspace, profileId) => {
                    const current = activeWorkspaceByProfile[profileId]
                    if (current?.kind === workspace.kind && current.id === workspace.id) {
                      rememberActiveWorkspace(profileId, null)
                    }
                  }}
                />
              )}

              {activeDashboardTab ? (
                <div className="flex flex-1 min-h-0 flex-col overflow-hidden">
                  <BrokerDashboard
                    profileId={activeDashboardTab.profileId}
                    profileName={activeDashboardTab.profileName}
                    selectedTenant={activeDashboardTab.tenant}
                    selectedNamespace={activeDashboardTab.namespace}
                  />
                </div>
              ) : activeStreamSession || activeSearchSession ? (
                <div className="flex flex-1 flex-col min-h-0 overflow-hidden">
                  <StreamPane
                    sessionId={activeStreamSession?.id ?? null}
                    searchId={activeSearchSession?.id ?? null}
                  />
                  {activeStreamSession && <SubscriptionPanel />}
                </div>
              ) : (
                <div className="flex h-full items-center justify-center">
                  <p className="text-sm text-muted-foreground">
                    {t('Select a namespace from the left sidebar to open a dashboard.')}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="flex h-full items-center justify-center">
              <p className="text-sm text-muted-foreground">
                {t('Select a config from the left sidebar to get started.')}
              </p>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
