import { useCallback, useEffect, useMemo, useState } from 'react'
import { Loader2, Plus, Radio, Trash2, Users } from 'lucide-react'
import { toast } from 'sonner'

import { useI18n } from '@/shared/lib/i18n'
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { Input } from '@/shared/ui/input'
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
  StartObserver,
  StartObserverAtTimestamp,
  SubscriptionExists,
} from '@shared/api'
import type { broker } from '@shared/api'
import type { Profile } from '@entities/profile'
import type { Topic } from '@entities/topic'
import { useSessionStore } from '@entities/session'

type BatchMode = 'observer' | 'consumer'
type StartMode = 'latest' | 'earliest' | 'timestamp'

export interface StreamSource {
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
  initialSources: StreamSource[]
  defaultProfileId: string
  defaultMode?: BatchMode
}

export function BatchOpenStreamsDialog({
  open,
  onOpenChange,
  initialSources,
  defaultProfileId,
  defaultMode = 'observer',
}: Props) {
  const { t } = useI18n()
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

  useEffect(() => {
    if (!open) return
    setSources(dedupeSources(initialSources))
    setMode(defaultMode)
    setStartMode('latest')
    setPublishTime('')
    setSubscriptionName('')
    setError(null)
    setResults([])
    setPendingWarning(null)
  }, [defaultMode, initialSources, open])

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
        const nextTenants = result ?? []
        setTenants(nextTenants)
        setTenant(nextTenants[0] ?? '')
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
  }, [open, pickerProfileId, t])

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
        const nextNamespaces = (result ?? []) as broker.Namespace[]
        setNamespaces(nextNamespaces)
        setNamespaceName(nextNamespaces[0]?.name ?? '')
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
  }, [open, pickerProfileId, tenant, t])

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
        const sessionId = startMode === 'timestamp'
          ? await StartObserverAtTimestamp(source.profileId, source.topic, timestampMs!)
          : await StartObserver(source.profileId, source.topic, startMode)
        addSession({
          id: sessionId,
          profileId: source.profileId,
          profileName: source.profileName,
          topic: source.topic,
          startPosition: startMode === 'timestamp' ? `publish time: ${formatPublishTime(timestampMs!)}` : startMode,
          mode: 'observer',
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
          ? await StartConsumerAtTimestamp(source.profileId, source.topic, subName, timestampMs!)
          : await StartConsumer(source.profileId, source.topic, subName, startMode)
        addSession({
          id: sessionId,
          profileId: source.profileId,
          profileName: source.profileName,
          topic: source.topic,
          startPosition: startMode === 'timestamp' ? `publish time: ${formatPublishTime(timestampMs!)}` : startMode,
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
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {mode === 'observer' ? <Radio className="h-4 w-4 text-primary" /> : <Users className="h-4 w-4 text-primary" />}
              {t('Batch open streams')}
            </DialogTitle>
          </DialogHeader>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-xs">{t('Selected topics')}</Label>
                <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setSources([])} disabled={sources.length === 0}>
                  {t('Clear')}
                </Button>
              </div>
              <div className="max-h-56 space-y-1 overflow-y-auto rounded-md border p-2">
                {sources.length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted-foreground">{t('No topics selected.')}</p>
                ) : (
                  sources.map((source) => (
                    <div key={sourceKey(source)} className="flex items-start gap-2 rounded bg-muted/30 px-2 py-1.5 text-xs">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-foreground/80">{source.profileName}</p>
                        <p className="break-all font-mono text-muted-foreground">{source.topic}</p>
                      </div>
                      <button
                        type="button"
                        className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-destructive"
                        aria-label={t('Remove topic')}
                        onClick={() => removeSource(source)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-3 rounded-md border p-3">
                <Label className="text-xs">{t('Add topics from any config')}</Label>
                <div className="grid grid-cols-3 gap-2">
                  <Select value={pickerProfileId} onValueChange={setPickerProfileId}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder={t('Select config')} />
                    </SelectTrigger>
                    <SelectContent>
                      {profiles.map((p) => (
                        <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={tenant} onValueChange={setTenant} disabled={!pickerProfileId || tenants.length === 0}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder={t('Tenant')} />
                    </SelectTrigger>
                    <SelectContent>
                      {tenants.map((value) => (
                        <SelectItem key={value} value={value}>{value}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={namespaceName} onValueChange={setNamespaceName} disabled={!tenant || namespaces.length === 0}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder={t('Namespace')} />
                    </SelectTrigger>
                    <SelectContent>
                      {namespaces.map((ns) => (
                        <SelectItem key={ns.fullName} value={ns.name}>{ns.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="max-h-52 overflow-y-auto rounded-md border">
                  {pickerLoading ? (
                    <div className="flex items-center justify-center py-8 text-xs text-muted-foreground">
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {t('Loading topics...')}
                    </div>
                  ) : topics.length === 0 ? (
                    <p className="py-8 text-center text-xs text-muted-foreground">{t('No topics found.')}</p>
                  ) : (
                    topics.map((topic) => {
                      const source = selectedProfile ? {
                        profileId: selectedProfile.id,
                        profileName: selectedProfile.name,
                        topic: topic.fullName,
                      } : null
                      const added = source ? sourceKeys.has(sourceKey(source)) : false
                      return (
                        <div key={topic.fullName} className="flex items-center gap-2 border-b px-2 py-1.5 text-xs last:border-b-0">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-foreground/90">{topic.name}</p>
                            <p className="truncate font-mono text-[10px] text-muted-foreground">{topic.fullName}</p>
                          </div>
                          <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={() => addPickerTopic(topic)} disabled={added || !selectedProfile}>
                            <Plus className="mr-1 h-3 w-3" />
                            {added ? t('Added') : t('Add')}
                          </Button>
                        </div>
                      )
                    })
                  )}
                </div>
                <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={addAllPickerTopics} disabled={topics.length === 0 || !selectedProfile}>
                  {t('Add all visible topics')}
                </Button>
              </div>
            </section>

            <section className="space-y-4">
              <div className="space-y-2">
                <Label className="text-xs">{t('Mode')}</Label>
                <div className="flex gap-3 text-sm">
                  {(['observer', 'consumer'] as const).map((value) => (
                    <label key={value} className="flex cursor-pointer items-center gap-1.5">
                      <input
                        type="radio"
                        value={value}
                        checked={mode === value}
                        onChange={() => setMode(value)}
                        className="accent-primary"
                      />
                      <span>{t(value === 'observer' ? 'Observer' : 'Consumer')}</span>
                    </label>
                  ))}
                </div>
              </div>

              {mode === 'consumer' && (
                <div className="space-y-1.5">
                  <Label className="text-xs">{t('Subscription Name')}</Label>
                  <Input
                    value={subscriptionName}
                    onChange={(e) => setSubscriptionName(e.target.value)}
                    placeholder="my-subscription"
                    className="h-8 text-xs"
                  />
                </div>
              )}

              <div className="space-y-2">
                <Label className="text-xs">{t('Start From')}</Label>
                <div className="flex flex-col gap-2">
                  {(
                    [
                      { value: 'latest', label: 'Latest' },
                      { value: 'earliest', label: 'Earliest' },
                      { value: 'timestamp', label: 'Publish time' },
                    ] as const
                  ).map(({ value, label }) => (
                    <label key={value} className="flex cursor-pointer items-center gap-1.5 text-sm">
                      <input
                        type="radio"
                        value={value}
                        checked={startMode === value}
                        onChange={() => setStartMode(value)}
                        className="accent-primary"
                      />
                      <span>{t(label)}</span>
                    </label>
                  ))}
                </div>
                {startMode === 'timestamp' && (
                  <Input
                    type="datetime-local"
                    step="1"
                    value={publishTime}
                    onChange={(e) => setPublishTime(e.target.value)}
                    className="h-8 text-xs font-mono"
                    aria-label={t('Publish time')}
                  />
                )}
              </div>

              {error && <p className="text-xs text-destructive">{t(error)}</p>}

              {results.length > 0 && (
                <div className="space-y-2 rounded-md border p-3">
                  <Label className="text-xs">{t('Batch result')}</Label>
                  <div className="max-h-48 space-y-1 overflow-y-auto">
                    {results.map((result) => (
                      <div key={sourceKey(result.source)} className="rounded bg-muted/30 px-2 py-1.5 text-xs">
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

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
              {t('Cancel')}
            </Button>
            <Button type="button" onClick={() => void launch(false)} disabled={!canLaunch}>
              {loading && <Loader2 className="animate-spin" />}
              {t(mode === 'observer' ? 'Open observers' : 'Open consumers')}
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
