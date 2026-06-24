export type ValueFilterMode = 'contains' | 'jsonpath' | 'jmespath'

export interface EntryFilter {
  partition: string
  entryIdMin: string
  entryIdMax: string
}

export interface TimestampFilter {
  from: string
  to: string
}

export interface ColumnFilterState {
  entry: EntryFilter
  timestamp: TimestampFilter
  key: string
  value: string
  valueMode: ValueFilterMode
}

export const EMPTY_COLUMN_FILTER: ColumnFilterState = {
  entry: { partition: '', entryIdMin: '', entryIdMax: '' },
  timestamp: { from: '', to: '' },
  key: '',
  value: '',
  valueMode: 'contains',
}

export function isEntryFilterActive(f: EntryFilter): boolean {
  return f.partition.trim() !== '' || f.entryIdMin.trim() !== '' || f.entryIdMax.trim() !== ''
}

export function isTimestampFilterActive(f: TimestampFilter): boolean {
  return f.from.trim() !== '' || f.to.trim() !== ''
}
