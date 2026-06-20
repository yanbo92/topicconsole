import { useState, useEffect, useMemo } from 'react'
import { ProfileBar } from '@widgets/profile-bar'
import { Sidebar } from '@widgets/sidebar'
import { StreamEventBridge, StreamPane, SessionTabBar } from '@widgets/stream-pane'
import { SubscriptionPanel } from '@widgets/subscription-panel'
import { BrokerDashboard } from '@widgets/broker-dashboard'
import { SettingsPage } from '@pages/settings'
import { Button } from '@/shared/ui/button'
import { useProfileStore } from '@entities/profile'
import { useSessionStore } from '@entities/session'
import { useSearchStore } from '@entities/search'
import { SearchEventBridge } from '@features/topic-search'
import { useI18n } from '@/shared/lib/i18n'

export function MainPage() {
  const { t } = useI18n()
  const [view, setView] = useState<'main' | 'settings'>('main')
  const profiles = useProfileStore((s) => s.profiles)
  const activeProfileId = useProfileStore((s) => s.activeProfileId)
  const isLoading = useProfileStore((s) => s.isLoading)
  const [selectedTenant, setSelectedTenant] = useState<string | null>(null)
  const [selectedNamespace, setSelectedNamespace] = useState<string | null>(null)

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
  const hasWorkspaceTabs =
    Object.keys(sessions).length > 0 || Object.keys(searchSessions).length > 0
  const isDashboardActive = !activeSessionId && !activeSearchId

  useEffect(() => {
    setSelectedTenant(null)
    setSelectedNamespace(null)
  }, [activeProfileId])

  if (view === 'settings') {
    return <SettingsPage onBack={() => setView('main')} />
  }

  return (
    <div className="flex h-full flex-col">
      <ProfileBar onSettingsClick={() => setView('settings')} />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar
          selectedTenant={selectedTenant}
          selectedNamespace={selectedNamespace}
          onConfigSelect={() => {
            setSelectedTenant(null)
            setSelectedNamespace(null)
          }}
          onNamespaceSelect={(tenant, namespace) => {
            setSelectedTenant(tenant)
            setSelectedNamespace(namespace)
          }}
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
                  showDashboard
                  dashboardActive={isDashboardActive}
                  onDashboardSelect={() => {
                    setActiveSessionId(null)
                    setActiveSearchId(null)
                  }}
                />
              )}

              {isDashboardActive ? (
                <div className="flex flex-1 min-h-0 flex-col overflow-hidden">
                  <BrokerDashboard
                    profileId={activeProfile.id}
                    profileName={activeProfile.name}
                    selectedTenant={selectedTenant}
                    selectedNamespace={selectedNamespace}
                  />
                </div>
              ) : (
                <div className="flex flex-1 flex-col min-h-0 overflow-hidden">
                  <StreamPane />
                  <SubscriptionPanel />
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
