import { useState, useEffect, useCallback, useMemo } from 'react'
import { RefreshCw, Loader2, Plus, ChevronRight, ChevronDown, FolderOpen, Search, Star, Database } from 'lucide-react'
import { toast } from 'sonner'

import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { IconButton } from '@/shared/ui/icon-button'
import { Input } from '@/shared/ui/input'
import { Checkbox } from '@/shared/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/shared/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu'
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
import { TopicRow, type Topic } from '@entities/topic'
import { useProfileStore, type TopicGroup } from '@entities/profile'
import { ObserveDialog } from '@features/topic-observe'
import { ConsumeDialog } from '@features/topic-consume'
import { ProduceDialog } from '@features/message-produce'
import { TopicInfoDialog } from '@features/topic-info'
import { CreateTopicDialog } from '@features/topic-create'
import { SearchDialog } from '@features/topic-search'
import {
  ListTenants,
  ListNamespaces,
  ListTopics,
  DeleteTopic,
  SaveTopicGroup,
  DeleteTopicGroup,
  ListProfiles,
  InvalidateTopicsCache,
  PinTopic,
  UnpinTopic,
  type broker as brokerModel,
} from '@shared/api'

interface TopicTarget {
  profileId: string
  profileName: string
  topic: string
}

interface Props {
  profileId: string
  profileName: string
  selectedTenant: string | null
  selectedNamespace: string | null
  onNamespaceSelect: (tenant: string, namespace: string) => void
}

function namespaceKey(tenant: string, namespace: string) {
  return `${tenant}/${namespace}`
}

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
      fullName: fullName,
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

