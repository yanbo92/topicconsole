import { useCallback, useEffect, useMemo, useState } from 'react'
import { ChevronDown, ChevronRight, FolderOpen, Layers, Loader2, Plus, RefreshCw, Search, Star } from 'lucide-react'
import { toast } from 'sonner'

import { useI18n } from '@/shared/lib/i18n'
import { useReadOnlyMode } from '@/shared/lib/useReadOnlyMode'
import { useSystemResourcesVisibility } from '@/shared/lib/useSystemResourcesVisibility'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Checkbox } from '@/shared/ui/checkbox'
import { IconButton } from '@/shared/ui/icon-button'
import { Input } from '@/shared/ui/input'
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu'
import { isPulsarSystemTopic, TopicRow, type Topic } from '@entities/topic'
import { useProfileStore, type TopicGroup } from '@entities/profile'
import { ConsumeDialog } from '@features/topic-consume'
import { BatchOpenStreamsDialog } from '@features/batch-open-streams'
import { CreateTopicDialog } from '@features/topic-create'
import { TopicInfoDialog } from '@features/topic-info'
import { ObserveDialog } from '@features/topic-observe'
import { SearchDialog } from '@features/topic-search'
import { ProduceDialog } from '@features/message-produce'
import {
  DeleteTopic,
  EventsOn,
  ListProfiles,
  PinTopic,
  SaveTopicGroup,
  DeleteTopicGroup,
  StartTopicScan,
  StopMetadataScan,
  UnpinTopic,
} from '@shared/api'

interface TopicTarget {
  profileId: string
  profileName: string
  topic: string
  partitions?: number
}

interface Props {
  profileId: string
  profileName: string
  selectedTenant: string | null
  selectedNamespace: string | null
  selectedTopic: string | null
  onSelectedTopicChange: (topic: string | null) => void
}

type TopicBatchPayload = { items?: Topic[] }
type TopicMetadataPayload = { fullName: string; partitions: number; deleted: boolean }
type TopicMetadataBatchPayload = { items?: TopicMetadataPayload[] }
type ScanDonePayload = { cancelled: boolean; error?: string }

function parseFullTopicName(fullName: string): Pick<Topic, 'fullName' | 'name' | 'tenant' | 'namespace'> {
  const trimmed = fullName.trim()
  const raw = trimmed.startsWith('persistent://')
    ? trimmed.slice('persistent://'.length)
    : trimmed.startsWith('non-persistent://')
      ? trimmed.slice('non-persistent://'.length)
      : trimmed
  const parts = raw.split('/')
  if (parts.length < 3) {
    return {
      fullName,
      name: fullName,
      tenant: '',
      namespace: '',
    }
  }
  return {
    fullName,
    tenant: parts[0],
    namespace: parts[1],
    name: parts.slice(2).join('/'),
  }
}

