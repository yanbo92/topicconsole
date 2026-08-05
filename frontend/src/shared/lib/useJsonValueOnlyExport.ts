import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'message-export-json-value-only'
const CHANGE_EVENT = 'topicconsole:message-export-json-value-only-changed'

export function readJsonValueOnlyExport(): boolean {
  return localStorage.getItem(STORAGE_KEY) !== 'false'
}

function writeJsonValueOnlyExport(value: boolean) {
  localStorage.setItem(STORAGE_KEY, String(value))
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

export function useJsonValueOnlyExport() {
  const [jsonValueOnlyExport, setJsonValueOnlyExportState] = useState(readJsonValueOnlyExport)

  useEffect(() => {
    const sync = () => setJsonValueOnlyExportState(readJsonValueOnlyExport())
    window.addEventListener('storage', sync)
    window.addEventListener(CHANGE_EVENT, sync)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener(CHANGE_EVENT, sync)
    }
  }, [])

  const setJsonValueOnlyExport = useCallback((value: boolean) => {
    writeJsonValueOnlyExport(value)
    setJsonValueOnlyExportState(value)
  }, [])

  return [jsonValueOnlyExport, setJsonValueOnlyExport] as const
}
