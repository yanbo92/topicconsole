import { useCallback, useEffect, useMemo, useState, type ComponentType, type ReactNode } from 'react'
import { Activity, Database, FileCode2, Info, Loader2, RadioTower, RefreshCw, Users } from 'lucide-react'

import { useI18n } from '@/shared/lib/i18n'
import { cn } from '@/shared/lib/utils'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { GetTopicStatsSummary, ListTopicSubscriptions, type pulsarmeta } from '@shared/api'
import { useProfileStore, type AvroSchemaMapping } from '@entities/profile'

interface Props {
  profileId: string
  profileName: string
  topic: string
  partitions?: number
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface TopicParts {
  scheme: string
  tenant: string
  namespace: string
  name: string
}

export function TopicInfoDialog({ profileId, profileName, topic, partitions, open, onOpenChange }: Props) {
  const { t } = useI18n()
  const profile = useProfileStore((s) => s.profiles.find((p) => p.id === profileId))
  const parsedTopic = useMemo(() => parseTopic(topic), [topic])
  const [stats, setStats] = useState<pulsarmeta.TopicStatsSummary | null>(null)
  const [subscriptions, setSubscriptions] = useState<pulsarmeta.Subscription[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!open || !parsedTopic) return
    setLoading(true)
    setError(null)
    try {
      const [nextStats, namespaceSubscriptions] = await Promise.all([
        GetTopicStatsSummary(profileId, topic),
        ListTopicSubscriptions(profileId, topic),
      ])
      setStats(nextStats)
      setSubscriptions(namespaceSubscriptions ?? [])
    } catch (err) {
      setStats(null)
      setSubscriptions([])
      setError(String(err))
    } finally {
      setLoading(false)
    }
  }, [open, parsedTopic, profileId, topic])

  useEffect(() => {
    void load()
  }, [load])

  const totalBacklog = subscriptions.reduce((sum, sub) => sum + (sub.backlog ?? 0), 0)
  const matchedSchema = useMemo(() => {
    if (!profile?.avroSchemas || profile.avroSchemas.length === 0) return null
    return findMatchingSchema(profile.avroSchemas, topic)
  }, [profile?.avroSchemas, topic])

  const partitionLabel = partitions && partitions > 0 ? partitions : 1

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[88vh] max-w-3xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b px-5 py-4">
          <DialogTitle className="flex items-center gap-2 text-base">
            <Info className="h-4 w-4 text-primary" />
            {t('Topic Info')}
          </DialogTitle>
          <div className="min-w-0 space-y-1 text-xs text-muted-foreground">
            <p className="truncate">
              <span className="font-medium text-foreground/80">{profileName}</span>
              {' / '}
              <span className="font-mono">{topic}</span>
            </p>
          </div>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {error && (
            <div className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {t('Failed to load topic details')}: {error}
            </div>
          )}

          <div className="grid gap-3 md:grid-cols-4">
            <Metric icon={RadioTower} label={t('Producers')} value={stats?.producerCount ?? 0} loading={loading && !stats} />
            <Metric icon={Users} label={t('Subscriptions')} value={stats?.subscriptionCount ?? 0} loading={loading && !stats} />
            <Metric icon={Activity} label={t('Consumers')} value={stats?.consumerCount ?? 0} loading={loading && !stats} />
            <Metric icon={Database} label={t('Backlog')} value={totalBacklog} loading={loading && !stats} />
          </div>

          <section className="mt-4 rounded-md border">
            <SectionHeader title={t('Overview')} />
            <div className="grid gap-x-4 gap-y-3 p-3 text-xs md:grid-cols-2">
              <Field label={t('Config')} value={profileName} />
              <Field label={t('Type')} value={parsedTopic?.scheme ?? '-'} mono />
              <Field label={t('Tenant')} value={parsedTopic?.tenant ?? '-'} mono />
              <Field label={t('Namespace')} value={parsedTopic?.namespace ?? '-'} mono />
              <Field label={t('Topic Name')} value={parsedTopic?.name ?? topic} mono />
              <Field label={t('Partitions')} value={partitionLabel.toLocaleString()} mono />
              <div className="md:col-span-2">
                <Field label={t('Full topic name')} value={topic} mono />
              </div>
            </div>
          </section>

          <section className="mt-4 rounded-md border">
            <SectionHeader
              title={t('Subscriptions')}
              aside={<Badge variant="secondary" className="rounded-md">{subscriptions.length.toLocaleString()}</Badge>}
            />
            {loading && subscriptions.length === 0 ? (
              <div className="flex items-center justify-center py-8 text-xs text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t('Loading subscriptions...')}
              </div>
            ) : subscriptions.length === 0 ? (
              <p className="px-3 py-6 text-center text-xs text-muted-foreground">{t('No subscriptions on this topic.')}</p>
            ) : (
              <div className="max-h-52 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-background">
                    <tr className="border-b text-muted-foreground">
                      <th className="px-3 py-2 text-left font-normal">{t('Subscription')}</th>
                      <th className="px-3 py-2 text-right font-normal">{t('Backlog')}</th>
                      <th className="px-3 py-2 text-right font-normal">{t('Consumers')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {subscriptions.map((subscription) => (
                      <tr key={subscription.name} className="border-b last:border-b-0">
                        <td className="px-3 py-2 font-mono text-foreground">{subscription.name}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{(subscription.backlog ?? 0).toLocaleString()}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-muted-foreground">
                          {(subscription.consumerCount ?? 0).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="mt-4 rounded-md border">
            <SectionHeader title={t('Local schema')} />
            {matchedSchema ? (
              <div className="space-y-2 p-3 text-xs">
                <div className="flex items-center gap-2">
                  <FileCode2 className="h-3.5 w-3.5 text-primary" />
                  <span className="font-medium">{t('Avro schema mapping')}</span>
                </div>
                <Field label={t('Topic Pattern')} value={matchedSchema.topicPattern} mono />
                <Field label={t('Schema File')} value={matchedSchema.schemaPath} mono />
              </div>
            ) : (
              <p className="px-3 py-6 text-center text-xs text-muted-foreground">
                {t('No local schema mapping matched this topic.')}
              </p>
            )}
          </section>
        </div>

        <DialogFooter className="shrink-0 border-t px-5 py-3">
          <Button type="button" variant="outline" onClick={() => void load()} disabled={loading}>
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            {t('Refresh')}
          </Button>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t('Close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function parseTopic(topic: string): TopicParts | null {
  const [scheme, rest] = topic.split('://')
  if (!scheme || !rest) return null
  const parts = rest.split('/')
  if (parts.length < 3) return null
  return {
    scheme,
    tenant: parts[0],
    namespace: parts[1],
    name: parts.slice(2).join('/'),
  }
}

function SectionHeader({ title, aside }: { title: string; aside?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b bg-muted/30 px-3 py-2">
      <h3 className="text-xs font-semibold text-foreground/85">{title}</h3>
      {aside}
    </div>
  )
}

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="min-w-0 space-y-1">
      <p className="text-[11px] uppercase text-muted-foreground">{label}</p>
      <p className={cn('break-all text-foreground/85', mono && 'font-mono')}>{value}</p>
    </div>
  )
}

function Metric({
  icon: Icon,
  label,
  value,
  loading,
}: {
  icon: ComponentType<{ className?: string }>
  label: string
  value: number
  loading: boolean
}) {
  return (
    <div className="rounded-md border px-3 py-2">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        <span>{label}</span>
      </div>
      <div className="mt-2 text-lg font-semibold tabular-nums">
        {loading ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /> : value.toLocaleString()}
      </div>
    </div>
  )
}

function findMatchingSchema(mappings: AvroSchemaMapping[], topic: string): AvroSchemaMapping | null {
  const logicalTopic = normalizePartitionedTopicName(topic)
  const candidates = mappings.filter((mapping) => {
    const pattern = mapping.topicPattern.trim()
    if (!pattern) return false
    return pattern === topic ||
      pattern === logicalTopic ||
      matchTrailingWildcard(pattern, topic) ||
      matchTrailingWildcard(pattern, logicalTopic) ||
      matchTenantWildcard(pattern, topic) ||
      matchTenantWildcard(pattern, logicalTopic)
  })
  return candidates.sort((a, b) => b.topicPattern.length - a.topicPattern.length)[0] ?? null
}

function matchTrailingWildcard(pattern: string, topic: string): boolean {
  if (!pattern.endsWith('*')) return false
  return topic.startsWith(pattern.slice(0, -1))
}

function matchTenantWildcard(pattern: string, topic: string): boolean {
  const parsed = parseTopic(topic)
  if (!parsed) return false
  const wildcard = `${parsed.scheme}://*/${parsed.namespace}/${parsed.name}`
  return pattern === wildcard && topic.endsWith(`/${parsed.namespace}/${parsed.name}`)
}

function normalizePartitionedTopicName(topic: string): string {
  const idx = topic.lastIndexOf('-partition-')
  if (idx < 0) return topic
  const suffix = topic.slice(idx + '-partition-'.length)
  return /^\d+$/.test(suffix) ? topic.slice(0, idx) : topic
}
