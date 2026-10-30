import { useEffect, useRef, useState } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Square, Trash2, CheckCheck, Loader2, Download, SendHorizonal, Play } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/shared/ui/button'
import { IconButton } from '@/shared/ui/icon-button'
import { useI18n } from '@/shared/lib/i18n'
import { useAvroDecodeOptions } from '@/shared/lib/useAvroDecodeOptions'
import { useStreamBufferLimit } from '@/shared/lib/useStreamBufferLimit'
import { useReadOnlyMode } from '@/shared/lib/useReadOnlyMode'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu'
import {
  EventsOn,
  StopSession,
  CommitSession,
  StartObserverWithFilter,
  ActivateObserver,
  StartConsumer,
  StartConsumerAtTimestamp,
} from '@shared/api'
import { useSessionStore } from '@entities/session'
import { useSearchStore } from '@entities/search'
import { SearchResultsPane } from '@features/topic-search'
import {
  MESSAGE_GRID_WITH_KEY,
  MESSAGE_GRID_WITHOUT_KEY,
  MessageRow,
  MessageDetailDialog,
} from '@entities/message'
import type { PulsarMessage, SortField } from '@entities/message'
import {
  applyColumnFilter,
  DEFAULT_SORT,
  EMPTY_COLUMN_FILTER,
  getMessageDisplayValue,
  toBackendFilter,
} from '@entities/message'
import { ColumnHeader } from '@features/message-column-header'
import {
  exportAsCsv,
  exportAsJsonFiles,
  exportAsJsonl,
  type MessageExportFormat,
} from '@shared/lib/exportMessages'
import { ProduceDialog } from '@features/message-produce'

import { createObserverLifecycle } from '../lib/observerLifecycle'
import { subscribeStreams } from '../lib/subscribeStreams'

const ROW_HEIGHT = 36

const COLUMNS: Array<{ field: SortField; label: string }> = [
  { field: 'timestamp', label: 'Publish Time' },
  { field: 'key', label: 'Key' },
  { field: 'value', label: 'Value' },
]

interface StreamPaneContentProps {
  sessionId?: string | null
  searchId?: string | null
}

export function StreamPane(props: StreamPaneContentProps = {}) {
  return <StreamPaneContent {...props} />
}

export function StreamPaneContent({ sessionId, searchId }: StreamPaneContentProps) {
  const activeSearchId = useSearchStore((s) => s.activeSearchId)
  const effectiveSearchId = searchId === undefined ? activeSearchId : searchId

  if (effectiveSearchId) {
    return <SearchResultsPane sessionId={effectiveSearchId} />
  }

  return <StreamPaneInner sessionId={sessionId} />
}

let observerLifecycle: ReturnType<typeof createObserverLifecycle> | undefined

export function StreamEventBridge() {
  const sessions = useSessionStore((s) => s.sessions)
  const mergeMessages = useSessionStore((s) => s.mergeMessages)
  const setMessageLimit = useSessionStore((s) => s.setMessageLimit)
  const [streamBufferLimit] = useStreamBufferLimit()
  const sessionIdsKey = Object.keys(sessions).sort().join('\u0000')
  const { options: avroDecodeOptions } = useAvroDecodeOptions()
  const optionsRef = useRef({ avroDecodeOptions, streamBufferLimit })
  optionsRef.current = { avroDecodeOptions, streamBufferLimit }

  useEffect(() => {
    const store = () => useSessionStore.getState()
    const lifecycle = createObserverLifecycle({
      sessions: () => store().sessions,
      filter: (topic) => store().getFilter(topic),
      start: (session, filter) => StartObserverWithFilter(
        session.profileId, session.topic, session.startMode,
        session.startMode === 'timestamp' ? requireStartTimestamp(session.startTimestampMs) : 0,
        toBackendFilter(filter), optionsRef.current.avroDecodeOptions, optionsRef.current.streamBufferLimit,
      ),
      stop: StopSession,
      clear: (id) => store().clearMessages(id),
      stopped: (id) => store().markSessionStopped(id),
      state: (id, restarting, error) => store().setSessionRestartState(id, restarting, error),
      replace: (oldId, newId, signature) => store().replaceSessionId(oldId, newId, signature),
    })
    observerLifecycle = lifecycle
    const unsubscribe = useSessionStore.subscribe(lifecycle.sync)
    lifecycle.sync()
    return () => {
      unsubscribe()
      lifecycle.dispose()
      if (observerLifecycle === lifecycle) observerLifecycle = undefined
    }
  }, [])

  useEffect(() => {
    setMessageLimit(streamBufferLimit)
  }, [setMessageLimit, streamBufferLimit])

  // Subscribe to every open stream session, not only the active tab, so
  // background observer/consumer tabs keep collecting messages.
  useEffect(() => {
    if (!sessionIdsKey) return

    const sessionIds = sessionIdsKey.split('\u0000')
    const pendingBySession = new Map<string, PulsarMessage[]>()

    let rafHandle: number | null = null

    const flush = () => {
      rafHandle = null
      for (const [sessionId, pending] of pendingBySession.entries()) {
        if (pending.length === 0) continue
        const batch = pending.splice(0, pending.length)
        mergeMessages(sessionId, batch)
      }
    }

    const unsubscribe = subscribeStreams(sessionIds, {
      session: (id) => useSessionStore.getState().sessions[id],
      subscribe: (sessionId) => EventsOn(`stream:${sessionId}`, (msg: PulsarMessage) => {
        const pending = pendingBySession.get(sessionId) ?? []
        pending.push(msg)
        pendingBySession.set(sessionId, pending)
        if (rafHandle == null) {
          rafHandle = requestAnimationFrame(flush)
        }
      }),
      activate: ActivateObserver,
      failed: (id, error) => {
        const store = useSessionStore.getState()
        store.markSessionStopped(id)
        store.setSessionRestartState(id, false, error)
        void StopSession(id).catch(() => { /* Activation error is already visible. */ })
      },
    })

    return () => {
      unsubscribe()
      if (rafHandle != null) cancelAnimationFrame(rafHandle)
      flush()
    }
  }, [mergeMessages, sessionIdsKey])

  return null
}

