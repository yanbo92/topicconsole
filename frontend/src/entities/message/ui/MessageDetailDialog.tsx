import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { Copy, Check, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, Search, X } from 'lucide-react'

import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { JsonHighlight } from '@/shared/ui/json-highlight'
import { useI18n } from '@/shared/lib/i18n'
import { formatTimestamp, formatRelativeTime } from '@shared/lib/formatters'
import { formatFullMessageId } from '../lib/formatMessageId'
import type { PulsarMessage } from '../model/types'

interface Props {
  message: PulsarMessage | null
  open: boolean
  onOpenChange: (v: boolean) => void
  canPrevious?: boolean
  canNext?: boolean
  onPrevious?: () => void
  onNext?: () => void
}

function CopyButton({ text, title = 'Copy' }: { text: string; title?: string }) {
  const [copied, setCopied] = useState(false)
  const handleCopy = () => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }
  return (
    <Button variant="ghost" size="icon" className="h-6 w-6" title={title} aria-label={title} onClick={handleCopy}>
      {copied ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
    </Button>
  )
}

function MetadataField({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={`min-w-0 bg-background/70 px-2.5 py-2 ${className}`}>
      <span className="block text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
      <p className="mt-1 truncate font-mono text-[11px] leading-5 text-foreground">{children}</p>
    </div>
  )
}

function prettyJson(str: string): string {
  try {
    return JSON.stringify(JSON.parse(str), null, 2)
  } catch {
    return str
  }
}

function findTextMatches(text: string, searchTerm: string): Array<{ start: number; end: number }> {
  const needle = searchTerm.trim().toLocaleLowerCase()
  if (!needle) return []

  const haystack = text.toLocaleLowerCase()
  const matches: Array<{ start: number; end: number }> = []
  let start = 0
  while (start < haystack.length) {
    const index = haystack.indexOf(needle, start)
    if (index === -1) break
    matches.push({ start: index, end: index + needle.length })
    start = index + needle.length
  }
  return matches
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return Boolean(target.closest('input, textarea, select, [contenteditable="true"]'))
}

function HighlightedText({
  text,
  searchTerm,
  activeMatchIndex,
  matchIndexOffset,
}: {
  text: string
  searchTerm: string
  activeMatchIndex: number
  matchIndexOffset: number
}) {
  const activeRef = useRef<HTMLElement | null>(null)
  const matches = useMemo(() => findTextMatches(text, searchTerm), [text, searchTerm])

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'center', inline: 'nearest' })
  }, [activeMatchIndex, matches])

  if (matches.length === 0) return <>{text}</>

  const parts: ReactNode[] = []
  let cursor = 0
  matches.forEach((match, index) => {
    const globalIndex = matchIndexOffset + index
    const isActive = globalIndex === activeMatchIndex
    if (match.start > cursor) {
      parts.push(text.slice(cursor, match.start))
    }
    parts.push(
      <mark
        key={`${match.start}-${match.end}`}
        ref={isActive ? activeRef : undefined}
        className={isActive ? 'rounded bg-primary px-0.5 text-primary-foreground' : 'rounded bg-yellow-300/70 px-0.5 text-black'}
      >
        {text.slice(match.start, match.end)}
      </mark>,
    )
    cursor = match.end
  })
  if (cursor < text.length) {
    parts.push(text.slice(cursor))
  }

  return <>{parts}</>
}