export function TopicsTab({
  profileId,
  profileName,
  selectedTenant,
  selectedNamespace,
  selectedTopic,
  onSelectedTopicChange,
}: Props) {
  const { t } = useI18n()
  const { profiles } = useProfileStore()
  const [topics, setTopics] = useState<Topic[]>([])
  const [loadingTopics, setLoadingTopics] = useState(false)
  const [scanGeneration, setScanGeneration] = useState(0)
  const [search, setSearch] = useState('')
  const [regexEnabled, setRegexEnabled] = useState(false)
  const [minPartitions, setMinPartitions] = useState('')
  const [readOnlyMode] = useReadOnlyMode()
  const [showSystemResources] = useSystemResourcesVisibility()
  const showMutationActions = !readOnlyMode

  const [observeTarget, setObserveTarget] = useState<TopicTarget | null>(null)
  const [consumeTarget, setConsumeTarget] = useState<TopicTarget | null>(null)
  const [batchOpen, setBatchOpen] = useState(false)
  const [produceTarget, setProduceTarget] = useState<TopicTarget | null>(null)
  const [infoTarget, setInfoTarget] = useState<TopicTarget | null>(null)
  const [searchTarget, setSearchTarget] = useState<TopicTarget | null>(null)
  const [deleteTopicTarget, setDeleteTopicTarget] = useState<TopicTarget | null>(null)
  const [deletingTopic, setDeletingTopic] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)

  const [newGroupOpen, setNewGroupOpen] = useState(false)
  const [newGroupName, setNewGroupName] = useState('')
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set())

  const profile = profiles.find((p) => p.id === profileId)
  const topicGroups = profile?.topicGroups ?? []
  const pinnedTopics = profile?.pinnedTopics ?? []
  const pinnedSet = new Set(pinnedTopics)

  const refreshTopics = useCallback(() => {
    setScanGeneration((generation) => generation + 1)
  }, [])

  useEffect(() => {
    if (!selectedTenant || !selectedNamespace) {
      setTopics([])
      setLoadingTopics(false)
      return undefined
    }

    const requestID = typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random()}`
    let active = true
    setTopics([])
    setLoadingTopics(true)

    const unsubscribes = [
      EventsOn(`topics:batch:${requestID}`, (payload: TopicBatchPayload) => {
        if (!active) return
        setTopics(payload.items ?? [])
      }),
      EventsOn(`topics:metadata:${requestID}`, (payload: TopicMetadataBatchPayload) => {
        if (!active || !payload.items?.length) return
        const updates = new Map(payload.items.map((item) => [item.fullName, item]))
        setTopics((current) => current
          .filter((topic) => !updates.get(topic.fullName)?.deleted)
          .map((topic) => {
            const update = updates.get(topic.fullName)
            return update ? { ...topic, partitions: update.partitions } : topic
          }))
      }),
      EventsOn(`metadata:done:${requestID}`, (done: ScanDonePayload) => {
        if (!active) return
        setLoadingTopics(false)
        if (done.error) {
          toast.error(t('Failed to load topics'), { description: done.error })
        }
      }),
    ]

    void StartTopicScan(profileId, selectedTenant, selectedNamespace, requestID).catch((err) => {
      if (!active) return
      setLoadingTopics(false)
      toast.error(t('Failed to load topics'), { description: String(err) })
    })

    return () => {
      active = false
      for (const unsubscribe of unsubscribes) unsubscribe()
      void StopMetadataScan(requestID)
    }
  }, [profileId, scanGeneration, selectedNamespace, selectedTenant, t])

  const regexError = useMemo(() => {
    if (!regexEnabled || !search) return false
    try {
      new RegExp(search)
      return false
    } catch {
      return true
    }
  }, [regexEnabled, search])

  const matchesTopic = useCallback((topic: Topic) => {
    if (search && !regexError) {
      if (regexEnabled) {
        try {
          const re = new RegExp(search, 'i')
          if (!re.test(topic.name) && !re.test(topic.fullName)) return false
        } catch {
          return true
        }
      } else {
        const q = search.toLowerCase()
        if (!topic.name.toLowerCase().includes(q) && !topic.fullName.toLowerCase().includes(q)) return false
      }
    }

    const minP = parseInt(minPartitions, 10)
    if (minP > 0 && topic.partitions < minP) return false

    return true
  }, [minPartitions, regexEnabled, regexError, search])

  const matchesVisibleTopic = useCallback((topic: Topic) => {
    if (!showSystemResources && isPulsarSystemTopic(topic)) return false
    return matchesTopic(topic)
  }, [matchesTopic, showSystemResources])

  const topicMap = useMemo(() => {
    const map = new Map<string, Topic>()
    for (const topic of topics) {
      map.set(topic.fullName, topic)
    }
    return map
  }, [topics])

  const resolveTopic = useCallback((fullName: string): Topic => {
    const loaded = topicMap.get(fullName)
    if (loaded) return loaded
    return {
      ...parseFullTopicName(fullName),
      partitions: 1,
    }
  }, [topicMap])

  const isSelectedNamespaceTopic = useCallback((topic: Topic) => (
    Boolean(selectedTenant && selectedNamespace && topic.tenant === selectedTenant && topic.namespace === selectedNamespace)
  ), [selectedNamespace, selectedTenant])

  const makeTarget = (topic: Topic): TopicTarget => ({
    profileId,
    profileName,
    topic: topic.fullName,
    partitions: topic.partitions,
  })

  const openBatchDialog = () => {
    setBatchOpen(true)
  }

  const refreshProfile = async () => {
    const all = await ListProfiles()
    useProfileStore.getState().setProfiles(all ?? [])
  }

  const handleCreateGroup = async () => {
    if (!newGroupName.trim()) return
    try {
      const g: TopicGroup = { id: '', name: newGroupName.trim(), topics: [] }
      await SaveTopicGroup(profileId, g as any)
      await refreshProfile()
      setNewGroupName('')
      setNewGroupOpen(false)
    } catch (err) {
      toast.error(t('Failed to create group'), { description: String(err) })
    }
  }

  const handleDeleteGroup = async (groupId: string) => {
    try {
      await DeleteTopicGroup(profileId, groupId)
      await refreshProfile()
    } catch (err) {
      toast.error(t('Failed to delete group'), { description: String(err) })
    }
  }

  const handleAssignToGroup = async (groupId: string, fullTopicName: string) => {
    const group = topicGroups.find((g) => g.id === groupId)
    if (!group) return
    try {
      const updated: TopicGroup = { ...group, topics: Array.from(new Set([...group.topics, fullTopicName])) }
      await SaveTopicGroup(profileId, updated as any)
      await refreshProfile()
    } catch (err) {
      toast.error(t('Failed to assign topic to group'), { description: String(err) })
    }
  }

  const handleRemoveFromGroup = async (groupId: string, fullTopicName: string) => {
    const group = topicGroups.find((g) => g.id === groupId)
    if (!group) return
    try {
      const updated: TopicGroup = { ...group, topics: group.topics.filter((t) => t !== fullTopicName) }
      await SaveTopicGroup(profileId, updated as any)
      await refreshProfile()
    } catch (err) {
      toast.error(t('Failed to remove topic from group'), { description: String(err) })
    }
  }

  const handleTogglePin = async (topic: Topic) => {
    try {
      if (pinnedSet.has(topic.fullName)) {
        await UnpinTopic(profileId, topic.fullName)
      } else {
        await PinTopic(profileId, topic.fullName)
      }
      await refreshProfile()
    } catch (err) {
      toast.error(t('Failed to update pin'), { description: String(err) })
    }
  }

  const handleDeleteTopic = async () => {
    if (!deleteTopicTarget || readOnlyMode) return
    setDeletingTopic(true)
    try {
      await DeleteTopic(deleteTopicTarget.profileId, deleteTopicTarget.topic)
      toast.success(t('Topic deleted'))
      setDeleteTopicTarget(null)
      refreshTopics()
    } catch (err) {
      toast.error(t('Failed to delete topic'), { description: String(err) })
    } finally {
      setDeletingTopic(false)
    }
  }

  const renderTopicRow = (topic: Topic, groupId?: string) => (
    <div key={groupId ? `${groupId}:${topic.fullName}` : topic.fullName} className="group/topic flex items-center">
      <div className="min-w-0 flex-1">
        <TopicRow
          topic={topic}
          focused={selectedTopic === topic.fullName}
          pinned={pinnedSet.has(topic.fullName)}
          onSelect={() => onSelectedTopicChange(topic.fullName)}
          onObserve={() => setObserveTarget(makeTarget(topic))}
          onConsume={() => setConsumeTarget(makeTarget(topic))}
          onProduce={() => setProduceTarget(makeTarget(topic))}
          onSearch={() => setSearchTarget(makeTarget(topic))}
          onInfo={() => setInfoTarget(makeTarget(topic))}
          onDelete={() => setDeleteTopicTarget(makeTarget(topic))}
          onTogglePin={() => handleTogglePin(topic)}
          showMutationActions={showMutationActions}
        />
      </div>
      {topicGroups.length > 0 && !groupId && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className="shrink-0 rounded p-0.5 text-muted-foreground opacity-0 transition-opacity group-hover/topic:opacity-100 hover:bg-accent/60"
              aria-label="Add to group"
              onClick={(e) => e.stopPropagation()}
            >
              <FolderOpen className="h-3 w-3" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="text-xs">
            {topicGroups.map((g) => (
              <DropdownMenuItem key={g.id} onClick={() => handleAssignToGroup(g.id, topic.fullName)}>
                {g.name}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {groupId && (
        <button
          className="shrink-0 rounded p-0.5 text-[10px] text-muted-foreground opacity-0 transition-opacity group-hover/topic:opacity-100 hover:bg-accent/60"
          aria-label="Remove from group"
          onClick={() => handleRemoveFromGroup(groupId, topic.fullName)}
        >
          &times;
        </button>
      )}
    </div>
  )

  const visibleTopics = topics.filter(matchesVisibleTopic)
  const pinnedResolved = pinnedTopics
    .map(resolveTopic)
    .filter(isSelectedNamespaceTopic)
    .filter(matchesVisibleTopic)

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center gap-2 px-3 py-2">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder={regexEnabled ? 'Regex pattern...' : 'Search topics...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={cn('h-7 pl-7 text-xs', regexError && 'border-destructive focus-visible:ring-destructive')}
          />
        </div>
        <label className="flex cursor-pointer select-none items-center gap-1.5 text-xs text-muted-foreground">
          <Checkbox
            checked={regexEnabled}
            onCheckedChange={(v: boolean | 'indeterminate') => setRegexEnabled(v === true)}
            className="h-3.5 w-3.5"
          />
          Regex
        </label>
        <Input
          placeholder="Min partitions"
          type="number"
          min={0}
          value={minPartitions}
          onChange={(e) => setMinPartitions(e.target.value)}
          className="h-7 w-28 text-xs"
        />
        <Button variant="outline" size="sm" className="h-7 gap-1 text-xs" onClick={() => setNewGroupOpen(true)}>
          <FolderOpen className="h-3 w-3" />
          Group
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="h-7 gap-1 text-xs"
          onClick={openBatchDialog}
        >
          <Layers className="h-3 w-3" />
          {t('Batch')}
        </Button>
        {showMutationActions && (
          <Button
            variant="outline"
            size="sm"
            className="h-7 gap-1 text-xs"
            onClick={() => setCreateOpen(true)}
            disabled={!selectedTenant || !selectedNamespace}
          >
            <Plus className="h-3 w-3" />
            Topic
          </Button>
        )}
        <IconButton
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={refreshTopics}
          disabled={loadingTopics || !selectedTenant || !selectedNamespace}
          tooltip="Refresh topics"
        >
          {loadingTopics ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
        </IconButton>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
          <span>Topics</span>
          {selectedTenant && selectedNamespace && (
            <span className="font-mono text-[10px] text-foreground/70">{selectedTenant}/{selectedNamespace}</span>
          )}
        </div>

        {!selectedTenant || !selectedNamespace ? (
          <div className="flex h-full items-center justify-center text-center text-sm text-muted-foreground">
            Select a namespace from the left tree to load topics.
          </div>
        ) : loadingTopics && topics.length === 0 ? (
          <div className="flex items-center justify-center py-8 text-xs text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Loading topics...
          </div>
        ) : (
          <>
            {pinnedResolved.length > 0 && (
              <div className="mb-3">
                <div className="flex items-center gap-1 px-1 py-1">
                  <Star className="h-3 w-3 fill-yellow-500 text-yellow-500" />
                  <span className="text-xs font-medium text-foreground/80">Pinned</span>
                  <span className="ml-1 text-[10px] text-muted-foreground">({pinnedResolved.length})</span>
                </div>
                <div className="ml-4 space-y-0.5">{pinnedResolved.map((topic) => renderTopicRow(topic))}</div>
              </div>
            )}

            {topicGroups.map((group) => {
              const groupTopics = group.topics
                .map(resolveTopic)
                .filter(isSelectedNamespaceTopic)
                .filter(matchesVisibleTopic)
              const isCollapsed = collapsedGroups.has(group.id)

              return (
                <div key={group.id} className="mb-3">
                  <div className="flex items-center gap-1 px-1 py-1">
                    <button
                      onClick={() => setCollapsedGroups((prev) => {
                        const next = new Set(prev)
                        if (next.has(group.id)) next.delete(group.id)
                        else next.add(group.id)
                        return next
                      })}
                      className="rounded p-0.5 text-muted-foreground hover:bg-accent/60"
                    >
                      {isCollapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    </button>
                    <FolderOpen className="h-3 w-3 text-muted-foreground" />
                    <span className="text-xs font-medium text-foreground/80">{group.name}</span>
                    <span className="ml-1 text-[10px] text-muted-foreground">({groupTopics.length})</span>
                    <button
                      onClick={() => void handleDeleteGroup(group.id)}
                      className="ml-auto rounded p-0.5 text-[10px] text-muted-foreground/50 transition-colors hover:text-destructive"
                      aria-label="Delete group"
                    >
                      &times;
                    </button>
                  </div>
                  {!isCollapsed && (
                    <div className="ml-4">
                      {groupTopics.length === 0 ? (
                        <p className="px-2 py-1 text-[10px] text-muted-foreground/60">No topics in group</p>
                      ) : (
                        groupTopics.map((topic) => renderTopicRow(topic, group.id))
                      )}
                    </div>
                  )}
                </div>
              )
            })}

            {visibleTopics.length === 0 ? (
              <p className="px-2 py-8 text-center text-xs text-muted-foreground">
                {search ? `No topics match "${search}"` : 'No topics found.'}
              </p>
            ) : (
              <div className="space-y-0.5">{visibleTopics.map((topic) => renderTopicRow(topic))}</div>
            )}
          </>
        )}

        {regexError && (
          <p className="px-2 py-4 text-center text-xs text-muted-foreground">Invalid regex pattern</p>
        )}
      </div>

      {observeTarget && (
        <ObserveDialog {...observeTarget} open={Boolean(observeTarget)} onOpenChange={(v) => !v && setObserveTarget(null)} />
      )}
      {showMutationActions && consumeTarget && (
        <ConsumeDialog {...consumeTarget} open={Boolean(consumeTarget)} onOpenChange={(v) => !v && setConsumeTarget(null)} />
      )}
      <BatchOpenStreamsDialog
        open={batchOpen}
        onOpenChange={setBatchOpen}
        defaultProfileId={profileId}
        defaultTenant={selectedTenant}
        defaultNamespace={selectedNamespace}
        allowConsumers={showMutationActions}
      />
      {showMutationActions && produceTarget && (
        <ProduceDialog {...produceTarget} open={Boolean(produceTarget)} onOpenChange={(v) => !v && setProduceTarget(null)} />
      )}
      {searchTarget && (
        <SearchDialog {...searchTarget} open={Boolean(searchTarget)} onOpenChange={(v) => !v && setSearchTarget(null)} />
      )}
      {infoTarget && (
        <TopicInfoDialog {...infoTarget} open={Boolean(infoTarget)} onOpenChange={(v) => !v && setInfoTarget(null)} />
      )}

      {showMutationActions && (
        <CreateTopicDialog
          profileId={profileId}
          profileName={profileName}
          tenant={selectedTenant}
          namespace={selectedNamespace}
          open={createOpen}
          onOpenChange={setCreateOpen}
          onCreated={() => {
            setCreateOpen(false)
            refreshTopics()
          }}
        />
      )}

      {showMutationActions && deleteTopicTarget && (
        <AlertDialog open onOpenChange={(v) => !v && !deletingTopic && setDeleteTopicTarget(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t('Delete Topic')}</AlertDialogTitle>
              <AlertDialogDescription>
                {t('Delete topic')}{' '}
                <span className="font-mono break-all">{deleteTopicTarget.topic}</span>
                {t('? All data will be permanently lost.')}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={deletingTopic}>{t('Cancel')}</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                disabled={deletingTopic}
                onClick={(event) => {
                  event.preventDefault()
                  void handleDeleteTopic()
                }}
              >
                {deletingTopic ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {t('Delete')}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

      <Dialog open={newGroupOpen} onOpenChange={setNewGroupOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t('Create Topic Group')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1 text-xs text-muted-foreground">
              <p>
                <span className="font-medium text-foreground/80">{profileName}</span>
              </p>
            </div>
            <Input
              placeholder={t('Group name')}
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void handleCreateGroup()}
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setNewGroupOpen(false)}>
                {t('Cancel')}
              </Button>
              <Button onClick={() => void handleCreateGroup()} disabled={!newGroupName.trim()}>
                {t('Create')}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
