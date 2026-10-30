import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, LayoutDashboard, Eye, Users, Search, X } from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import { useI18n } from '@/shared/lib/i18n'
import { useMultiLineTabs } from '@/shared/lib/useMultiLineTabs'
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
  dashboardTabs?: DashboardWorkspaceTab[]
  activeWorkspace?: ActiveWorkspaceRef | null
  onDashboardSelect?: (tab: DashboardWorkspaceTab) => void
  onDashboardClose?: (tab: DashboardWorkspaceTab) => void
  onWorkspaceSelect?: (workspace: ActiveWorkspaceRef) => void
  onWorkspaceClose?: (workspace: ActiveWorkspaceRef) => void
}

type Translate = (key: string) => string

function shortTopicName(topic?: string): string {
  const trimmed = topic?.trim() ?? ''
  if (!trimmed) return ''

  const raw = trimmed.startsWith('persistent://')
    ? trimmed.slice('persistent://'.length)
    : trimmed.startsWith('non-persistent://')
      ? trimmed.slice('non-persistent://'.length)
      : trimmed
  const parts = raw.split('/')
  if (parts.length < 3) return trimmed

  return parts.slice(2).join('/') || trimmed
}

function tabResourceLabel(tab: TabItem): string {
  if (tab.kind === 'dashboard') {
    return [tab.tenant, tab.namespace].filter(Boolean).join('/') || tab.profileName
  }
  return shortTopicName(tab.topic)
}

function tabDetailLabel(tab: TabItem, t: Translate): string | null {
  if (tab.kind === 'dashboard') return null
  if (tab.kind === 'search') return t('Search')
  if (tab.mode === 'consumer') return tab.subscriptionName || t('Consume')
  return t('Observe')
}

function tabTooltipLabel(tab: TabItem, t: Translate): string {
  if (tab.kind === 'dashboard') {
    return `${tab.profileName} / ${tab.tenant}/${tab.namespace}`
  }

  const detail = tab.kind === 'search'
    ? t('Search')
    : tab.mode === 'consumer'
      ? tab.subscriptionName
        ? `${t('Subscription')}: ${tab.subscriptionName}`
        : t('Consume')
      : t('Observe')

  return `${tab.profileName} / ${tab.topic ?? ''} / ${detail}`
}

