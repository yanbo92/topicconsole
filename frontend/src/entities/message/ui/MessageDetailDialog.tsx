import { type ReactNode, useState } from 'react'
import { Copy, Check, ChevronLeft, ChevronRight } from 'lucide-react'

import { Button } from '@/shared/ui/button'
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

  if (!message) return null

  const prettyValue = prettyJson(message.detailValue ?? message.value)
  const messageId = formatFullMessageId(message)
  const avroDiagnosticText = message.avroDecodeError
    ?? (message.avroDecodeNotice ? t(message.avroDecodeNotice) : '')
  const avroDiagnosticTitle = message.avroDecodeError ? t('Avro Decode Error') : t('Avro Decode Notice')
  const avroDiagnosticClassName = message.avroDecodeError
    ? 'bg-destructive/10 text-destructive'
    : 'bg-muted/30 text-muted-foreground'
  const avroDiagnosticTitleClassName = message.avroDecodeError
    ? 'font-medium text-destructive uppercase tracking-wide'
    : 'font-medium text-muted-foreground uppercase tracking-wide'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="text-sm">Message Detail</DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-3 min-h-0 text-xs">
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
              <MetadataField label="Timestamp" className="col-span-2 sm:col-span-2">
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
                {avroDiagnosticText}
              </pre>
            </div>
          )}

          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-medium text-muted-foreground uppercase tracking-wide">Value</span>
              <div className="flex items-center gap-1 ml-auto">
                <CopyButton text={prettyValue} />
              </div>
            </div>
            <pre className="bg-muted/30 rounded p-2 font-mono text-xs overflow-auto max-h-64 whitespace-pre-wrap break-all">
              {prettyValue
                ? <JsonHighlight code={prettyValue} />
                : <span className="text-muted-foreground/50 italic">empty</span>}
            </pre>
          </div>

          {/* Headers */}
          {message.headers.length > 0 && (
            <div className="space-y-1">
              <span className="font-medium text-muted-foreground uppercase tracking-wide">
                Headers ({message.headers.length})
              </span>
              <div className="bg-muted/30 rounded divide-y divide-border/40">
                {message.headers.map((h, i) => (
                  <div key={i} className="flex gap-3 px-2 py-1 font-mono">
                    <span className="text-muted-foreground shrink-0 min-w-[120px]">{h.key}</span>
                    <span className="truncate">{h.value}</span>
                  </div>
                ))}
              </div>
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
