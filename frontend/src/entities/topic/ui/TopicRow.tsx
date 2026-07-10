import { useEffect, useRef } from 'react'
import { Play, Users, Send, Info, Search, MoreHorizontal, Trash2, Star } from 'lucide-react'
import { useI18n } from '@/shared/lib/i18n'
import { cn } from '@/shared/lib/utils'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu'
import type { Topic } from '../model/types'

interface Props {
  topic: Topic
  focused?: boolean
  pinned?: boolean
  onSelect: (topic: Topic) => void
  onObserve: (topic: Topic) => void
  onConsume: (topic: Topic) => void
  onProduce: (topic: Topic) => void
  onSearch: (topic: Topic) => void
  onInfo: (topic: Topic) => void
  onDelete?: (topic: Topic) => void
  onTogglePin?: (topic: Topic) => void
  showMutationActions?: boolean
}

export function TopicRow({ topic, focused, pinned, onSelect, onObserve, onConsume, onProduce, onSearch, onInfo, onDelete, onTogglePin, showMutationActions = true }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const { locale, t } = useI18n()

  const partitionLabel = locale === 'zh-CN'
    ? `${topic.partitions} 分区`
    : `${topic.partitions} partition${topic.partitions === 1 ? '' : 's'}`

  useEffect(() => {
    if (focused && ref.current) {
      ref.current.scrollIntoView({ block: 'nearest' })
    }
  }, [focused])

  return (
    <div
      ref={ref}
      role="option"
      aria-selected={focused}
      tabIndex={-1}
      className={cn(
        'group flex items-center gap-1 rounded px-2 py-1 text-xs',
        'hover:bg-accent/60 transition-colors cursor-pointer',
        focused && 'ring-2 ring-ring',
      )}
      onClick={() => onSelect(topic)}
      onDoubleClick={() => onObserve(topic)}
    >
      {onTogglePin && (
        <button
          className={cn(
            'shrink-0 p-0.5 rounded transition-colors',
            pinned
              ? 'text-yellow-500 hover:text-yellow-600'
              : 'text-muted-foreground/30 hover:text-yellow-500 opacity-0 group-hover:opacity-100',
          )}
          aria-label={pinned ? 'Unpin topic' : 'Pin topic'}
          onClick={(e) => {
            e.stopPropagation()
            onTogglePin(topic)
          }}
        >
          <Star className={cn('h-3 w-3', pinned && 'fill-current')} />
        </button>
      )}
      <span className="flex-1 truncate text-foreground/90">{topic.name}</span>
      <span className="text-muted-foreground/60 shrink-0 tabular-nums" title={partitionLabel}>
        {partitionLabel}
      </span>

      <button
        className="ml-1 inline-flex h-6 shrink-0 items-center gap-1 rounded-md bg-primary/10 px-2 text-[11px] font-medium text-primary transition-colors hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={t('Observe topic')}
        title={t('Observe topic')}
        onClick={(e) => {
          e.stopPropagation()
          onObserve(topic)
        }}
        onDoubleClick={(e) => e.stopPropagation()}
      >
        <Play className="h-3 w-3 fill-current" />
        <span>{t('Observe')}</span>
      </button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground/50 transition-colors hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Topic actions"
            onClick={(e) => e.stopPropagation()}
          >
            <MoreHorizontal className="h-3 w-3" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="text-xs">
          {showMutationActions && (
            <>
              <DropdownMenuItem onClick={() => onConsume(topic)}>
                <Users className="mr-2 h-3 w-3" />
                Consume
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onProduce(topic)}>
                <Send className="mr-2 h-3 w-3" />
                Produce
              </DropdownMenuItem>
            </>
          )}
          <DropdownMenuItem onClick={() => onSearch(topic)}>
            <Search className="mr-2 h-3 w-3" />
            Search
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => onInfo(topic)}>
            <Info className="mr-2 h-3 w-3" />
            Topic Info
          </DropdownMenuItem>
          {onTogglePin && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => onTogglePin(topic)}>
                <Star className={cn('mr-2 h-3 w-3', pinned && 'fill-current text-yellow-500')} />
                {pinned ? 'Unpin topic' : 'Pin topic'}
              </DropdownMenuItem>
            </>
          )}
          {showMutationActions && onDelete && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={() => onDelete(topic)}
              >
                <Trash2 className="mr-2 h-3 w-3" />
                Delete
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
