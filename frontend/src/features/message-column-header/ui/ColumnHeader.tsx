import { ArrowDown, ArrowUp, Filter } from 'lucide-react'

import { cn } from '@/shared/lib/utils'
import { useI18n } from '@/shared/lib/i18n'
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover'
import { Separator } from '@/shared/ui/separator'
import type {
  ColumnFilterState,
  SortField,
  SortState,
} from '@entities/message'
import { FilterInputs } from './FilterInputs'
import {
  findSortIndex,
  getSortForColumn,
  removeColumnSort,
  toggleColumnSort,
} from '../lib/sortForColumn'
import { isColumnFilterActive, resetColumnFilter } from '../lib/resetFilter'

interface Props {
  label: string
  field: SortField
  sort: SortState
  filter: ColumnFilterState
  onSortChange: (next: SortState) => void
  onFilterChange: (next: ColumnFilterState) => void
}

export function ColumnHeader({
  label,
  field,
  sort,
  filter,
  onSortChange,
  onFilterChange,
}: Props) {
  const { t } = useI18n()
  const columnSort = getSortForColumn(sort, field)
  const sortIndex = findSortIndex(sort, field)
  const filterActive = isColumnFilterActive(filter, field)
  const SortArrow =
    columnSort?.direction === 'asc'
      ? ArrowUp
      : columnSort?.direction === 'desc'
        ? ArrowDown
        : null
  const filterLabel = `${t('Filter')} ${t(label)}`
  const nextSortLabel = columnSort?.direction === 'asc' ? t('Sort descending') : t('Sort ascending')

  const handleSortClick = () => {
    if (!columnSort || columnSort.direction === 'desc') {
      onSortChange(toggleColumnSort(sort, field, 'asc'))
    } else {
      onSortChange(toggleColumnSort(sort, field, 'desc'))
    }
  }

  return (
    <div className="flex w-full min-w-0 items-center justify-start gap-1">
      <button
        type="button"
        className={cn(
          'flex min-w-0 max-w-full items-center gap-1 text-left text-[10px] text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:text-foreground',
          columnSort && 'text-foreground',
        )}
        title={nextSortLabel}
        aria-label={nextSortLabel}
        onClick={handleSortClick}
      >
        <span className="truncate">{label}</span>
        {SortArrow && <SortArrow className="h-3 w-3 shrink-0" />}
        {sort.length > 1 && sortIndex >= 0 && (
          <span className="shrink-0 tabular-nums">{sortIndex + 1}</span>
        )}
      </button>

      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            className={cn(
              'flex h-5 w-5 shrink-0 items-center justify-center rounded text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground',
              filterActive && 'bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary',
            )}
            title={filterLabel}
            aria-label={filterLabel}
          >
            <Filter className="h-3.5 w-3.5" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-56 p-2">
          <div className="space-y-2">
            <div className="text-xs font-medium text-foreground">{filterLabel}</div>
            <FilterInputs field={field} filter={filter} onChange={onFilterChange} />

            <Separator />

            <div className="flex flex-col gap-0.5">
              <SortItem
                active={columnSort?.direction === 'asc'}
                icon={<ArrowUp className="h-3 w-3" />}
                label={t('Sort ascending')}
                onClick={() => onSortChange(toggleColumnSort(sort, field, 'asc'))}
              />
              <SortItem
                active={columnSort?.direction === 'desc'}
                icon={<ArrowDown className="h-3 w-3" />}
                label={t('Sort descending')}
                onClick={() => onSortChange(toggleColumnSort(sort, field, 'desc'))}
              />
              {columnSort && (
                <SortItem
                  active={false}
                  icon={null}
                  label={t('Clear sort')}
                  onClick={() => onSortChange(removeColumnSort(sort, field))}
                />
              )}
              {filterActive && (
                <SortItem
                  active={false}
                  icon={null}
                  label={t('Clear filter')}
                  onClick={() => onFilterChange(resetColumnFilter(filter, field))}
                />
              )}
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}

function SortItem({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean
  icon: React.ReactNode
  label: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex items-center gap-2 rounded px-2 py-1 text-xs text-left transition-colors hover:bg-accent hover:text-accent-foreground',
        active && 'bg-accent text-accent-foreground',
      )}
    >
      {icon}
      <span>{label}</span>
    </button>
  )
}
