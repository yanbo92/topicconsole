import type { ColumnFilterState, SortField } from '@entities/message'
import {
  EMPTY_COLUMN_FILTER,
  isEntryFilterActive,
  isTimestampFilterActive,
} from '@entities/message'

export function resetColumnFilter(
  filter: ColumnFilterState,
  field: SortField,
): ColumnFilterState {
  switch (field) {
    case 'partition-entry':
      return { ...filter, entry: EMPTY_COLUMN_FILTER.entry }
    case 'timestamp':
      return { ...filter, timestamp: EMPTY_COLUMN_FILTER.timestamp }
    case 'key':
      return { ...filter, key: '' }
    case 'value':
      return { ...filter, value: '', valueMode: EMPTY_COLUMN_FILTER.valueMode }
  }
}

export function isColumnFilterActive(
  filter: ColumnFilterState,
  field: SortField,
): boolean {
  switch (field) {
    case 'partition-entry':
      return isEntryFilterActive(filter.entry)
    case 'timestamp':
      return isTimestampFilterActive(filter.timestamp)
    case 'key':
      return filter.key.trim() !== ''
    case 'value':
      return filter.value.trim() !== ''
  }
}
