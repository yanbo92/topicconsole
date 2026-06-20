import { LayoutDashboard, Eye, Users, Search, X } from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import { Tooltip, TooltipTrigger, TooltipContent } from '@/shared/ui/tooltip'
import { useSessionStore } from '@entities/session'
import { useSearchStore } from '@entities/search'
import { StopSession, StopSearch } from '@shared/api'

type TabKind = 'stream' | 'search'

interface TabItem {
  id: string
  kind: TabKind
  topic: string
  mode?: 'observer' | 'consumer'
  subscriptionName?: string
}

interface Props {
  showDashboard?: boolean
  dashboardActive?: boolean
  onDashboardSelect?: () => void
}

export function SessionTabBar({
  showDashboard = false,
  dashboardActive = false,
  onDashboardSelect,
}: Props) {
  const { sessions, activeSessionId, setActiveSessionId, removeSession } = useSessionStore()
  const searchSessions = useSearchStore((s) => s.sessions)
  const activeSearchId = useSearchStore((s) => s.activeSearchId)
  const setActiveSearchId = useSearchStore((s) => s.setActiveSearchId)
  const removeSearchSession = useSearchStore((s) => s.removeSession)

  const streamTabs: TabItem[] = Object.values(sessions).map((s) => ({
    id: s.id,
    kind: 'stream',
    topic: s.topic,
    mode: s.mode,
    subscriptionName: s.subscriptionName,
  }))

  const searchTabs: TabItem[] = Object.values(searchSessions).map((s) => ({
    id: s.id,
    kind: 'search',
    topic: s.topic,
  }))

  const allTabs = [...streamTabs, ...searchTabs]

  if (allTabs.length === 0 && !showDashboard) return null

  const activeId = activeSearchId ?? activeSessionId

  const handleSelect = (tab: TabItem) => {
    if (tab.kind === 'search') {
      setActiveSearchId(tab.id)
      setActiveSessionId(null)
    } else {
      setActiveSessionId(tab.id)
      setActiveSearchId(null)
    }
  }

  const handleClose = async (tab: TabItem, e: React.MouseEvent) => {
    e.stopPropagation()
    if (tab.kind === 'search') {
      await StopSearch(tab.id)
      removeSearchSession(tab.id)
    } else {
      await StopSession(tab.id)
      removeSession(tab.id)
    }
  }

  return (
    <div
      role="tablist"
      aria-label="Workspace tabs"
      className="flex h-9 shrink-0 items-end overflow-x-auto border-b border-border bg-muted/30 px-2 pt-1"
    >
      {showDashboard && (
        <button
          type="button"
          role="tab"
          aria-selected={dashboardActive}
          onClick={onDashboardSelect}
          className={cn(
            'flex h-8 max-w-[180px] items-center gap-1.5 rounded-t-md border border-b-0 px-3 text-xs transition-colors',
            dashboardActive
              ? 'border-border bg-background text-foreground'
              : 'border-transparent text-muted-foreground hover:bg-background/70 hover:text-foreground',
          )}
        >
          <LayoutDashboard className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <span className="truncate">Dashboard</span>
        </button>
      )}
      {allTabs.map((tab) => (
        <div
          key={tab.id}
          className={cn(
            'group flex h-8 max-w-[280px] items-center rounded-t-md border border-b-0 text-xs transition-colors',
            tab.id === activeId
              ? 'border-border bg-background text-foreground'
              : 'border-transparent text-muted-foreground hover:bg-background/70 hover:text-foreground',
          )}
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab.id === activeId}
            onClick={() => handleSelect(tab)}
            className="flex h-full min-w-0 items-center gap-1.5 px-3"
          >
            {tab.kind === 'search' ? (
              <Search className="h-3.5 w-3.5 shrink-0 text-orange-500/70" />
            ) : tab.mode === 'consumer' ? (
              <Users className="h-3.5 w-3.5 shrink-0 text-primary/70" />
            ) : (
              <Eye className="h-3.5 w-3.5 shrink-0 text-primary/70" />
            )}
            <span className="truncate font-mono">{tab.topic}</span>
            {tab.kind === 'stream' && tab.mode === 'consumer' && tab.subscriptionName && (
              <span className="max-w-[80px] truncate text-muted-foreground/60">
                {tab.subscriptionName}
              </span>
            )}
            {tab.kind === 'search' && (
              <span className="text-[10px] text-orange-500/60">search</span>
            )}
          </button>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={(e) => handleClose(tab, e)}
                className="mr-2 rounded p-0.5 transition-colors hover:bg-destructive/10 hover:text-destructive"
                aria-label="Close session"
              >
                <X className="h-3 w-3" />
              </button>
            </TooltipTrigger>
            <TooltipContent>Close session</TooltipContent>
          </Tooltip>
        </div>
      ))}
    </div>
  )
}