export function ResourceTree({
  profileId,
  profileName,
  selectedTenant,
  selectedNamespace,
  onNamespaceSelect,
}: Props) {
  const { profiles } = useProfileStore()
  const [tenants, setTenants] = useState<string[]>([])
  const [loadingTenants, setLoadingTenants] = useState(false)
  const [namespacesByTenant, setNamespacesByTenant] = useState<Record<string, brokerModel.Namespace[]>>({})
  const [loadingNamespaces, setLoadingNamespaces] = useState<Record<string, boolean>>({})
  const [topicsByNamespace, setTopicsByNamespace] = useState<Record<string, Topic[]>>({})
  const [loadingTopics, setLoadingTopics] = useState<Record<string, boolean>>({})
  const [search, setSearch] = useState('')
  const [regexEnabled, setRegexEnabled] = useState(false)
  const [minPartitions, setMinPartitions] = useState('')

  const [observeTarget, setObserveTarget] = useState<TopicTarget | null>(null)
  const [consumeTarget, setConsumeTarget] = useState<TopicTarget | null>(null)
  const [produceTarget, setProduceTarget] = useState<TopicTarget | null>(null)
  const [infoTarget, setInfoTarget] = useState<TopicTarget | null>(null)
  const [searchTarget, setSearchTarget] = useState<TopicTarget | null>(null)
  const [deleteTopicTarget, setDeleteTopicTarget] = useState<TopicTarget | null>(null)
  const [createOpen, setCreateOpen] = useState(false)

  const [newGroupOpen, setNewGroupOpen] = useState(false)
  const [newGroupName, setNewGroupName] = useState('')

  const [expandedTenants, setExpandedTenants] = useState<Set<string>>(new Set())
  const [expandedNamespaces, setExpandedNamespaces] = useState<Set<string>>(new Set())
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set())

  const profile = profiles.find((p) => p.id === profileId)
  const topicGroups = profile?.topicGroups ?? []
  const pinnedTopics = profile?.pinnedTopics ?? []

  const loadTenants = useCallback(async () => {
    setLoadingTenants(true)
    try {
      const result = await ListTenants(profileId)
      setTenants(result ?? [])
    } catch (err) {
      setTenants([])
      toast.error('Failed to load topics', { description: String(err) })
    } finally {
      setLoadingTenants(false)
    }
  }, [profileId])

  const loadNamespaces = useCallback(async (tenant: string) => {
    setLoadingNamespaces((prev) => ({ ...prev, [tenant]: true }))
    try {
      const result = await ListNamespaces(profileId, tenant)
      setNamespacesByTenant((prev) => ({ ...prev, [tenant]: (result ?? []) as unknown as brokerModel.Namespace[] }))
    } catch (err) {
      toast.error('Failed to load topics', { description: String(err) })
    } finally {
      setLoadingNamespaces((prev) => ({ ...prev, [tenant]: false }))
    }
  }, [profileId])

  const loadTopicsForNamespace = useCallback(async (tenant: string, namespace: string, force?: boolean) => {
    const key = namespaceKey(tenant, namespace)
    setLoadingTopics((prev) => ({ ...prev, [key]: true }))
    try {
      if (force) {
        await InvalidateTopicsCache(profileId, tenant, namespace)
      }
      const result = await ListTopics(profileId, tenant, namespace)
      setTopicsByNamespace((prev) => ({ ...prev, [key]: result ?? [] }))
    } catch (err) {
      setTopicsByNamespace((prev) => ({ ...prev, [key]: [] }))
      toast.error('Failed to load topics', { description: String(err) })
    } finally {
      setLoadingTopics((prev) => ({ ...prev, [key]: false }))
    }
  }, [profileId])

  useEffect(() => {
    void loadTenants()
  }, [loadTenants])

  const regexError = useMemo(() => {
    if (!regexEnabled || !search) return false
    try {
      new RegExp(search)
      return false
    } catch {
      return true
    }
  }, [search, regexEnabled])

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
    if (minP > 0 && topic.partitions < minP) {
      return false
    }

    return true
  }, [minPartitions, regexEnabled, regexError, search])

  const topicMap = useMemo(() => {
    const map = new Map<string, Topic>()
    for (const topics of Object.values(topicsByNamespace)) {
      for (const topic of topics) {
        map.set(topic.fullName, topic)
      }
    }
    return map
  }, [topicsByNamespace])

  const resolveTopic = useCallback((fullName: string): Topic => {
    const loaded = topicMap.get(fullName)
    if (loaded) return loaded
    const parsed = parseFullTopicName(fullName)
    return {
      ...parsed,
      partitions: 1,
    }
  }, [topicMap])

  const makeTarget = (topic: Topic): TopicTarget => ({
    profileId,
    profileName,
    topic: topic.fullName,
  })

  const pinnedSet = new Set(pinnedTopics)

  const toggleTenant = async (tenant: string) => {
    const willExpand = !expandedTenants.has(tenant)
    setExpandedTenants((prev) => {
      const next = new Set(prev)
      if (willExpand) next.add(tenant)
      else next.delete(tenant)
      return next
    })
    if (willExpand && !namespacesByTenant[tenant] && !loadingNamespaces[tenant]) {
      await loadNamespaces(tenant)
    }
  }

  const toggleNamespace = async (tenant: string, namespace: string) => {
    const key = namespaceKey(tenant, namespace)
    const willExpand = !expandedNamespaces.has(key)
    setExpandedNamespaces((prev) => {
      const next = new Set(prev)
      if (willExpand) next.add(key)
      else next.delete(key)
      return next
    })
    onNamespaceSelect(tenant, namespace)
    if (willExpand && !topicsByNamespace[key] && !loadingTopics[key]) {
      await loadTopicsForNamespace(tenant, namespace)
    }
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
      toast.error('Failed to create group', { description: String(err) })
    }
  }

  const handleDeleteGroup = async (groupId: string) => {
    try {
      await DeleteTopicGroup(profileId, groupId)
      await refreshProfile()
    } catch (err) {
      toast.error('Failed to delete group', { description: String(err) })
    }
  }

  const handleAssignToGroup = async (groupId: string, fullTopicName: string) => {
    const group = topicGroups.find((g) => g.id === groupId)
    if (!group) return
    try {
      const topics = Array.from(new Set([...group.topics, fullTopicName]))
      const updated: TopicGroup = { ...group, topics }
      await SaveTopicGroup(profileId, updated as any)
      await refreshProfile()
    } catch (err) {
      toast.error('Failed to assign topic to group', { description: String(err) })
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
      toast.error('Failed to remove topic from group', { description: String(err) })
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
      toast.error('Failed to update pin', { description: String(err) })
    }
  }

  const refreshProfile = async () => {
    const all = await ListProfiles()
    useProfileStore.getState().setProfiles(all ?? [])
  }

  const refreshCurrentNamespace = async () => {
    await loadTenants()
    if (selectedTenant && !namespacesByTenant[selectedTenant] && !loadingNamespaces[selectedTenant]) {
      await loadNamespaces(selectedTenant)
    }
    if (selectedTenant && selectedNamespace) {
      await loadTopicsForNamespace(selectedTenant, selectedNamespace, true)
    }
  }

  const renderTopicRow = (topic: Topic, groupId?: string) => (
    <div key={groupId ? `${groupId}:${topic.fullName}` : topic.fullName} className="group/topic flex items-center">
      <div className="min-w-0 flex-1">
        <TopicRow
          topic={topic}
          pinned={pinnedSet.has(topic.fullName)}
          onObserve={() => setObserveTarget(makeTarget(topic))}
          onConsume={() => setConsumeTarget(makeTarget(topic))}
          onProduce={() => setProduceTarget(makeTarget(topic))}
          onSearch={() => setSearchTarget(makeTarget(topic))}
          onInfo={() => setInfoTarget(makeTarget(topic))}
          onDelete={() => setDeleteTopicTarget(makeTarget(topic))}
          onTogglePin={() => handleTogglePin(topic)}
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
              <DropdownMenuItem
                key={g.id}
                onClick={() => handleAssignToGroup(g.id, topic.fullName)}
              >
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

  const pinnedResolved = pinnedTopics.map(resolveTopic).filter(matchesTopic)

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 flex-col gap-2 px-3 py-2">
        <div className="relative w-full flex-1">
          <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder={regexEnabled ? 'Regex pattern...' : 'Search topics...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={cn('h-7 pl-7 text-xs', regexError && 'border-destructive focus-visible:ring-destructive')}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex cursor-pointer select-none items-center gap-1.5 text-xs text-muted-foreground">
            <Checkbox
              checked={regexEnabled}
              onCheckedChange={(v) => setRegexEnabled(v === true)}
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
          <Button variant="outline" size="sm" className="h-7 gap-1 px-2 text-xs" onClick={() => setNewGroupOpen(true)}>
            <FolderOpen className="h-3 w-3" />
            Group
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-7 gap-1 px-2 text-xs"
            onClick={() => setCreateOpen(true)}
            disabled={!selectedTenant || !selectedNamespace}
          >
            <Plus className="h-3 w-3" />
            Topic
          </Button>
          <IconButton
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => void refreshCurrentNamespace()}
            disabled={loadingTenants}
            tooltip="Refresh topics"
          >
            {loadingTenants ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
          </IconButton>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {pinnedResolved.length > 0 && (
          <div className="mb-3">
            <div className="flex items-center gap-1 px-1 py-1">
              <Star className="h-3 w-3 fill-yellow-500 text-yellow-500" />
              <span className="text-xs font-medium text-foreground/80">Pinned</span>
              <span className="ml-1 text-[10px] text-muted-foreground">({pinnedResolved.length})</span>
            </div>
            <div className="ml-4 space-y-0.5">
              {pinnedResolved.map((topic) => renderTopicRow(topic))}
            </div>
          </div>
        )}

        {topicGroups.map((group) => {
          const groupTopics = group.topics.map(resolveTopic).filter(matchesTopic)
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

        <div className="mb-2 flex items-center gap-1 px-1 py-1 text-xs font-medium text-muted-foreground">
          <Database className="h-3.5 w-3.5" />
          <span>Pulsar</span>
          {selectedTenant && selectedNamespace && (
            <span className="ml-2 font-mono text-[10px] text-foreground/70">
              {selectedTenant}/{selectedNamespace}
            </span>
          )}
        </div>

        {loadingTenants ? (
          <div className="flex items-center justify-center py-8 text-xs text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Loading topics...
          </div>
        ) : tenants.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-8 text-xs text-muted-foreground">
            <p>No topics found.</p>
          </div>
        ) : (
          <div className="space-y-1">
            {tenants.map((tenant) => {
              const tenantExpanded = expandedTenants.has(tenant)
              const namespaces = namespacesByTenant[tenant] ?? []
              const tenantSelected = selectedTenant === tenant

              return (
                <div key={tenant}>
                  <button
                    className={cn(
                      'flex w-full items-center gap-1 rounded px-1.5 py-1 text-left text-xs hover:bg-accent/40',
                      tenantSelected && 'bg-accent/30',
                    )}
                    onClick={() => void toggleTenant(tenant)}
                  >
                    {tenantExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                    <Database className="h-3 w-3 text-muted-foreground" />
                    <span className="font-medium">{tenant}</span>
                    {loadingNamespaces[tenant] && <Loader2 className="ml-1 h-3 w-3 animate-spin" />}
                  </button>

                  {tenantExpanded && (
                    <div className="ml-4 space-y-1">
                      {namespaces.map((ns) => {
                        const key = namespaceKey(tenant, ns.name)
                        const nsExpanded = expandedNamespaces.has(key)
                        const nsSelected = selectedTenant === tenant && selectedNamespace === ns.name
                        const topics = (topicsByNamespace[key] ?? []).filter(matchesTopic)

                        return (
                          <div key={ns.fullName}>
                            <button
                              className={cn(
                                'flex w-full items-center gap-1 rounded px-1.5 py-1 text-left text-xs hover:bg-accent/40',
                                nsSelected && 'bg-accent/40 text-foreground',
                              )}
                              onClick={() => void toggleNamespace(tenant, ns.name)}
                            >
                              {nsExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                              <FolderOpen className="h-3 w-3 text-muted-foreground" />
                              <span>{ns.name}</span>
                              {loadingTopics[key] && <Loader2 className="ml-1 h-3 w-3 animate-spin" />}
                            </button>

                            {nsExpanded && (
                              <div className="ml-4">
                                {loadingTopics[key] ? (
                                  <div className="flex items-center py-2 text-xs text-muted-foreground">
                                    <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                                    Loading topics...
                                  </div>
                                ) : topics.length === 0 ? (
                                  <p className="px-2 py-1 text-[10px] text-muted-foreground/60">
                                    {search ? `No topics match "${search}"` : 'No topics found.'}
                                  </p>
                                ) : (
                                  topics.map((topic) => renderTopicRow(topic))
                                )}
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {regexError && (
          <p className="px-2 py-4 text-center text-xs text-muted-foreground">
            Invalid regex pattern
          </p>
        )}
      </div>

      {observeTarget && (
        <ObserveDialog
          {...observeTarget}
          open={Boolean(observeTarget)}
          onOpenChange={(v) => !v && setObserveTarget(null)}
        />
      )}

      {consumeTarget && (
        <ConsumeDialog
          {...consumeTarget}
          open={Boolean(consumeTarget)}
          onOpenChange={(v) => !v && setConsumeTarget(null)}
        />
      )}

      {produceTarget && (
        <ProduceDialog
          {...produceTarget}
          open={Boolean(produceTarget)}
          onOpenChange={(v) => !v && setProduceTarget(null)}
        />
      )}

      {searchTarget && (
        <SearchDialog
          {...searchTarget}
          open={Boolean(searchTarget)}
          onOpenChange={(v) => !v && setSearchTarget(null)}
        />
      )}

      {infoTarget && (
        <TopicInfoDialog
          {...infoTarget}
          open={Boolean(infoTarget)}
          onOpenChange={(v) => !v && setInfoTarget(null)}
        />
      )}

      <CreateTopicDialog
        profileId={profileId}
        tenant={selectedTenant}
        namespace={selectedNamespace}
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={() => {
          setCreateOpen(false)
          if (selectedTenant && selectedNamespace) {
            void loadTopicsForNamespace(selectedTenant, selectedNamespace, true)
          }
        }}
      />

      {deleteTopicTarget && (
        <AlertDialog open onOpenChange={(v) => !v && setDeleteTopicTarget(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Topic</AlertDialogTitle>
              <AlertDialogDescription>
                Delete topic <span className="font-mono">{deleteTopicTarget.topic}</span>? All data will be permanently lost.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={async () => {
                  await DeleteTopic(deleteTopicTarget.profileId, deleteTopicTarget.topic)
                  setDeleteTopicTarget(null)
                  if (selectedTenant && selectedNamespace) {
                    await loadTopicsForNamespace(selectedTenant, selectedNamespace, true)
                  }
                }}
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

      <Dialog open={newGroupOpen} onOpenChange={setNewGroupOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Create Topic Group</DialogTitle>
          </DialogHeader>
          <Input
            placeholder="Group name"
            value={newGroupName}
            onChange={(e) => setNewGroupName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void handleCreateGroup()}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewGroupOpen(false)}>Cancel</Button>
            <Button onClick={() => void handleCreateGroup()} disabled={!newGroupName.trim()}>Create</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
