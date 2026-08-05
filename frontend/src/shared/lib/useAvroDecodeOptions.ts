import { useCallback, useEffect, useMemo, useState } from 'react'
import type { schema } from '@shared/api'

const TRAILING_BYTES_KEY = 'avro-allow-trailing-bytes'
const TRAILING_DEFAULTS_KEY = 'avro-apply-trailing-field-defaults'
const CHANGE_EVENT = 'topicconsole:avro-decode-options-changed'

function readBoolean(key: string, defaultValue: boolean): boolean {
  const value = localStorage.getItem(key)
  if (value === null) return defaultValue
  return value !== 'false'
}

function writeBoolean(key: string, value: boolean) {
  localStorage.setItem(key, String(value))
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

function readOptions(): schema.DecodeOptions {
  return {
    allowTrailingBytes: readBoolean(TRAILING_BYTES_KEY, true),
    applyTrailingFieldDefaults: readBoolean(TRAILING_DEFAULTS_KEY, true),
  }
}

export function useAvroDecodeOptions() {
  const [options, setOptions] = useState(readOptions)

  useEffect(() => {
    const sync = () => setOptions(readOptions())
    window.addEventListener('storage', sync)
    window.addEventListener(CHANGE_EVENT, sync)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener(CHANGE_EVENT, sync)
    }
  }, [])

  const setAllowTrailingBytes = useCallback((value: boolean) => {
    writeBoolean(TRAILING_BYTES_KEY, value)
    setOptions(readOptions())
  }, [])

  const setApplyTrailingFieldDefaults = useCallback((value: boolean) => {
    writeBoolean(TRAILING_DEFAULTS_KEY, value)
    setOptions(readOptions())
  }, [])

  return useMemo(() => ({
    options,
    setAllowTrailingBytes,
    setApplyTrailingFieldDefaults,
  }), [options, setAllowTrailingBytes, setApplyTrailingFieldDefaults])
}
