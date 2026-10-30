import { toBackendFilter, observerFilterSignature } from '@entities/message'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { CheckCircle2, Clock3, Layers3, Loader2, Plus, Radio, Trash2, Users, type LucideIcon } from 'lucide-react'
import { toast } from 'sonner'

import { useI18n } from '@/shared/lib/i18n'
import { useAvroDecodeOptions } from '@/shared/lib/useAvroDecodeOptions'
import { useStreamBufferLimit } from '@/shared/lib/useStreamBufferLimit'
import { cn } from '@/shared/lib/utils'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/ui/alert-dialog'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { Input } from '@/shared/ui/input'
import { DateTimePicker } from '@/shared/ui/date-time-picker'
import { Label } from '@/shared/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select'
import {
  ListNamespaces,
  ListProfiles,
  ListTenants,
  ListTopics,
  StartConsumer,
  StartConsumerAtTimestamp,
  StartObserverWithFilter,
  SubscriptionExists,
} from '@shared/api'
import type { broker } from '@shared/api'
import type { Profile } from '@entities/profile'
import type { Topic } from '@entities/topic'
import { useSessionStore } from '@entities/session'

type BatchMode = 'observer' | 'consumer'
type StartMode = 'latest' | 'earliest' | 'timestamp'

interface ModeOption {
  value: BatchMode
  icon: LucideIcon
  label: string
  desc: string
}

interface StreamSource {
  profileId: string
  profileName: string
  topic: string
}

interface BatchStartResult {
  source: StreamSource
  ok: boolean
  error?: string
}

interface PendingBatchWarning {
  existing: StreamSource[]
  unverified: Array<{ source: StreamSource; error: string }>
  subscriptionName: string
  timestampMs: number
}

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultProfileId: string
  defaultTenant?: string | null
  defaultNamespace?: string | null
  allowConsumers?: boolean
}

