import { useCallback, useEffect, useState } from 'react'

export const DEFAULT_STREAM_BUFFER_LIMIT = 1_000
export const MIN_STREAM_BUFFER_LIMIT = 100
export const MAX_STREAM_BUFFER_LIMIT = 10_000

const STORAGE_KEY = 'stream-buffer-limit'
const CHANGE_EVENT = 'topicconsole:stream-buffer-limit-changed'

export function normalizeStreamBufferLimit(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_STREAM_BUFFER_LIMIT
  return Math.min(MAX_STREAM_BUFFER_LIMIT, Math.max(MIN_STREAM_BUFFER_LIMIT, Math.round(value)))
}

export function readStreamBufferLimit(): number {
  if (typeof localStorage === 'undefined') return DEFAULT_STREAM_BUFFER_LIMIT
  const value = localStorage.getItem(STORAGE_KEY)
  if (value === null) return DEFAULT_STREAM_BUFFER_LIMIT
  return normalizeStreamBufferLimit(Number(value))
}

function writeStreamBufferLimit(value: number) {
  localStorage.setItem(STORAGE_KEY, String(value))
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

export function useStreamBufferLimit() {
  const [streamBufferLimit, setStreamBufferLimitState] = useState(readStreamBufferLimit)

  useEffect(() => {
    const sync = () => setStreamBufferLimitState(readStreamBufferLimit())
    window.addEventListener('storage', sync)
    window.addEventListener(CHANGE_EVENT, sync)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener(CHANGE_EVENT, sync)
    }
  }, [])

  const setStreamBufferLimit = useCallback((value: number) => {
    const normalized = normalizeStreamBufferLimit(value)
    writeStreamBufferLimit(normalized)
    setStreamBufferLimitState(normalized)
  }, [])

  return [streamBufferLimit, setStreamBufferLimit] as const
}
