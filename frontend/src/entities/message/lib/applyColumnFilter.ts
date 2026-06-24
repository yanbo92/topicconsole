import { JSONPath } from 'jsonpath-plus'
import { search as jmespathSearch } from 'jmespath'
import type { PulsarMessage } from '../model/types'
import type {
  ColumnFilterState,
  EntryFilter,
  TimestampFilter,
  ValueFilterMode,
} from '../model/filter'

type JsonPathInput = null | boolean | number | string | object | unknown[]

function parseIntOrNaN(value: string): number {
  const trimmed = value.trim()
  if (trimmed === '') return NaN
  const n = Number(trimmed)
  return Number.isInteger(n) ? n : NaN
}

function matchesEntry(msg: PulsarMessage, f: EntryFilter): boolean {
  const partition = parseIntOrNaN(f.partition)
  if (!Number.isNaN(partition) && msg.partition !== partition) return false

  const min = parseIntOrNaN(f.entryIdMin)
  if (!Number.isNaN(min) && msg.entryId < min) return false

  const max = parseIntOrNaN(f.entryIdMax)
  if (!Number.isNaN(max) && msg.entryId > max) return false

  return true
}

function matchesTimestamp(msg: PulsarMessage, f: TimestampFilter): boolean {
  const msgTs = Date.parse(msg.timestamp)
  if (Number.isNaN(msgTs)) return true

  if (f.from.trim() !== '') {
    const from = Date.parse(f.from)
    if (!Number.isNaN(from) && msgTs < from) return false
  }
  if (f.to.trim() !== '') {
    const to = Date.parse(f.to)
    if (!Number.isNaN(to) && msgTs > to) return false
  }
  return true
}

function matchesText(field: string, pattern: string): boolean {
  const trimmed = pattern.trim()
  if (trimmed === '') return true
  return field.toLowerCase().includes(trimmed.toLowerCase())
}

interface JsonParseResult {
  ok: boolean
  json: unknown
}

function parseValueJson(value: string): JsonParseResult {
  try {
    return { ok: true, json: JSON.parse(value) }
  } catch {
    return { ok: false, json: null }
  }
}

function hasProjectedValue(value: unknown): boolean {
  if (value == null || value === false) return false
  if (typeof value === 'string') return value.trim() !== ''
  if (Array.isArray(value)) return value.some(hasProjectedValue)
  if (typeof value === 'object') return Object.keys(value).length > 0
  return true
}

function formatProjectedValue(value: unknown): string {
  if (Array.isArray(value) && value.length === 1) return formatProjectedValue(value[0])
  if (typeof value === 'string') return value
  return JSON.stringify(value)
}

function readProjectedValue(
  json: unknown,
  expression: string,
  mode: Exclude<ValueFilterMode, 'contains'>,
): unknown {
  if (mode === 'jsonpath') {
    return JSONPath({
      path: expression,
      json: json as JsonPathInput,
      wrap: true,
      eval: 'safe',
      ignoreEvalErrors: true,
    })
  }
  return jmespathSearch(json, expression)
}

function getValueMode(filter: ColumnFilterState): ValueFilterMode {
  return filter.valueMode ?? 'contains'
}

function matchesValue(value: string, filter: ColumnFilterState): boolean {
  const pattern = filter.value.trim()
  if (pattern === '') return true
  const mode = getValueMode(filter)
  if (mode === 'contains') return matchesText(value, pattern)

  const parsed = parseValueJson(value)
  if (!parsed.ok) return false

  try {
    return hasProjectedValue(readProjectedValue(parsed.json, pattern, mode))
  } catch {
    return false
  }
}

export function getMessageDisplayValue(
  message: PulsarMessage,
  filter: ColumnFilterState,
): string {
  const expression = filter.value.trim()
  const mode = getValueMode(filter)
  if (mode === 'contains' || expression === '') return message.value

  const parsed = parseValueJson(message.value)
  if (!parsed.ok) return ''

  try {
    const result = readProjectedValue(parsed.json, expression, mode)
    return hasProjectedValue(result) ? formatProjectedValue(result) : ''
  } catch {
    return ''
  }
}

export function applyColumnFilter(
  messages: PulsarMessage[],
  filter: ColumnFilterState,
): PulsarMessage[] {
  return messages.filter(
    (msg) =>
      matchesEntry(msg, filter.entry) &&
      matchesTimestamp(msg, filter.timestamp) &&
      matchesText(msg.key, filter.key) &&
      matchesValue(msg.value, filter),
  )
}