export function BatchOpenStreamsDialog({
  open,
  onOpenChange,
  defaultProfileId,
  defaultTenant,
  defaultNamespace,
  allowConsumers = true,
}: Props) {
  const { t } = useI18n()
  const { options: avroDecodeOptions } = useAvroDecodeOptions()
  const [streamBufferLimit] = useStreamBufferLimit()
  const addSession = useSessionStore((s) => s.addSession)

  const [sources, setSources] = useState<StreamSource[]>([])
  const [mode, setMode] = useState<BatchMode>('observer')
  const [startMode, setStartMode] = useState<StartMode>('latest')
  const [publishTime, setPublishTime] = useState('')
  const [subscriptionName, setSubscriptionName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [results, setResults] = useState<BatchStartResult[]>([])
  const [pendingWarning, setPendingWarning] = useState<PendingBatchWarning | null>(null)

  const [profiles, setProfiles] = useState<Profile[]>([])
  const [pickerProfileId, setPickerProfileId] = useState(defaultProfileId)
  const [tenants, setTenants] = useState<string[]>([])
  const [tenant, setTenant] = useState('')
  const [namespaces, setNamespaces] = useState<broker.Namespace[]>([])
  const [namespaceName, setNamespaceName] = useState('')
  const [topics, setTopics] = useState<Topic[]>([])
  const [pickerLoading, setPickerLoading] = useState(false)

  const sourceKeys = useMemo(() => new Set(sources.map(sourceKey)), [sources])
  const selectedProfile = profiles.find((p) => p.id === pickerProfileId)
  const canLaunch = sources.length > 0 && !loading
  const successCount = results.filter((r) => r.ok).length
  const failureCount = results.length - successCount
  const modeOptions = useMemo<ModeOption[]>(() => {
    const options: ModeOption[] = [
      { value: 'observer', icon: Radio, label: 'Observe', desc: 'Open read-only stream sessions without a subscription.' },
    ]
    if (allowConsumers) {
      options.push({ value: 'consumer', icon: Users, label: 'Consume', desc: 'Open subscription-backed stream sessions for every selected topic.' })
    }
    return options
  }, [allowConsumers])

  useEffect(() => {
    if (!open) return
    setSources([])
    setMode('observer')
    setStartMode('latest')
    setPublishTime('')
    setSubscriptionName('')
    setError(null)
    setResults([])
    setPendingWarning(null)
    setPickerProfileId(defaultProfileId)
    setTenant(defaultTenant ?? '')
    setNamespaceName(defaultNamespace ?? '')
  }, [defaultNamespace, defaultProfileId, defaultTenant, open])

  useEffect(() => {
    if (!allowConsumers && mode === 'consumer') {
      setMode('observer')
    }
  }, [allowConsumers, mode])

  useEffect(() => {
    if (!open) return

    let cancelled = false
    async function loadProfiles() {
      setPickerLoading(true)
      try {
        const all = (await ListProfiles()) as Profile[] | null
        if (cancelled) return
        const nextProfiles = all ?? []
        setProfiles(nextProfiles)
        if (!nextProfiles.some((p) => p.id === pickerProfileId)) {
          setPickerProfileId(nextProfiles.find((p) => p.id === defaultProfileId)?.id ?? nextProfiles[0]?.id ?? '')
        }
      } catch (err) {
        if (!cancelled) {
          toast.error(t('Failed to load configs'), { description: String(err) })
        }
      } finally {
        if (!cancelled) setPickerLoading(false)
      }
    }

    void loadProfiles()
    return () => {
      cancelled = true
    }
  }, [defaultProfileId, open, pickerProfileId, t])

  useEffect(() => {
    if (!open || !pickerProfileId) {
      setTenants([])
      setTenant('')
      return
    }

    let cancelled = false
    async function loadTenants() {
      setPickerLoading(true)
      try {
        const result = await ListTenants(pickerProfileId)
        if (cancelled) return
        const nextTenants = result.tenants ?? []
        setTenants(nextTenants)
        setTenant(
          pickerProfileId === defaultProfileId && defaultTenant && nextTenants.includes(defaultTenant)
            ? defaultTenant
            : nextTenants[0] ?? '',
        )
        if (result.warning) {
          toast.warning(t('Pulsar Admin could not list tenants'), {
            description: `${result.warning} ${t('You can add a tenant manually from the resource tree.')}`,
          })
        }
      } catch (err) {
        if (!cancelled) {
          setTenants([])
          setTenant('')
          toast.error(t('Failed to load tenants'), { description: String(err) })
        }
      } finally {
        if (!cancelled) setPickerLoading(false)
      }
    }

    void loadTenants()
    return () => {
      cancelled = true
    }
  }, [defaultProfileId, defaultTenant, open, pickerProfileId, t])

  useEffect(() => {
    if (!open || !pickerProfileId || !tenant) {
      setNamespaces([])
      setNamespaceName('')
      return
    }

    let cancelled = false
    async function loadNamespaces() {
      setPickerLoading(true)
      try {
        const result = await ListNamespaces(pickerProfileId, tenant)
        if (cancelled) return
        const nextNamespaces = (result.namespaces ?? []) as broker.Namespace[]
        setNamespaces(nextNamespaces)
        setNamespaceName(
          pickerProfileId === defaultProfileId && tenant === defaultTenant && defaultNamespace && nextNamespaces.some((ns) => ns.name === defaultNamespace)
            ? defaultNamespace
            : nextNamespaces[0]?.name ?? '',
        )
        if (result.warning) {
          toast.warning(t('Pulsar Admin could not list namespaces'), {
            description: `${result.warning} ${t('You can add a namespace manually from the resource tree.')}`,
          })
        }
      } catch (err) {
        if (!cancelled) {
          setNamespaces([])
          setNamespaceName('')
          toast.error(t('Failed to load namespaces'), { description: String(err) })
        }
      } finally {
        if (!cancelled) setPickerLoading(false)
      }
    }

    void loadNamespaces()
    return () => {
      cancelled = true
    }
  }, [defaultNamespace, defaultProfileId, defaultTenant, open, pickerProfileId, tenant, t])

  useEffect(() => {
    if (!open || !pickerProfileId || !tenant || !namespaceName) {
      setTopics([])
      return
    }

    let cancelled = false
    async function loadTopics() {
      setPickerLoading(true)
      try {
        const result = await ListTopics(pickerProfileId, tenant, namespaceName)
        if (cancelled) return
        setTopics((result ?? []) as Topic[])
      } catch (err) {
        if (!cancelled) {
          setTopics([])
          toast.error(t('Failed to load topics'), { description: String(err) })
        }
      } finally {
        if (!cancelled) setPickerLoading(false)
      }
    }

    void loadTopics()
    return () => {
      cancelled = true
    }
  }, [namespaceName, open, pickerProfileId, tenant, t])

  const addSources = useCallback((nextSources: StreamSource[]) => {
    setSources((prev) => dedupeSources([...prev, ...nextSources]))
  }, [])

  const removeSource = (source: StreamSource) => {
    setSources((prev) => prev.filter((s) => sourceKey(s) !== sourceKey(source)))
  }

  const addPickerTopic = (topic: Topic) => {
    if (!selectedProfile) return
    addSources([{
      profileId: selectedProfile.id,
      profileName: selectedProfile.name,
      topic: topic.fullName,
    }])
  }

  const addAllPickerTopics = () => {
    if (!selectedProfile) return
    addSources(topics.map((topic) => ({
      profileId: selectedProfile.id,
      profileName: selectedProfile.name,
      topic: topic.fullName,
    })))
  }

  const launch = async (skipWarning = false) => {
    setError(null)
    setResults([])

    if (sources.length === 0) {
      setError('Select at least one topic')
      return
    }

    const timestampMs = toUnixMillis(publishTime)
    if (startMode === 'timestamp' && (timestampMs === undefined || timestampMs <= 0)) {
      setError('Invalid publish time')
      return
    }

    if (mode === 'consumer' && !allowConsumers) {
      setMode('observer')
      return
    }

    if (mode === 'consumer' && subscriptionName.trim() === '') {
      setError('Subscription name is required')
      return
    }

    if (mode === 'consumer' && startMode === 'timestamp' && !skipWarning) {
      const warning = await classifyBatchSubscriptions(sources, subscriptionName.trim(), timestampMs!)
      if (warning.existing.length > 0 || warning.unverified.length > 0) {
        setPendingWarning(warning)
        return
      }
    }

    setLoading(true)
    try {
      const nextResults = mode === 'observer'
        ? await launchObservers(timestampMs)
        : await launchConsumers(timestampMs)

      setResults(nextResults)
      const successCount = nextResults.filter((r) => r.ok).length
      const failureCount = nextResults.length - successCount
      if (successCount > 0) {
        toast.success(t('Batch start complete'), {
          description: `${successCount} ${t('opened')}${failureCount ? `, ${failureCount} ${t('failed')}` : ''}`,
        })
      }
      if (failureCount === 0) {
        onOpenChange(false)
      }
    } finally {
      setLoading(false)
    }
  }

  const classifyBatchSubscriptions = async (
    batchSources: StreamSource[],
    subName: string,
    timestampMs: number,
  ): Promise<PendingBatchWarning> => {
    const existing: StreamSource[] = []
    const unverified: Array<{ source: StreamSource; error: string }> = []

    await Promise.all(batchSources.map(async (source) => {
      try {
        const exists = await SubscriptionExists(source.profileId, source.topic, subName)
        if (exists) existing.push(source)
      } catch (err) {
        unverified.push({ source, error: String(err) })
      }
    }))

    return { existing, unverified, subscriptionName: subName, timestampMs }
  }

  const launchObservers = async (timestampMs: number | undefined): Promise<BatchStartResult[]> => {
    const nextResults: BatchStartResult[] = []
    for (const source of sources) {
      try {
        const filter = useSessionStore.getState().getFilter(source.topic)
        const sessionId = await StartObserverWithFilter(source.profileId, source.topic, startMode, timestampMs ?? 0, toBackendFilter(filter), avroDecodeOptions, streamBufferLimit)
        addSession({
          id: sessionId,
          profileId: source.profileId,
          profileName: source.profileName,
          topic: source.topic,
          startPosition: startMode === 'timestamp' ? `publish time: ${formatPublishTime(timestampMs!)}` : startMode,
          startMode,
          startTimestampMs: startMode === 'timestamp' ? timestampMs : undefined,
          mode: 'observer',
          backendFilterSignature: observerFilterSignature(filter),
        })
        nextResults.push({ source, ok: true })
      } catch (err) {
        nextResults.push({ source, ok: false, error: String(err) })
      }
    }
    return nextResults
  }

  const launchConsumers = async (timestampMs: number | undefined): Promise<BatchStartResult[]> => {
    const nextResults: BatchStartResult[] = []
    const subName = subscriptionName.trim()
    for (const source of sources) {
      try {
        const sessionId = startMode === 'timestamp'
          ? await StartConsumerAtTimestamp(source.profileId, source.topic, subName, timestampMs!, avroDecodeOptions, streamBufferLimit)
          : await StartConsumer(source.profileId, source.topic, subName, startMode, avroDecodeOptions, streamBufferLimit)
        addSession({
          id: sessionId,
          profileId: source.profileId,
          profileName: source.profileName,
          topic: source.topic,
          startPosition: startMode === 'timestamp' ? `publish time: ${formatPublishTime(timestampMs!)}` : startMode,
          startMode,
          startTimestampMs: startMode === 'timestamp' ? timestampMs : undefined,
          mode: 'consumer',
          subscriptionName: subName,
        })
        nextResults.push({ source, ok: true })
      } catch (err) {
        nextResults.push({ source, ok: false, error: String(err) })
      }
    }
    return nextResults
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="h-[min(860px,92vh)] max-w-6xl grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden p-0">
          <DialogHeader className="border-b bg-gradient-to-br from-primary/10 via-background to-background px-6 py-5 pr-12">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="space-y-2">
                <DialogTitle className="flex items-center gap-3 text-xl">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    {mode === 'observer' ? <Radio className="h-4 w-4" /> : <Users className="h-4 w-4" />}
                  </span>
                  {t('Batch open streams')}
                </DialogTitle>
                <DialogDescription>
                  {t('Build a reusable launch list, then open observers or consumers with the same start position.')}
                </DialogDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary" className="gap-1.5 rounded-lg px-3 py-1">
                  <Layers3 className="h-3.5 w-3.5" />
                  {sources.length} {t('Selected')}
                </Badge>
                <Badge variant="outline" className="gap-1.5 rounded-lg px-3 py-1">
                  <Clock3 className="h-3.5 w-3.5" />
                  {t(mode === 'observer' ? 'Observe' : 'Consume')}
                </Badge>
              </div>
            </div>
          </DialogHeader>

          <div className="grid min-h-0 gap-0 overflow-hidden grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)_360px]">
            <section className="flex min-h-0 flex-col gap-4 border-r p-5">
              <div className="shrink-0">
                <p className="text-sm font-semibold">{t('Choose source')}</p>
                <p className="text-xs text-muted-foreground">{t('Pick a config, tenant, and namespace to browse topics.')}</p>
              </div>

              <div className="grid shrink-0 gap-2">
                <div className="space-y-1.5">
                  <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">{t('Config')}</Label>
                  <Select
                    value={pickerProfileId}
                    onValueChange={(value) => {
                      setPickerProfileId(value)
                      setTenant('')
                      setNamespaceName('')
                    }}
                  >
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue placeholder={t('Select config')} />
                    </SelectTrigger>
                    <SelectContent>
                      {profiles.map((p) => (
                        <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">{t('Tenant')}</Label>
                  <Select value={tenant} onValueChange={setTenant} disabled={!pickerProfileId || tenants.length === 0}>
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue placeholder={t('Tenant')} />
                    </SelectTrigger>
                    <SelectContent>
                      {tenants.map((value) => (
                        <SelectItem key={value} value={value}>{value}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">{t('Namespace')}</Label>
                  <Select value={namespaceName} onValueChange={setNamespaceName} disabled={!tenant || namespaces.length === 0}>
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue placeholder={t('Namespace')} />
                    </SelectTrigger>
                    <SelectContent>
                      {namespaces.map((ns) => (
                        <SelectItem key={ns.fullName} value={ns.name}>{ns.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border bg-card">
                <div className="flex shrink-0 items-center justify-between border-b bg-muted/30 px-3 py-2">
                  <div>
                    <p className="text-xs font-medium">{t('Topics in namespace')}</p>
                    <p className="text-[11px] text-muted-foreground">{topics.length} {t('Available')}</p>
                  </div>
                  <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={addAllPickerTopics} disabled={topics.length === 0 || !selectedProfile}>
                    <Plus className="h-3.5 w-3.5" />
                    {t('Add all visible topics')}
                  </Button>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto">
                  {pickerLoading ? (
                    <div className="flex items-center justify-center py-12 text-xs text-muted-foreground">
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {t('Loading topics...')}
                    </div>
                  ) : topics.length === 0 ? (
                    <p className="py-12 text-center text-xs text-muted-foreground">{t('No topics found.')}</p>
                  ) : (
                    topics.map((topic) => {
                      const source = selectedProfile ? {
                        profileId: selectedProfile.id,
                        profileName: selectedProfile.name,
                        topic: topic.fullName,
                      } : null
                      const added = source ? sourceKeys.has(sourceKey(source)) : false
                      return (
                        <div key={topic.fullName} className="group flex items-center gap-3 border-b px-3 py-2.5 text-xs last:border-b-0 hover:bg-muted/40">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                            <Layers3 className="h-3.5 w-3.5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium text-foreground/90">{topic.name}</p>
                            <p className="truncate font-mono text-[10px] text-muted-foreground">{topic.fullName}</p>
                          </div>
                          <Button type="button" variant={added ? 'secondary' : 'outline'} size="sm" className="h-7 text-xs" onClick={() => addPickerTopic(topic)} disabled={added || !selectedProfile}>
                            {added ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                            {added ? t('Added') : t('Add')}
                          </Button>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            </section>

            <section className="flex min-h-0 flex-col gap-4 border-r p-5">
              <div className="flex shrink-0 items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">{t('Launch list')}</p>
                  <p className="text-xs text-muted-foreground">{t('These streams will open when you start the batch.')}</p>
                </div>
                <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setSources([])} disabled={sources.length === 0}>
                  {t('Clear')}
                </Button>
              </div>

              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto rounded-xl border bg-muted/20 p-2">
                {sources.length === 0 ? (
                  <div className="flex min-h-48 flex-col items-center justify-center rounded-lg border border-dashed bg-background/60 px-6 py-10 text-center">
                    <Layers3 className="mb-3 h-8 w-8 text-muted-foreground/60" />
                    <p className="text-sm font-medium">{t('Nothing queued yet.')}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{t('Add topics from any config')}</p>
                  </div>
                ) : (
                  sources.map((source, index) => (
                    <div key={sourceKey(source)} className="flex items-start gap-3 rounded-lg border bg-background px-3 py-2.5 text-xs shadow-sm">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary">
                        {index + 1}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-foreground/85">{source.profileName}</p>
                        <p className="break-all font-mono text-[11px] text-muted-foreground">{source.topic}</p>
                      </div>
                      <button
                        type="button"
                        className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-destructive"
                        aria-label={t('Remove topic')}
                        onClick={() => removeSource(source)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className="flex min-h-0 flex-col gap-5 p-5">
              <div className="shrink-0">
                <p className="text-sm font-semibold">{t('Start settings')}</p>
                <p className="text-xs text-muted-foreground">{t('Launch plan')}</p>
              </div>

              <div className="shrink-0 space-y-2">
                <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">{t('Mode')}</Label>
                <div className="grid gap-2">
                  {modeOptions.map(({ value, icon: Icon, label, desc }) => (
                    <label
                      key={value}
                      className={cn(
                        'flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors hover:bg-muted/40',
                        mode === value && 'border-primary/60 bg-primary/5',
                      )}
                    >
                      <input
                        type="radio"
                        value={value}
                        checked={mode === value}
                        onChange={() => setMode(value)}
                        className="sr-only"
                      />
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-medium">{t(label)}</span>
                        <span className="block text-xs text-muted-foreground">{t(desc)}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {mode === 'consumer' && (
                <div className="shrink-0 space-y-1.5">
                  <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">{t('Subscription Name')}</Label>
                  <Input
                    value={subscriptionName}
                    onChange={(e) => setSubscriptionName(e.target.value)}
                    placeholder="my-subscription"
                    className="h-9 text-xs"
                  />
                </div>
              )}

              <div className="shrink-0 space-y-2">
                <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">{t('Start From')}</Label>
                <div className="grid gap-2">
                  {(
                    [
                      { value: 'latest', label: 'Latest', desc: 'New messages only' },
                      { value: 'earliest', label: 'Earliest', desc: 'Replay from earliest available message' },
                      { value: 'timestamp', label: 'Publish time', desc: 'Seek to a publish timestamp' },
                    ] as const
                  ).map(({ value, label, desc }) => (
                    <label
                      key={value}
                      className={cn(
                        'flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-sm transition-colors hover:bg-muted/40',
                        startMode === value && 'border-primary/60 bg-primary/5',
                      )}
                    >
                      <input
                        type="radio"
                        value={value}
                        checked={startMode === value}
                        onChange={() => setStartMode(value)}
                        className="sr-only"
                      />
                      <span>
                        <span className="block font-medium">{t(label)}</span>
                        <span className="block text-xs text-muted-foreground">{t(desc)}</span>
                      </span>
                      {startMode === value && <CheckCircle2 className="h-4 w-4 text-primary" />}
                    </label>
                  ))}
                </div>
                {startMode === 'timestamp' && (
                  <DateTimePicker
                    value={publishTime}
                    onChange={setPublishTime}
                    className="h-9 text-xs font-mono"
                    ariaLabel={t('Publish time')}
                  />
                )}
              </div>

              {error && <p className="shrink-0 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">{t(error)}</p>}

              {results.length > 0 && (
                <div className="flex min-h-0 flex-1 flex-col gap-3 rounded-xl border bg-card p-3">
                  <div className="flex shrink-0 items-center justify-between gap-3">
                    <Label className="text-xs">{t('Batch result')}</Label>
                    <div className="flex gap-2 text-[11px]">
                      <span className="text-emerald-600">{successCount} {t('Opened')}</span>
                      {failureCount > 0 && <span className="text-destructive">{failureCount} {t('Failed')}</span>}
                    </div>
                  </div>
                  <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto">
                    {results.map((result) => (
                      <div key={sourceKey(result.source)} className="rounded-lg bg-muted/30 px-2.5 py-2 text-xs">
                        <p className={result.ok ? 'text-emerald-600' : 'text-destructive'}>
                          {result.ok ? t('Opened') : t('Failed')}
                        </p>
                        <p className="break-all font-mono text-muted-foreground">{result.source.profileName} / {result.source.topic}</p>
                        {result.error && <p className="break-all text-destructive">{result.error}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>

          <DialogFooter className="border-t bg-muted/30 px-6 py-4">
            <div className="mr-auto text-left text-xs text-muted-foreground">
              {canLaunch ? (
                <span>{sources.length} {t('Selected')} · {t('Ready to open')}</span>
              ) : (
                <span>{t('Fix the highlighted settings before launching.')}</span>
              )}
            </div>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
              {t('Cancel')}
            </Button>
            <Button type="button" onClick={() => void launch(false)} disabled={!canLaunch}>
              {loading && <Loader2 className="animate-spin" />}
              {t(mode === 'observer' ? 'Observe selected' : 'Consume selected')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={pendingWarning !== null} onOpenChange={(next) => {
        if (!next) setPendingWarning(null)
      }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('Move existing subscription cursors?')}</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 text-sm">
                <p>{t('Starting from a publish time will seek existing subscriptions and change where future consumers resume.')}</p>
                {pendingWarning && pendingWarning.existing.length > 0 && (
                  <div>
                    <p className="font-medium text-foreground">{t('Existing subscriptions')}</p>
                    <ul className="mt-1 max-h-28 space-y-1 overflow-y-auto text-xs">
                      {pendingWarning.existing.map((source) => (
                        <li key={sourceKey(source)} className="break-all font-mono">
                          {source.profileName} / {source.topic} / {pendingWarning.subscriptionName}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {pendingWarning && pendingWarning.unverified.length > 0 && (
                  <div>
                    <p className="font-medium text-foreground">{t('Could not verify')}</p>
                    <ul className="mt-1 max-h-28 space-y-1 overflow-y-auto text-xs">
                      {pendingWarning.unverified.map(({ source, error }) => (
                        <li key={sourceKey(source)} className="break-all">
                          <span className="font-mono">{source.profileName} / {source.topic}</span>
                          <span className="block text-destructive">{error}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading}>{t('Cancel')}</AlertDialogCancel>
            <AlertDialogAction
              disabled={loading}
              onClick={() => {
                setPendingWarning(null)
                void launch(true)
              }}
            >
              {t('Seek and subscribe')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function sourceKey(source: StreamSource): string {
  return `${source.profileId}\u0000${source.topic}`
}

function dedupeSources(sources: StreamSource[]): StreamSource[] {
  const seen = new Set<string>()
  const out: StreamSource[] = []
  for (const source of sources) {
    const key = sourceKey(source)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(source)
  }
  return out
}

function toUnixMillis(value: string): number | undefined {
  if (!value) return undefined
  const ms = new Date(value).getTime()
  return Number.isNaN(ms) ? undefined : ms
}

function formatPublishTime(timestampMs: number): string {
  return new Date(timestampMs).toLocaleString()
}
