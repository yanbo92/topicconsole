import type { messagefilter } from '@shared/api'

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

export function isColumnFilterActive(f: ColumnFilterState): boolean {
  return isEntryFilterActive(f.entry) ||
    isTimestampFilterActive(f.timestamp) ||
    f.key.trim() !== '' ||
    f.value.trim() !== ''
}

export function toBackendFilter(f: ColumnFilterState): messagefilter.Filter {
  const result: messagefilter.Filter = {
    partition: f.entry.partition.trim() || undefined,
    entryIdMin: f.entry.entryIdMin.trim() || undefined,
    entryIdMax: f.entry.entryIdMax.trim() || undefined,
    keyPattern: f.key.trim() || undefined,
    valuePattern: f.value.trim() || undefined,
    valueMode: f.value.trim() ? f.valueMode : undefined,
  }
  const from = Date.parse(f.timestamp.from)
  const to = Date.parse(f.timestamp.to)
  if (f.timestamp.from.trim() !== '') {
    if (Number.isNaN(from)) throw new Error('Invalid publish time lower bound')
    result.timestampFrom = from
  }
  if (f.timestamp.to.trim() !== '') {
    if (Number.isNaN(to)) throw new Error('Invalid publish time upper bound')
    result.timestampTo = to
  }
  return result
}

export function observerFilterSignature(filter: ColumnFilterState): string {
  return JSON.stringify(filter)
}
