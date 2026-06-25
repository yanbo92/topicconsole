import { useEffect, useRef, useState, useCallback } from 'react'
import { RefreshCw, Loader2 } from 'lucide-react'

import { useI18n } from '@/shared/lib/i18n'
import { IconButton } from '@/shared/ui/icon-button'
import { GetNamespaceTopicCount, GetTopicStatsSummary, type pulsarmeta } from '@shared/api'

interface Props {
  profileId: string
  tenant: string | null
  namespace: string | null
  selectedTopic: string | null
}

export function ClusterStatsBar({ profileId, tenant, namespace, selectedTopic }: Props) {
  const { t } = useI18n()
  const [stats, setStats] = useState<pulsarmeta.NamespaceTopicCount | null>(null)
  const [topicStats, setTopicStats] = useState<pulsarmeta.TopicStatsSummary | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<'namespace' | 'topic' | null>(null)
  const requestSeq = useRef(0)

  const load = useCallback(async () => {
    const requestId = ++requestSeq.current
    if (!tenant || !namespace) {
      setStats(null)
      setTopicStats(null)
      setError(null)
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      if (selectedTopic) {
        const nextStats = await GetTopicStatsSummary(profileId, selectedTopic)
        if (requestId === requestSeq.current) {
          setTopicStats(nextStats)
          setStats(null)
        }
        return
      }
      const nextStats = await GetNamespaceTopicCount(profileId, tenant, namespace)
      if (requestId === requestSeq.current) {
        setStats(nextStats)
        setTopicStats(null)
      }
    } catch {
      if (requestId === requestSeq.current) {
        setError(selectedTopic ? 'topic' : 'namespace')
        setStats(null)
        setTopicStats(null)
      }
    } finally {
      if (requestId === requestSeq.current) {
        setLoading(false)
      }
    }
  }, [namespace, profileId, selectedTopic, tenant])

  useEffect(() => {
    load()
    const id = setInterval(load, 30_000)
    return () => clearInterval(id)
  }, [load])

  return (
    <div className="flex items-center gap-4 border-b border-border bg-muted/30 px-3 py-1 text-xs text-muted-foreground">
      {loading && !stats && !topicStats ? (
        <Loader2 className="h-3 w-3 animate-spin" />
      ) : topicStats ? (
        <>
          <span className="font-mono text-foreground/75">
            {topicStats.tenant}/{topicStats.namespace}
          </span>
          <span className="text-foreground/75">
            {t('Topic')}: <span className="font-mono">{topicStats.topic}</span>
          </span>
          <StatItem label="Subscriptions" value={topicStats.subscriptionCount} />
          <StatItem label="Producers" value={topicStats.producerCount} />
          <StatItem label="Consumers" value={topicStats.consumerCount} />
        </>
      ) : stats ? (
        <>
          <span className="font-mono text-foreground/75">
            {stats.tenant}/{stats.namespace}
          </span>
          <StatItem label="Topics" value={stats.topicCount} />
        </>
      ) : error === 'topic' ? (
        <span className="text-destructive">{t('Failed to load topic stats')}</span>
      ) : error === 'namespace' ? (
        <span className="text-destructive">{t('Failed to load namespace stats')}</span>
      ) : !tenant || !namespace ? (
        <span>{t('Select a namespace to load stats.')}</span>
      ) : null}

      <div className="ml-auto">
        <IconButton
          variant="ghost"
          size="icon"
          className="h-5 w-5"
          onClick={load}
          disabled={loading}
          tooltip={selectedTopic ? t('Refresh topic stats') : t('Refresh namespace stats')}
        >
          {loading ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <RefreshCw className="h-3 w-3" />
          )}
        </IconButton>
      </div>
    </div>
  )
}

function StatItem({ label, value }: { label: string; value: number }) {
  return (
    <span className="tabular-nums">
      {label}: {(value ?? 0).toLocaleString()}
    </span>
  )
}
