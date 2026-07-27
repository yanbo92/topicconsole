import { useEffect, useRef, useState } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Square, Download } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/shared/ui/button'
import { IconButton } from '@/shared/ui/icon-button'
import { useI18n } from '@/shared/lib/i18n'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu'
import { EventsOn, StopSearch } from '@shared/api'
import { useSearchStore } from '@entities/search'
import type { SearchMatch, SearchProgress } from '@entities/search'
import {
  MESSAGE_GRID_WITH_KEY,
  MESSAGE_GRID_WITHOUT_KEY,
  MessageRow,
  MessageDetailDialog,
} from '@entities/message'
import type { PulsarMessage } from '@entities/message'
import {
  exportAsCsv,
  exportAsJsonFiles,
  exportAsJsonl,
  type MessageExportFormat,
} from '@shared/lib/exportMessages'

const ROW_HEIGHT = 36

function matchToMessage(m: SearchMatch): PulsarMessage {
  return {
    topic: m.topic,
    partition: m.partition,
    ledgerId: m.ledgerId,
    entryId: m.entryId,
    batchIdx: m.batchIdx,
    key: m.key,
    value: m.value,
    detailValue: m.detailValue,
    avroDecodeError: m.avroDecodeError,
    avroDecodeNotice: m.avroDecodeNotice,
    timestamp: m.timestamp,
    headers: m.headers,
  }
}

function isSameMessage(a: PulsarMessage, b: PulsarMessage): boolean {
  return (
    a.topic === b.topic &&
    a.partition === b.partition &&
    a.ledgerId === b.ledgerId &&
    a.entryId === b.entryId &&
    a.batchIdx === b.batchIdx
  )
}