export function MessageDetailDialog({
  message,
  open,
  onOpenChange,
  canPrevious = false,
  canNext = false,
  onPrevious,
  onNext,
}: Props) {
  const { t } = useI18n()
  const [messageSearchTerm, setMessageSearchTerm] = useState('')
  const [activeSearchMatchIndex, setActiveSearchMatchIndex] = useState(0)
  const [headersOpen, setHeadersOpen] = useState(false)
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const valueTextRef = useRef<HTMLPreElement | null>(null)
  const prettyValue = message ? prettyJson(message.detailValue ?? message.value) : ''
  const avroDiagnosticText = message
    ? message.avroDecodeError ?? (message.avroDecodeNotice ? t(message.avroDecodeNotice) : '')
    : ''
  const searchTerm = messageSearchTerm.trim()
  const avroDiagnosticMatchCount = useMemo(
    () => findTextMatches(avroDiagnosticText, searchTerm).length,
    [avroDiagnosticText, searchTerm],
  )
  const valueMatchCount = useMemo(
    () => findTextMatches(prettyValue, searchTerm).length,
    [prettyValue, searchTerm],
  )
  const totalSearchMatchCount = avroDiagnosticMatchCount + valueMatchCount

  useEffect(() => {
    setActiveSearchMatchIndex(0)
  }, [message, searchTerm])

  useEffect(() => {
    if (!open) {
      setMessageSearchTerm('')
      setHeadersOpen(false)
    }
  }, [open])

  useEffect(() => {
    if (!open || !message) return

    const handleKeyDown = (event: KeyboardEvent) => {
      const hasModifier = event.metaKey || event.ctrlKey || event.altKey || event.shiftKey
      if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'f') {
        event.preventDefault()
        searchInputRef.current?.focus()
        searchInputRef.current?.select()
        return
      }

      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
        const valueText = valueTextRef.current
        if (!valueText) return
        event.preventDefault()
        valueText.scrollBy({ top: event.key === 'ArrowUp' ? -48 : 48, behavior: 'auto' })
        return
      }

      if (isEditableTarget(event.target) || hasModifier) return
      if (event.key === 'ArrowLeft' && canPrevious && onPrevious) {
        event.preventDefault()
        onPrevious()
      } else if (event.key === 'ArrowRight' && canNext && onNext) {
        event.preventDefault()
        onNext()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [canNext, canPrevious, message, onNext, onPrevious, open])

  if (!message) return null

  const messageId = formatFullMessageId(message)
  const avroDiagnosticTitle = message.avroDecodeError ? t('Avro Decode Error') : t('Avro Decode Notice')
  const avroDiagnosticClassName = message.avroDecodeError
    ? 'bg-destructive/10 text-destructive'
    : 'bg-muted/30 text-muted-foreground'
  const avroDiagnosticTitleClassName = message.avroDecodeError
    ? 'font-medium text-destructive uppercase tracking-wide'
    : 'font-medium text-muted-foreground uppercase tracking-wide'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[min(760px,90vh)] max-w-2xl flex-col">
        <DialogHeader>
          <DialogTitle className="text-sm">Message Detail</DialogTitle>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden text-xs">
          {/* Meta */}
          <div className="rounded-md border border-border/60 bg-muted/20 p-3">
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(160px,auto)]">
              <div className="min-w-0">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Topic</span>
                  <CopyButton text={message.topic} title="Copy topic" />
                </div>
                <p className="rounded bg-background/70 px-2 py-1.5 font-mono text-[11px] leading-5 break-all">
                  {message.topic}
                </p>
              </div>
              <div className="min-w-0">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Message ID</span>
                  <CopyButton text={messageId} title="Copy message ID" />
                </div>
                <p className="rounded bg-background/70 px-2 py-1.5 font-mono text-[11px] leading-5">
                  {messageId}
                </p>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 overflow-hidden rounded-md border border-border/50 bg-border/50 gap-px sm:grid-cols-6">
              <MetadataField label="Publish Time" className="col-span-2 sm:col-span-2">
                {formatTimestamp(message.timestamp)}{' '}
                <span className="text-muted-foreground">({formatRelativeTime(message.timestamp)})</span>
              </MetadataField>
              <MetadataField label="Partition">{message.partition}</MetadataField>
              <MetadataField label="Ledger ID">{message.ledgerId}</MetadataField>
              <MetadataField label="Entry ID">{message.entryId}</MetadataField>
              <MetadataField label="Batch Index">
                {message.batchIdx >= 0 ? message.batchIdx : <span className="text-muted-foreground/50">—</span>}
              </MetadataField>
            </div>
          </div>

          {/* Key */}
          {message.key && (
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-medium text-muted-foreground uppercase tracking-wide">Key</span>
                <CopyButton text={message.key} />
              </div>
              <div className="bg-muted/30 rounded p-2 font-mono">
                {message.key}
              </div>
            </div>
          )}

          <div className="flex items-center gap-1.5 rounded-md border border-border/60 bg-muted/20 px-2 py-1.5">
            <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <Input
              ref={searchInputRef}
              value={messageSearchTerm}
              onChange={(event) => setMessageSearchTerm(event.target.value)}
              placeholder={t('Search message text')}
              className="h-7 min-w-0 border-0 bg-transparent px-1 py-1 text-xs shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
            />
            {searchTerm && (
              <span className="shrink-0 tabular-nums text-[11px] text-muted-foreground">
                {totalSearchMatchCount > 0 ? `${activeSearchMatchIndex + 1}/${totalSearchMatchCount}` : t('No matches')}
              </span>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7 shrink-0"
              title={t('Previous match')}
              aria-label={t('Previous match')}
              disabled={totalSearchMatchCount === 0}
              onClick={() => {
                setActiveSearchMatchIndex((current) => (
                  current === 0 ? totalSearchMatchCount - 1 : current - 1
                ))
              }}
            >
              <ChevronUp className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7 shrink-0"
              title={t('Next match')}
              aria-label={t('Next match')}
              disabled={totalSearchMatchCount === 0}
              onClick={() => {
                setActiveSearchMatchIndex((current) => (
                  current >= totalSearchMatchCount - 1 ? 0 : current + 1
                ))
              }}
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7 shrink-0"
              title={t('Clear search')}
              aria-label={t('Clear search')}
              disabled={!messageSearchTerm}
              onClick={() => setMessageSearchTerm('')}
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>

          {/* Value */}
          {avroDiagnosticText && (
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className={avroDiagnosticTitleClassName}>{avroDiagnosticTitle}</span>
                <div className="flex items-center gap-1 ml-auto">
                  <CopyButton text={avroDiagnosticText} />
                </div>
              </div>
              <pre className={`${avroDiagnosticClassName} rounded p-2 font-mono text-xs overflow-auto max-h-32 whitespace-pre-wrap break-all`}>
                {searchTerm
                  ? (
                    <HighlightedText
                      text={avroDiagnosticText}
                      searchTerm={searchTerm}
                      activeMatchIndex={activeSearchMatchIndex}
                      matchIndexOffset={0}
                    />
                  )
                  : avroDiagnosticText}
              </pre>
            </div>
          )}

          <div className="flex min-h-0 flex-1 flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="font-medium text-muted-foreground uppercase tracking-wide">Value</span>
              <div className="flex items-center gap-1 ml-auto">
                <CopyButton text={prettyValue} />
              </div>
            </div>
            <pre ref={valueTextRef} className="min-h-0 flex-1 overflow-auto rounded bg-muted/30 p-2 font-mono text-xs whitespace-pre-wrap break-all">
              {prettyValue
                ? searchTerm
                  ? (
                    <HighlightedText
                      text={prettyValue}
                      searchTerm={searchTerm}
                      activeMatchIndex={activeSearchMatchIndex}
                      matchIndexOffset={avroDiagnosticMatchCount}
                    />
                  )
                  : <JsonHighlight code={prettyValue} />
                : <span className="text-muted-foreground/50 italic">empty</span>}
            </pre>
          </div>

          {/* Headers */}
          {message.headers.length > 0 && (
            <div className="space-y-1">
              <button
                type="button"
                aria-expanded={headersOpen}
                title={t(headersOpen ? 'Collapse headers' : 'Expand headers')}
                className="flex items-center gap-1 font-medium text-muted-foreground uppercase tracking-wide hover:text-foreground"
                onClick={() => setHeadersOpen((current) => !current)}
              >
                {headersOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                Headers ({message.headers.length})
              </button>
              {headersOpen && (
                <div className="max-h-32 overflow-y-auto overscroll-contain rounded bg-muted/30 divide-y divide-border/40">
                  {message.headers.map((h, i) => (
                    <div key={i} className="flex gap-3 px-2 py-1 font-mono">
                      <span className="text-muted-foreground shrink-0 min-w-[120px]">{h.key}</span>
                      <span className="truncate">{h.value}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {(onPrevious || onNext) && (
          <div className="flex shrink-0 justify-end gap-2 border-t border-border/60 pt-3">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-8 w-8"
              title={t('Previous message')}
              aria-label={t('Previous message')}
              disabled={!canPrevious}
              onClick={onPrevious}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-8 w-8"
              title={t('Next message')}
              aria-label={t('Next message')}
              disabled={!canNext}
              onClick={onNext}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
