import { LayoutDashboard, Eye, Users, Search, X } from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import { Tooltip, TooltipTrigger, TooltipContent } from '@/shared/ui/tooltip'
import { useSessionStore } from '@entities/session'
import { useSearchStore } from '@entities/search'
import { StopSession, StopSearch } from '@shared/api'

type TabKind = 'dashboard' | 'stream' | 'search'

export interface DashboardWorkspaceTab {
  id: string
  profileId: string
  profileName: string
  tenant: string
  namespace: string
}

export interface ActiveWorkspaceRef {
  kind: TabKind
  id: string
}

interface TabItem {
  id: string
  kind: TabKind
  profileId: string
  profileName: string
  topic?: string
  tenant?: string
  namespace?: string
  mode?: 'observer' | 'consumer'
  subscriptionName?: string
}

interface Props {
  profileId?: string
  dashboardTabs?: DashboardWorkspaceTab[]
  activeWorkspace?: ActiveWorkspaceRef | null
  onDashboardSelect?: (tab: DashboardWorkspaceTab) => void
  onDashboardClose?: (tab: DashboardWorkspaceTab) => void
  onWorkspaceSelect?: (workspace: ActiveWorkspaceRef, profileId: string) => void
  onWorkspaceClose?: (workspace: ActiveWorkspaceRef, profileId: string) => void
}

export function SessionTabBar({
  profileId,
  dashboardTabs = [],
  activeWorkspace,
  onDashboardSelect,
  onDashboardClose,
  onWorkspaceSelect,
  onWorkspaceClose,
}: Props) {
  const { sessions, activeSessionId, setActiveSessionId, removeSession } = useSessionStore()
  const searchSessions = useSearchStore((s) => s.sessions)
  const activeSearchId = useSearchStore((s) => s.activeSearchId)
  const setActiveSearchId = useSearchStore((s) => s.setActiveSearchId)
  const removeSearchSession = useSearchStore((s) => s.removeSession)

  const dashboardItems: TabItem[] = dashboardTabs.map((tab) => ({
    id: tab.id,
    kind: 'dashboard',
    profileId: tab.profileId,
    profileName: tab.profileName,
    tenant: tab.tenant,
    namespace: tab.namespace,
  }))

  const streamTabs: TabItem[] = Object.values(sessions)
    .filter((s) => !profileId || s.profileId === profileId)
    .map((s) => ({
      id: s.id,
      kind: 'stream',
      profileId: s.profileId,
      profileName: s.profileName,
      topic: s.topic,
      mode: s.mode,
      subscriptionName: s.subscriptionName,
    }))

  const searchTabs: TabItem[] = Object.values(searchSessions)
    .filter((s) => !profileId || s.profileId === profileId)
    .map((s) => ({
      id: s.id,
      kind: 'search',
      profileId: s.profileId,
      profileName: s.profileName,
      topic: s.topic,
    }))

  const allTabs = [...dashboardItems, ...streamTabs, ...searchTabs]

  if (allTabs.length === 0) return null

  const fallbackActiveId = activeSearchId ?? activeSessionId
  const isActive = (tab: TabItem) =>
    activeWorkspace
      ? activeWorkspace.kind === tab.kind && activeWorkspace.id === tab.id
      : tab.id === fallbackActiveId

  const handleSelect = (tab: TabItem) => {
    if (tab.kind === 'dashboard') {
      const dashboard = dashboardTabs.find((item) => item.id === tab.id)
      if (dashboard) onDashboardSelect?.(dashboard)
    } else if (tab.kind === 'search') {
      setActiveSearchId(tab.id)
      setActiveSessionId(null)
      onWorkspaceSelect?.({ kind: 'search', id: tab.id }, tab.profileId)
    } else {
      setActiveSessionId(tab.id)
      setActiveSearchId(null)
      onWorkspaceSelect?.({ kind: 'stream', id: tab.id }, tab.profileId)
    }
  }

  const handleClose = async (tab: TabItem, e: React.MouseEvent) => {
    e.stopPropagation()
    if (tab.kind === 'dashboard') {
      const dashboard = dashboardTabs.find((item) => item.id === tab.id)
      if (dashboard) onDashboardClose?.(dashboard)
    } else if (tab.kind === 'search') {
      await StopSearch(tab.id)
      removeSearchSession(tab.id)
      onWorkspaceClose?.({ kind: 'search', id: tab.id }, tab.profileId)
    } else {
      await StopSession(tab.id)
      removeSession(tab.id)
      onWorkspaceClose?.({ kind: 'stream', id: tab.id }, tab.profileId)
    }
  }

  return (
    <div
      role="tablist"
      aria-label="Workspace tabs"
      className="flex h-9 shrink-0 items-end overflow-x-auto border-b border-border bg-muted/30 px-2 pt-1"
    >
      {allTabs.map((tab) => (
        <div
          key={tab.id}
          className={cn(
            'group flex h-8 max-w-[280px] items-center rounded-t-md border border-b-0 text-xs transition-colors',
            isActive(tab)
              ? 'border-border bg-background text-foreground'
              : 'border-transparent text-muted-foreground hover:bg-background/70 hover:text-foreground',
          )}
        >
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                role="tab"
                aria-selected={isActive(tab)}
                onClick={() => handleSelect(tab)}
                className="flex h-full min-w-0 items-center gap-1.5 px-3"
              >
                {tab.kind === 'dashboard' ? (
                  <LayoutDashboard className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                ) : tab.kind === 'search' ? (
                  <Search className="h-3.5 w-3.5 shrink-0 text-orange-500/70" />
                ) : tab.mode === 'consumer' ? (
                  <Users className="h-3.5 w-3.5 shrink-0 text-primary/70" />
                ) : (
                  <Eye className="h-3.5 w-3.5 shrink-0 text-primary/70" />
                )}
                {tab.kind === 'dashboard' ? (
                  <span className="truncate font-mono">{tab.tenant}/{tab.namespace}</span>
                ) : (
                  <span className="truncate font-mono">{tab.topic}</span>
                )}
                {tab.kind === 'stream' && tab.mode === 'consumer' && tab.subscriptionName && (
                  <span className="max-w-[80px] truncate text-muted-foreground/60">
                    {tab.subscriptionName}
                  </span>
                )}
                {tab.kind === 'search' && (
                  <span className="text-[10px] text-orange-500/60">search</span>
                )}
              </button>
            </TooltipTrigger>
            <TooltipContent>
              {tab.kind === 'dashboard'
                ? `${tab.profileName} / ${tab.tenant}/${tab.namespace}`
                : `${tab.profileName} / ${tab.topic}${tab.subscriptionName ? ` / ${tab.subscriptionName}` : ''}`}
            </TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={(e) => handleClose(tab, e)}
                className="mr-2 rounded p-0.5 transition-colors hover:bg-destructive/10 hover:text-destructive"
                aria-label={tab.kind === 'dashboard' ? 'Close dashboard' : 'Close session'}
              >
                <X className="h-3 w-3" />
              </button>
            </TooltipTrigger>
            <TooltipContent>
              {tab.kind === 'dashboard' ? 'Close dashboard' : 'Close session'}
            </TooltipContent>
          </Tooltip>
        </div>
      ))}
    </div>
  )
}