export function SessionTabBar({
  dashboardTabs = [],
  activeWorkspace,
  onDashboardSelect,
  onDashboardClose,
  onWorkspaceSelect,
  onWorkspaceClose,
}: Props) {
  const { t } = useI18n()
  const [multiLineTabs] = useMultiLineTabs()
  const tabListRef = useRef<HTMLDivElement | null>(null)
  const tabRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const lastScrolledActiveIdRef = useRef<string | null>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)
  const { sessions, activeSessionId, setActiveSessionId, removeSession } = useSessionStore()
  const searchSessions = useSearchStore((s) => s.sessions)
  const activeSearchId = useSearchStore((s) => s.activeSearchId)
  const setActiveSearchId = useSearchStore((s) => s.setActiveSearchId)
  const removeSearchSession = useSearchStore((s) => s.removeSession)

  const dashboardItems = useMemo<TabItem[]>(
    () => dashboardTabs.map((tab) => ({
      id: tab.id,
      kind: 'dashboard',
      profileId: tab.profileId,
      profileName: tab.profileName,
      tenant: tab.tenant,
      namespace: tab.namespace,
    })),
    [dashboardTabs],
  )

  const streamTabs = useMemo<TabItem[]>(
    () => Object.values(sessions).map((s) => ({
      id: s.id,
      kind: 'stream',
      profileId: s.profileId,
      profileName: s.profileName,
      topic: s.topic,
      mode: s.mode,
      subscriptionName: s.subscriptionName,
    })),
    [sessions],
  )

  const searchTabs = useMemo<TabItem[]>(
    () => Object.values(searchSessions).map((s) => ({
      id: s.id,
      kind: 'search',
      profileId: s.profileId,
      profileName: s.profileName,
      topic: s.topic,
    })),
    [searchSessions],
  )

  const allTabs = useMemo(
    () => [...dashboardItems, ...streamTabs, ...searchTabs],
    [dashboardItems, searchTabs, streamTabs],
  )
  const fallbackActiveId = activeSearchId ?? activeSessionId
  const isActive = (tab: TabItem) =>
    activeWorkspace
      ? activeWorkspace.kind === tab.kind && activeWorkspace.id === tab.id
      : tab.id === fallbackActiveId

  const updateScrollButtons = () => {
    const container = tabListRef.current
    if (!container) {
      setCanScrollLeft(false)
      setCanScrollRight(false)
      return
    }

    const maxScrollLeft = container.scrollWidth - container.clientWidth
    setCanScrollLeft(container.scrollLeft > 0)
    setCanScrollRight(maxScrollLeft > 0 && container.scrollLeft < maxScrollLeft - 1)
  }

  useEffect(() => {
    const activeTab = allTabs.find((tab) => isActive(tab))
    const container = tabListRef.current
    if (!container) return

    const activeId = activeTab?.id ?? null
    // Only auto-scroll when the active tab actually changes. Otherwise a new
    // reference for `allTabs` on every incoming message batch would keep
    // snapping the scroll back to the active tab while the user is scrolling
    // through other tabs.
    if (activeTab && activeId !== lastScrolledActiveIdRef.current) {
      const tabNode = tabRefs.current[activeTab.id]
      if (tabNode) {
        const tabLeft = tabNode.offsetLeft
        const tabRight = tabLeft + tabNode.offsetWidth
        const visibleLeft = container.scrollLeft
        const visibleRight = visibleLeft + container.clientWidth

        if (tabLeft < visibleLeft) {
          container.scrollTo({ left: tabLeft, behavior: 'smooth' })
        } else if (tabRight > visibleRight) {
          container.scrollTo({
            left: tabRight - container.clientWidth,
            behavior: 'smooth',
          })
        }
      }
    }
    lastScrolledActiveIdRef.current = activeId

    const timer = window.setTimeout(updateScrollButtons, 180)
    return () => window.clearTimeout(timer)
  }, [activeWorkspace, activeSearchId, activeSessionId, allTabs])

  useEffect(() => {
    updateScrollButtons()

    const container = tabListRef.current
    if (!container) return

    const handleScroll = () => updateScrollButtons()
    container.addEventListener('scroll', handleScroll, { passive: true })

    const observer = new ResizeObserver(() => updateScrollButtons())
    observer.observe(container)

    return () => {
      container.removeEventListener('scroll', handleScroll)
      observer.disconnect()
    }
  }, [allTabs])

  if (allTabs.length === 0) return null

  const scrollTabs = (direction: 'left' | 'right') => {
    const container = tabListRef.current
    if (!container) return
    const delta = Math.max(container.clientWidth * 0.6, 160)
    container.scrollBy({
      left: direction === 'left' ? -delta : delta,
      behavior: 'smooth',
    })
  }

  const handleWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    const container = tabListRef.current
    if (!container) return

    const rawDelta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
    const multiplier = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? container.clientWidth : 1
    const delta = rawDelta * multiplier
    const maxScrollLeft = container.scrollWidth - container.clientWidth
    const canScroll = delta < 0 ? container.scrollLeft > 0 : container.scrollLeft < maxScrollLeft - 1
    if (!delta || !canScroll) return

    event.preventDefault()
    container.scrollBy({ left: delta, behavior: 'auto' })
  }

  const handleSelect = (tab: TabItem) => {
    if (tab.kind === 'dashboard') {
      const dashboard = dashboardTabs.find((item) => item.id === tab.id)
      if (dashboard) onDashboardSelect?.(dashboard)
    } else if (tab.kind === 'search') {
      setActiveSearchId(tab.id)
      setActiveSessionId(null)
      onWorkspaceSelect?.({ kind: 'search', id: tab.id })
    } else {
      setActiveSessionId(tab.id)
      setActiveSearchId(null)
      onWorkspaceSelect?.({ kind: 'stream', id: tab.id })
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
      onWorkspaceClose?.({ kind: 'search', id: tab.id })
    } else {
      removeSession(tab.id)
      onWorkspaceClose?.({ kind: 'stream', id: tab.id })
      await StopSession(tab.id)
    }
  }

  const tabElements = allTabs.map((tab) => {
    const resourceLabel = tabResourceLabel(tab)
    const detailLabel = tabDetailLabel(tab, t)
    const tooltipLabel = tabTooltipLabel(tab, t)
    const closeLabel = tab.kind === 'dashboard' ? t('Close detail view') : t('Close session')

    return (
      <div
        key={tab.id}
        ref={(node) => {
          tabRefs.current[tab.id] = node
        }}
        className={cn(
          'group flex h-8 shrink-0 items-center border text-xs transition-colors',
          multiLineTabs
            ? isActive(tab)
              ? 'rounded-md border-border bg-background text-foreground'
              : 'rounded-md border-border/70 bg-background/50 text-muted-foreground hover:bg-background hover:text-foreground'
            : isActive(tab)
              ? 'rounded-t-md border-b-0 border-border bg-background text-foreground'
              : 'rounded-t-md border-b-0 border-transparent text-muted-foreground hover:bg-background/70 hover:text-foreground',
        )}
      >
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              role="tab"
              aria-selected={isActive(tab)}
              onClick={() => handleSelect(tab)}
              className="flex h-full min-w-0 flex-1 items-center gap-1.5 overflow-hidden whitespace-nowrap px-3"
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
              <span className="shrink-0 text-[10px] uppercase tracking-wide text-muted-foreground/80">
                {tab.profileName}
              </span>
              <span className="shrink-0 text-muted-foreground/50">/</span>
              <span className="font-mono min-w-0 truncate">{resourceLabel}</span>
              {detailLabel && (
                <>
                  <span className="shrink-0 text-muted-foreground/40">·</span>
                  <span
                    className={cn(
                      'shrink-0 text-muted-foreground/60',
                      tab.kind === 'search' && 'text-orange-500/60',
                    )}
                  >
                    {detailLabel}
                  </span>
                </>
              )}
            </button>
          </TooltipTrigger>
          <TooltipContent>{tooltipLabel}</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={(e) => handleClose(tab, e)}
              className="mr-2 rounded p-0.5 transition-colors hover:bg-destructive/10 hover:text-destructive"
              aria-label={closeLabel}
            >
              <X className="h-3 w-3" />
            </button>
          </TooltipTrigger>
          <TooltipContent>{closeLabel}</TooltipContent>
        </Tooltip>
      </div>
    )
  })

  if (multiLineTabs) {
    return (
      <div
        role="tablist"
        aria-label={t('Workspace tabs')}
        className="grid min-h-9 min-w-0 shrink-0 grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-1 border-b border-border bg-muted/30 px-2 py-1"
      >
        {tabElements}
      </div>
    )
  }

  return (
    <div className="flex h-9 min-w-0 shrink-0 items-center gap-1 border-b border-border bg-muted/30 px-2">
      <button
        type="button"
        onClick={() => scrollTabs('left')}
        disabled={!canScrollLeft}
        aria-label={t('Scroll tabs left')}
        className={cn(
          'flex h-7 w-7 shrink-0 items-center justify-center rounded border border-transparent text-muted-foreground transition-colors',
          canScrollLeft
            ? 'hover:border-border hover:bg-background/80 hover:text-foreground'
            : 'cursor-default opacity-30',
        )}
      >
        <ChevronLeft className="h-3.5 w-3.5" />
      </button>
      <div
        ref={tabListRef}
        role="tablist"
        aria-label={t('Workspace tabs')}
        onWheel={handleWheel}
        className="flex w-0 min-w-0 flex-1 items-end gap-0 overflow-x-auto pt-1"
      >
        {tabElements}
      </div>
      <button
        type="button"
        onClick={() => scrollTabs('right')}
        disabled={!canScrollRight}
        aria-label={t('Scroll tabs right')}
        className={cn(
          'flex h-7 w-7 shrink-0 items-center justify-center rounded border border-transparent text-muted-foreground transition-colors',
          canScrollRight
            ? 'hover:border-border hover:bg-background/80 hover:text-foreground'
            : 'cursor-default opacity-30',
        )}
      >
        <ChevronRight className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}