function StreamPaneInner({ sessionId }: { sessionId?: string | null }) {
  const { sessions, activeSessionId, markSessionStopped, replaceSessionId, clearMessages } = useSessionStore()
  const { t } = useI18n()
  const [readOnlyMode] = useReadOnlyMode()
  const { options: avroDecodeOptions } = useAvroDecodeOptions()
  const [streamBufferLimit] = useStreamBufferLimit()

  const effectiveSessionId = sessionId === undefined ? activeSessionId : sessionId
  const session = effectiveSessionId ? sessions[effectiveSessionId] : null
  const topic = session?.topic ?? ''

  const sort = useSessionStore((s) => (topic ? s.getSort(topic) : DEFAULT_SORT))
  const filter = useSessionStore((s) => (topic ? s.getFilter(topic) : EMPTY_COLUMN_FILTER))
  const setSort = useSessionStore((s) => s.setSort)
  const setFilter = useSessionStore((s) => s.setFilter)

  const allMessages = session?.messages ?? []
  const isStopped = session?.status === 'stopped'

  const [committing, setCommitting] = useState(false)
  const [startingConsumer, setStarting] = useState(false)
  const starting = startingConsumer || session?.restarting === true
  const [commitResult, setCommitResult] = useState<string | null>(null)
  const [sessionError, setSessionError] = useState<string | null>(null)
  const [selectedMessage, setSelectedMessage] = useState<PulsarMessage | null>(null)
  const [produceOpen, setProduceOpen] = useState(false)

  const messages = applyColumnFilter(allMessages, filter)
  const showKeyColumn =
    messages.some((msg) => msg.key.trim() !== '') ||
    filter.key.trim() !== '' ||
    sort.some((item) => item.field === 'key')
  const visibleColumns = showKeyColumn
    ? COLUMNS
    : COLUMNS.filter((col) => col.field !== 'key')
  const gridTemplate = showKeyColumn ? MESSAGE_GRID_WITH_KEY : MESSAGE_GRID_WITHOUT_KEY

  const parentRef = useRef<HTMLDivElement>(null)

  const virtualizer = useVirtualizer({
    count: messages.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 15,
  })

  // Auto-scroll when new messages arrive. Timestamp asc keeps newest at the
  // tail, desc at the head. Key/value sorts have no predictable "newest"
  // position, so we don't move the viewport.
  const primary = sort[0] ?? DEFAULT_SORT[0]
  const anchorsTail = primary.field === 'timestamp' && primary.direction === 'asc'
  const anchorsHead = primary.field === 'timestamp' && primary.direction === 'desc'

  useEffect(() => {
    if (messages.length === 0) return
    if (anchorsTail) {
      virtualizer.scrollToIndex(messages.length - 1, { behavior: 'auto' })
    } else if (anchorsHead) {
      virtualizer.scrollToIndex(0, { behavior: 'auto' })
    }
  }, [allMessages.length, anchorsTail, anchorsHead])

  useEffect(() => {
    setCommitResult(null)
    setSessionError(null)
  }, [effectiveSessionId])

  const handleStop = async () => {
    if (!effectiveSessionId || isStopped) return
    setSessionError(null)
    markSessionStopped(effectiveSessionId)
    try {
      await StopSession(effectiveSessionId)
    } catch (err) {
      setSessionError(String(err))
    }
  }

  const handleStart = async () => {
    if (!effectiveSessionId || !session || !isStopped || starting) return
    if (readOnlyMode && session.mode === 'consumer') return
    if (session.mode === 'observer') {
      await observerLifecycle?.start(effectiveSessionId)
      return
    }
    setStarting(true)
    setSessionError(null)
    try {
      if (!session.subscriptionName) throw new Error('Subscription name is required')
      const nextSessionId = session.startMode === 'timestamp'
        ? await StartConsumerAtTimestamp(
          session.profileId,
          session.topic,
          session.subscriptionName,
          requireStartTimestamp(session.startTimestampMs),
          avroDecodeOptions,
          streamBufferLimit,
        )
        : await StartConsumer(session.profileId, session.topic, session.subscriptionName, session.startMode, avroDecodeOptions, streamBufferLimit)
      replaceSessionId(effectiveSessionId, nextSessionId)
    } catch (err) {
      setSessionError(String(err))
    } finally {
      setStarting(false)
    }
  }

  const handleClear = () => {
    if (!effectiveSessionId) return
    clearMessages(effectiveSessionId)
  }

  const handleCommit = async () => {
    if (!effectiveSessionId) return
    setCommitting(true)
    setCommitResult(null)
    try {
      await CommitSession(effectiveSessionId)
      setCommitResult(`✓ Acknowledged (${allMessages.length} msgs)`)
    } catch (err) {
      setCommitResult(`✗ ${String(err)}`)
    } finally {
      setCommitting(false)
    }
  }

  const handleExport = async (format: MessageExportFormat, exportMessages: PulsarMessage[]) => {
    if (!session) return
    try {
      let saved: boolean
      if (format === 'json-files') {
        saved = await exportAsJsonFiles(exportMessages, session.topic)
      } else if (format === 'jsonl') {
        saved = await exportAsJsonl(exportMessages, session.topic)
      } else {
        saved = await exportAsCsv(exportMessages, session.topic)
      }
      if (saved) toast.success(t('Messages exported'))
    } catch (err) {
      toast.error(t('Export failed'), { description: String(err) })
    }
  }

  if (!session) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
        Select a topic and click ▶ to observe, or 👥 to subscribe
      </div>
    )
  }

  const hasFilter = messages.length !== allMessages.length
  const selectedMessageIndex = selectedMessage
    ? messages.findIndex((message) => message === selectedMessage)
    : -1
  const canSelectPreviousMessage = selectedMessageIndex > 0
  const canSelectNextMessage = selectedMessageIndex >= 0 && selectedMessageIndex < messages.length - 1

  return (
    <div className="flex flex-1 min-h-0 flex-col">
      {/* Toolbar */}
      <div className="flex items-center gap-2 border-b border-border px-3 py-1.5 text-xs shrink-0">
        <span className="font-medium text-foreground/80">{session.profileName}</span>
        <span className="text-muted-foreground">·</span>
        <span className="font-mono text-muted-foreground">{session.topic}</span>
        <span className="text-muted-foreground">·</span>
        <span className="text-muted-foreground capitalize">
          {session.mode === 'consumer' ? `subscription: ${session.subscriptionName}` : session.startPosition}
        </span>
        <span className="ml-1 tabular-nums text-muted-foreground/60">
          ({hasFilter ? `${messages.length}/` : ''}{allMessages.length.toLocaleString()})
        </span>

        {commitResult && (
          <span
            className={
              commitResult.startsWith('✓')
                ? 'text-green-500 ml-1'
                : 'text-destructive ml-1'
            }
          >
            {commitResult}
          </span>
        )}
        {(sessionError || session.error) && <span className="ml-1 text-destructive">{sessionError || session.error}</span>}

        <div className="flex-1" />

        {!readOnlyMode && (
          <IconButton
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            tooltip="Produce message"
            onClick={() => setProduceOpen(true)}
          >
            <SendHorizonal className="h-3.5 w-3.5" />
          </IconButton>
        )}

        {!readOnlyMode && session.mode === 'consumer' && (
          <Button
            variant="ghost"
            size="sm"
            className="h-6 gap-1 px-2 text-xs"
            onClick={handleCommit}
            disabled={committing || isStopped || allMessages.length === 0}
            aria-label="Acknowledge pending Pulsar messages"
          >
            {committing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CheckCheck className="h-3.5 w-3.5" />
            )}
            Ack
          </Button>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              aria-label={t('Export messages')}
              disabled={allMessages.length === 0}
            >
              <Download className="h-3.5 w-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="text-xs">
            {hasFilter && (
              <>
                <DropdownMenuLabel className="text-xs text-muted-foreground">
                  {t('Filtered messages')} ({messages.length.toLocaleString()})
                </DropdownMenuLabel>
                <DropdownMenuItem
                  disabled={messages.length === 0}
                  onClick={() => void handleExport('json-files', messages)}
                >
                  {t('One JSON file per message')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={messages.length === 0}
                  onClick={() => void handleExport('jsonl', messages)}
                >
                  {t('Combined JSONL')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={messages.length === 0}
                  onClick={() => void handleExport('csv', messages)}
                >
                  {t('Combined CSV')}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-xs text-muted-foreground">
                  {t('All messages')} ({allMessages.length.toLocaleString()})
                </DropdownMenuLabel>
              </>
            )}
            <DropdownMenuItem onClick={() => void handleExport('json-files', allMessages)}>
              {t('One JSON file per message')}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => void handleExport('jsonl', allMessages)}>
              {t('Combined JSONL')}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => void handleExport('csv', allMessages)}>
              {t('Combined CSV')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <IconButton
          variant="ghost"
          size="icon"
          className="h-6 w-6"
          onClick={handleClear}
          tooltip="Clear messages"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </IconButton>
        {(!isStopped || session.mode !== 'consumer' || !readOnlyMode) && (
          <IconButton
            variant="ghost"
            size="icon"
            className={`h-6 w-6 ${
              isStopped ? 'text-primary hover:text-primary' : 'text-destructive hover:text-destructive'
            }`}
            onClick={isStopped ? handleStart : handleStop}
            disabled={starting && isStopped}
            tooltip={isStopped ? 'Start session' : 'Stop session'}
          >
            {starting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : isStopped ? (
              <Play className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Square className="h-3.5 w-3.5 fill-current" />
            )}
          </IconButton>
        )}
      </div>

      {/* Column header with per-column filter + sort */}
      <div
        className="grid border-b border-border/60 px-3 py-1 shrink-0 gap-2"
        style={{ gridTemplateColumns: gridTemplate }}
      >
        {visibleColumns.map((col) => (
          <ColumnHeader
            key={col.field}
            label={col.label}
            field={col.field}
            sort={sort}
            filter={filter}
            onSortChange={(next) => setSort(session.topic, next)}
            onFilterChange={(next) => setFilter(session.topic, next)}
          />
        ))}
      </div>

      {/* Virtualized message list */}
      <div ref={parentRef} className="flex-1 overflow-y-auto min-h-0">
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
            {hasFilter ? t('No messages match the filter.') : t('Waiting for messages…')}
          </div>
        ) : (
          <div style={{ height: `${virtualizer.getTotalSize()}px`, position: 'relative' }}>
            {virtualizer.getVirtualItems().map((vItem) => {
              const msg = messages[vItem.index]
              return (
                <MessageRow
                  key={vItem.key}
                  message={msg}
                  displayValue={getMessageDisplayValue(msg, filter)}
                  showKey={showKeyColumn}
                  style={{
                    position: 'absolute',
                    top: vItem.start,
                    left: 0,
                    right: 0,
                    height: `${vItem.size}px`,
                  }}
                  onClick={() => {
                    setSelectedMessage(msg)
                  }}
                />
              )
            })}
          </div>
        )}
      </div>

      <MessageDetailDialog
        message={selectedMessage}
        open={Boolean(selectedMessage)}
        onOpenChange={(v) => !v && setSelectedMessage(null)}
        canPrevious={canSelectPreviousMessage}
        canNext={canSelectNextMessage}
        onPrevious={() => {
          if (canSelectPreviousMessage) setSelectedMessage(messages[selectedMessageIndex - 1])
        }}
        onNext={() => {
          if (canSelectNextMessage) setSelectedMessage(messages[selectedMessageIndex + 1])
        }}
      />

      {!readOnlyMode && (
        <ProduceDialog
          profileId={session.profileId}
          profileName={session.profileName}
          topic={session.topic}
          open={produceOpen}
          onOpenChange={setProduceOpen}
        />
      )}
    </div>
  )
}

function requireStartTimestamp(timestampMs: number | undefined): number {
  if (timestampMs === undefined) throw new Error('Publish time is missing for this session')
  return timestampMs
}
