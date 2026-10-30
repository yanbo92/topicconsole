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
  const isLoading = useProfileStore((s) => s.isLoading)
  const [dashboardTabs, setDashboardTabs] = useState<Record<string, DashboardWorkspaceTab>>({})
  const [activeWorkspace, setActiveWorkspace] = useState<ActiveWorkspaceRef | null>(null)

  const sessions = useSessionStore((s) => s.sessions)
  const activeSessionId = useSessionStore((s) => s.activeSessionId)
  const setActiveSessionId = useSessionStore((s) => s.setActiveSessionId)
  const searchSessions = useSearchStore((s) => s.sessions)
  const activeSearchId = useSearchStore((s) => s.activeSearchId)
  const setActiveSearchId = useSearchStore((s) => s.setActiveSearchId)

  const allDashboardTabs = useMemo(() => Object.values(dashboardTabs), [dashboardTabs])
  const allStreamSessions = useMemo(() => Object.values(sessions), [sessions])
  const allSearchSessions = useMemo(() => Object.values(searchSessions), [searchSessions])

  useEffect(() => {
    const session = activeSessionId ? sessions[activeSessionId] : null
    if (!session) return
    setActiveWorkspace((current) =>
      current?.kind === 'stream' && current.id === session.id
        ? current
        : { kind: 'stream', id: session.id },
    )
  }, [activeSessionId, sessions])

  useEffect(() => {
    const session = activeSearchId ? searchSessions[activeSearchId] : null
    if (!session) return
    setActiveWorkspace((current) =>
      current?.kind === 'search' && current.id === session.id
        ? current
        : { kind: 'search', id: session.id },
    )
  }, [activeSearchId, searchSessions])

  const resolvedActiveWorkspace = useMemo<ActiveWorkspaceRef | null>(() => {
    if (activeWorkspace?.kind === 'dashboard') {
      if (dashboardTabs[activeWorkspace.id]) return activeWorkspace
    }
    if (activeWorkspace?.kind === 'stream') {
      if (sessions[activeWorkspace.id]) return activeWorkspace
    }
    if (activeWorkspace?.kind === 'search') {
      if (searchSessions[activeWorkspace.id]) return activeWorkspace
    }

    const dashboard = allDashboardTabs[0]
    if (dashboard) return { kind: 'dashboard', id: dashboard.id }

    const stream = allStreamSessions[0]
    if (stream) return { kind: 'stream', id: stream.id }

    const search = allSearchSessions[0]
    if (search) return { kind: 'search', id: search.id }

    return null
  }, [
    activeWorkspace,
    allDashboardTabs,
    allSearchSessions,
    allStreamSessions,
    dashboardTabs,
    searchSessions,
    sessions,
  ])

  const activeDashboardTab =
    resolvedActiveWorkspace?.kind === 'dashboard'
      ? dashboardTabs[resolvedActiveWorkspace.id] ?? null
      : null
  const activeStreamSession =
    resolvedActiveWorkspace?.kind === 'stream'
      ? sessions[resolvedActiveWorkspace.id] ?? null
      : null
  const activeSearchSession =
    resolvedActiveWorkspace?.kind === 'search'
      ? searchSessions[resolvedActiveWorkspace.id] ?? null
      : null
  const selectedProfileId =
    activeDashboardTab?.profileId ??
    activeStreamSession?.profileId ??
    activeSearchSession?.profileId ??
    null

  const hasWorkspaceTabs =
    allDashboardTabs.length > 0 ||
    allStreamSessions.length > 0 ||
    allSearchSessions.length > 0

  useEffect(() => {
    if (resolvedActiveWorkspace?.kind === 'stream') {
      if (activeSessionId !== resolvedActiveWorkspace.id) setActiveSessionId(resolvedActiveWorkspace.id)
      if (activeSearchId !== null) setActiveSearchId(null)
      return
    }

    if (resolvedActiveWorkspace?.kind === 'search') {
      if (activeSearchId !== resolvedActiveWorkspace.id) setActiveSearchId(resolvedActiveWorkspace.id)
      if (activeSessionId !== null) setActiveSessionId(null)
      return
    }

    if (activeSessionId !== null) setActiveSessionId(null)
    if (activeSearchId !== null) setActiveSearchId(null)
  }, [
    activeSearchId,
    activeSessionId,
    resolvedActiveWorkspace,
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
    setActiveWorkspace({ kind: 'dashboard', id })
    setActiveSessionId(null)
    setActiveSearchId(null)
  }, [profiles, setActiveSearchId, setActiveSessionId])

  const closeDashboardTab = useCallback((tab: DashboardWorkspaceTab) => {
    setDashboardTabs((prev) => {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { [tab.id]: _removed, ...rest } = prev
      return rest
    })
    setActiveWorkspace((current) =>
      current?.kind === 'dashboard' && current.id === tab.id ? null : current,
    )
  }, [])

  const closeDeletedResourceTabs = useCallback((profileId: string, tenant: string, namespace?: string) => {
    const deletedTabId = namespace ? dashboardTabId(profileId, tenant, namespace) : null
    setDashboardTabs((prev) => {
      const next: Record<string, DashboardWorkspaceTab> = {}
      for (const [id, tab] of Object.entries(prev)) {
        const deleted = namespace
          ? id === deletedTabId
          : tab.profileId === profileId && tab.tenant === tenant
        if (!deleted) next[id] = tab
      }
      return next
    })
    setActiveWorkspace((current) => {
      if (current?.kind !== 'dashboard') return current
      const deleted = namespace
        ? current.id === deletedTabId
        : current.id.startsWith(`${profileId}\u0000${tenant}\u0000`)
      return deleted ? null : current
    })
  }, [])

  const content = view === 'settings' ? (
    <SettingsPage onBack={() => setView('main')} />
  ) : (
    <div className="flex h-full flex-col">
      <ProfileBar onSettingsClick={() => setView('settings')} />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar
          selectedProfileId={selectedProfileId}
          selectedTenant={activeDashboardTab?.tenant ?? null}
          selectedNamespace={activeDashboardTab?.namespace ?? null}
          onNamespaceSelect={openDashboardTab}
          onResourceDeleted={closeDeletedResourceTabs}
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
          ) : profiles.length > 0 ? (
            <div className="flex flex-1 flex-col overflow-hidden">
              <SearchEventBridge />

              {hasWorkspaceTabs && (
                <SessionTabBar
                  dashboardTabs={allDashboardTabs}
                  activeWorkspace={resolvedActiveWorkspace}
                  onDashboardSelect={(tab) => {
                    setActiveWorkspace({ kind: 'dashboard', id: tab.id })
                    setActiveSessionId(null)
                    setActiveSearchId(null)
                  }}
                  onDashboardClose={closeDashboardTab}
                  onWorkspaceSelect={(workspace) => {
                    setActiveWorkspace(workspace)
                  }}
                  onWorkspaceClose={(workspace) => {
                    setActiveWorkspace((current) => {
                      if (current?.kind === workspace.kind && current.id === workspace.id) return null
                      return current
                    })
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
                    {t('Select a namespace from the left sidebar to open its detail view.')}
                  </p>
                </div>
              )}
            </div>
          ) : null}
        </main>
      </div>
    </div>
  )

  return (
    <>
      {profiles.length > 0 && <StreamEventBridge />}
      {content}
    </>
  )
}
