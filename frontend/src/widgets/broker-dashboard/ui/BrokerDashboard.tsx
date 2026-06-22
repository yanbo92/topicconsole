import { useState, useEffect } from 'react'

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs'
import { useI18n } from '@/shared/lib/i18n'
import { ClusterStatsBar } from '@widgets/cluster-stats-bar'
import { EventsOn } from '@shared/api'
import { TopicsTab } from './TopicsTab'
import { SubscriptionsTab } from './SubscriptionsTab'
import { ActiveSessionsTab } from './ActiveSessionsTab'

interface Props {
  profileId: string
  profileName: string
  selectedTenant: string | null
  selectedNamespace: string | null
}

export function BrokerDashboard({ profileId, profileName, selectedTenant, selectedNamespace }: Props) {
  const { t } = useI18n()
  const [activeTab, setActiveTab] = useState('topics')
  const [refreshKey, setRefreshKey] = useState(0)
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null)

  useEffect(() => {
    return EventsOn('profile:credential-switched', (payload: any) => {
      if (payload?.profileID === profileId) {
        setRefreshKey((k) => k + 1)
      }
    })
  }, [profileId])

  useEffect(() => {
    setSelectedTopic(null)
  }, [selectedNamespace, selectedTenant])

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <ClusterStatsBar
        key={`stats-${refreshKey}`}
        profileId={profileId}
        tenant={selectedTenant}
        namespace={selectedNamespace}
        selectedTopic={selectedTopic}
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="flex flex-col flex-1 min-h-0">
        <TabsList className="mx-3 mt-2 self-start h-8">
          <TabsTrigger value="topics" className="text-xs px-3 py-1">{t('Topics')}</TabsTrigger>
          <TabsTrigger value="subscriptions" className="text-xs px-3 py-1">{t('Subscriptions')}</TabsTrigger>
          <TabsTrigger value="sessions" className="text-xs px-3 py-1">{t('Sessions')}</TabsTrigger>
        </TabsList>

        <TabsContent value="topics" className="flex-1 min-h-0 mt-0">
          <TopicsTab
            key={`topics-${refreshKey}`}
            profileId={profileId}
            profileName={profileName}
            selectedTenant={selectedTenant}
            selectedNamespace={selectedNamespace}
            selectedTopic={selectedTopic}
            onSelectedTopicChange={setSelectedTopic}
          />
        </TabsContent>

        <TabsContent value="subscriptions" className="flex-1 min-h-0 mt-0">
          <SubscriptionsTab
            key={`subscriptions-${refreshKey}`}
            profileId={profileId}
            tenant={selectedTenant}
            namespace={selectedNamespace}
          />
        </TabsContent>

        <TabsContent value="sessions" className="flex-1 min-h-0 mt-0">
          <ActiveSessionsTab profileId={profileId} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