export function SearchResultsPane({ sessionId }: { sessionId: string }) {
  const { t } = useI18n()
  const session = useSearchStore((s) => s.sessions[sessionId])
  const removeSession = useSearchStore((s) => s.removeSession)

  const [selectedMessage, setSelectedMessage] = useState<PulsarMessage | null>(null)

  const parentRef = useRef<HTMLDivElement>(null)
  const matches = session?.matches ?? []
  const progress = session?.progress

  const virtualizer = useVirtualizer({
    count: matches.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 15,
  })

  const handleStop = async () => {
    await StopSearch(sessionId)
    // Don't remove — keep results visible. Just stop the scan.
  }

  const handleClose = async () => {
    await StopSearch(sessionId)
    removeSession(sessionId)
  }

  if (!session) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
        Search session not found.
      </div>
    )
  }

  const isDone = progress?.done ?? false
  const scanned = progress?.scanned ?? 0
  const totalEst = progress?.totalEst ?? 0
  const pct = totalEst > 0 ? Math.min(100, Math.round((scanned / totalEst) * 100)) : 0

  const messages = matches.map(matchToMessage)
  const selectedMessageIndex = selectedMessage
    ? messages.findIndex((message) => isSameMessage(message, selectedMessage))
    : -1
  const canSelectPreviousMessage = selectedMessageIndex > 0
  const canSelectNextMessage = selectedMessageIndex >= 0 && selectedMessageIndex < messages.length - 1
  const showKeyColumn = messages.some((msg) => msg.key.trim() !== '')
  const gridTemplate = showKeyColumn ? MESSAGE_GRID_WITH_KEY : MESSAGE_GRID_WITHOUT_KEY

  const handleExport = async (format: MessageExportFormat) => {
    try {
      const topic = `${session.topic}-search`
      let saved: boolean
      if (format === 'json-files') {
        saved = await exportAsJsonFiles(messages, topic)
      } else if (format === 'jsonl') {
        saved = await exportAsJsonl(messages, topic)
      } else {
        saved = await exportAsCsv(messages, topic)
      }
      if (saved) toast.success(t('Messages exported'))
    } catch (err) {
      toast.error(t('Export failed'), { description: String(err) })
    }
  }

  return (
    <div className="flex h-full flex-col">
      {/* Toolbar */}
      <div className="flex items-center gap-2 border-b border-border px-3 py-1.5 text-xs shrink-0">
        <span className="font-mono text-foreground/80 font-medium">{session.topic}</span>
        <span className="text-muted-foreground">·</span>
        <span className="text-muted-foreground">{session.profileName}</span>
        <span className="text-muted-foreground">·</span>
        <span className="text-muted-foreground">
          Scanned: {scanned.toLocaleString()}{totalEst > 0 && ` / ${totalEst.toLocaleString()}`}
        </span>
        <span className="text-muted-foreground">·</span>
        <span className="text-foreground/70 font-medium">
          Matches: {matches.length.toLocaleString()}
        </span>

        {!isDone && (
          <span className="text-primary font-medium ml-1">{pct}%</span>
        )}
        {isDone && (
          <span className="text-green-500 ml-1">Done</span>
        )}
        {progress?.error && (
          <span className="text-destructive ml-1">{progress.error}</span>
        )}

        <div className="flex-1" />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              aria-label={t('Export results')}
              disabled={matches.length === 0}
            >
              <Download className="h-3.5 w-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="text-xs">
            <DropdownMenuItem onClick={() => void handleExport('json-files')}>
              {t('One JSON file per message')}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => void handleExport('jsonl')}>
              {t('Combined JSONL')}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => void handleExport('csv')}>
              {t('Combined CSV')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {!isDone && (
          <IconButton
            variant="ghost"
            size="icon"
            className="h-6 w-6 text-destructive hover:text-destructive"
            onClick={handleStop}
            tooltip="Stop search"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
          </IconButton>
        )}

        <IconButton
          variant="ghost"
          size="icon"
          className="h-6 w-6"
          onClick={handleClose}
          tooltip="Close search"
        >
          <span className="text-sm leading-none">&times;</span>
        </IconButton>
      </div>

      {/* Progress bar */}
      {!isDone && totalEst > 0 && (
        <div className="h-1 bg-muted shrink-0">
          <div
            className="h-full bg-primary transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      )}

      {/* Column header */}
      <div
        className="grid text-[10px] text-muted-foreground border-b border-border/60 px-3 py-1 shrink-0"
        style={{ gridTemplateColumns: gridTemplate }}
      >
        <span>Publish Time</span>
        {showKeyColumn && <span>Key</span>}
        <span>Value</span>
      </div>

      {/* Virtualized result list */}
      <div ref={parentRef} className="flex-1 overflow-y-auto min-h-0">
        {matches.length === 0 ? (
          <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
            {isDone ? 'No matches found.' : 'Searching...'}
          </div>
        ) : (
          <div style={{ height: `${virtualizer.getTotalSize()}px`, position: 'relative' }}>
            {virtualizer.getVirtualItems().map((vItem) => {
              const msg = messages[vItem.index]
              return (
                <MessageRow
                  key={vItem.key}
                  message={msg}
                  showKey={showKeyColumn}
                  style={{
                    position: 'absolute',
                    top: vItem.start,
                    left: 0,
                    right: 0,
                    height: `${vItem.size}px`,
                  }}
                  onClick={() => setSelectedMessage(msg)}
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
    </div>
  )
}

export function SearchEventBridge() {
  const sessions = useSearchStore((s) => s.sessions)
  const appendMatch = useSearchStore((s) => s.appendMatch)
  const updateProgress = useSearchStore((s) => s.updateProgress)
  const sessionIdsKey = Object.keys(sessions).sort().join('\u0000')

  useEffect(() => {
    if (!sessionIdsKey) return

    const sessionIds = sessionIdsKey.split('\u0000')
    const unsubscribes = sessionIds.flatMap((sessionId) => [
      EventsOn(`search:match:${sessionId}`, (match: SearchMatch) => {
        appendMatch(sessionId, match)
      }),
      EventsOn(`search:progress:${sessionId}`, (progress: SearchProgress) => {
        updateProgress(sessionId, progress)
      }),
    ])

    return () => {
      for (const unsubscribe of unsubscribes) unsubscribe()
    }
  }, [appendMatch, sessionIdsKey, updateProgress])

  return null
}
