import { memo } from 'react'
import { formatTimestamp } from '@shared/lib/formatters'
import { cn } from '@/shared/lib/utils'
import { formatFullMessageId, formatMessageEntry } from '../lib/formatMessageId'
import type { PulsarMessage } from '../model/types'

interface Props {
  message: PulsarMessage
  displayValue?: string
  style?: React.CSSProperties
  showKey?: boolean
  onClick?: () => void
}

const VALUE_MAX = 100
export const MESSAGE_GRID_WITH_KEY = '104px 168px 168px 1fr'
export const MESSAGE_GRID_WITHOUT_KEY = '104px 168px 1fr'

export const MessageRow = memo(function MessageRow({
  message,
  displayValue,
  style,
  showKey = true,
  onClick,
}: Props) {
  const rawValue = displayValue ?? message.value
  const value = rawValue.length > VALUE_MAX ? rawValue.slice(0, VALUE_MAX) + '…' : rawValue

  return (
    <div
      style={{
        ...style,
        gridTemplateColumns: showKey ? MESSAGE_GRID_WITH_KEY : MESSAGE_GRID_WITHOUT_KEY,
      }}
      className={cn(
        'grid items-center border-b border-border/40 px-3 text-xs',
        onClick ? 'cursor-pointer hover:bg-accent/50' : 'hover:bg-accent/30',
      )}
      onClick={onClick}
    >
      <span
        className="font-mono text-muted-foreground tabular-nums truncate pr-2"
        title={`Message ID ${formatFullMessageId(message)}`}
      >
        {formatMessageEntry(message)}
      </span>
      <span className="text-muted-foreground/70 tabular-nums truncate pr-2">
        {formatTimestamp(message.timestamp)}
      </span>
      {showKey && (
        <span className="font-mono truncate pr-2">
          {message.key
            ? <span className="bg-muted/50 rounded px-1 text-foreground/70">{message.key}</span>
            : <span className="text-muted-foreground/40">—</span>}
        </span>
      )}
      <span className="font-mono text-foreground/85 truncate">
        {value || <span className="text-muted-foreground/50 italic">empty</span>}
      </span>
    </div>
  )
})
