import { useEffect, useRef, useState, useCallback } from 'react'
import { RefreshCw, Loader2 } from 'lucide-react'

import { useI18n } from '@/shared/lib/i18n'
import { IconButton } from '@/shared/ui/icon-button'
import { GetNamespaceStats, type pulsarmeta } from '@shared/api'

interface Props {
  profileId: string
  tenant: string | null
  namespace: string | null
}

export function ClusterStatsBar({ profileId, tenant, namespace }: Props) {
  const { t } = useI18n()
  const [stats, setStats] = useState<pulsarmeta.NamespaceStats | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const requestSeq = useRef(0)

  const load = useCallback(async () => {
    const requestId = ++requestSeq.current
    if (!tenant || !namespace) {
      setStats(null)
      setError(false)
      setLoading(false)
      return
    }
    setLoading(true)
    setError(false)
    try {
      const nextStats = await GetNamespaceStats(profileId, tenant, namespace)
      if (requestId === requestSeq.current) {
        setStats(nextStats)
      }
    } catch {
      if (requestId === requestSeq.current) {
        setError(true)
        setStats(null)
      }
    } finally {
      if (requestId === requestSeq.current) {
        setLoading(false)
      }
    }
  }, [namespace, profileId, tenant])

  useEffect(() => {
    load()
    const id = setInterval(load, 30_000)
    return () => clearInterval(id)
  }, [load])

  return (
    <div className="flex items-center gap-4 border-b border-border bg-muted/30 px-3 py-1 text-xs text-muted-foreground">
      {loading && !stats ? (
        <Loader2 className="h-3 w-3 animate-spin" />
      ) : stats ? (
        <>
          <span className="font-mono text-foreground/75">
            {stats.tenant}/{stats.namespace}
          </span>
          <StatItem label="Topics" value={stats.topicCount} />
          <StatItem label="Subscriptions" value={stats.subscriptionCount} />
          <StatItem label="Producers" value={stats.producerCount} />
          <StatItem label="Consumers" value={stats.consumerCount} />
          <StatItem label="Backlog" value={stats.backlogCount} />
        </>
      ) : error ? (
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
          tooltip={t('Refresh namespace stats')}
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
