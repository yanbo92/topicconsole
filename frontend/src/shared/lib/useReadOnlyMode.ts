import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'read-only-mode'
const CHANGE_EVENT = 'topicconsole:read-only-mode-changed'

function readReadOnlyMode(): boolean {
  return localStorage.getItem(STORAGE_KEY) !== 'false'
}

function writeReadOnlyMode(value: boolean) {
  localStorage.setItem(STORAGE_KEY, String(value))
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

export function useReadOnlyMode() {
  const [readOnlyMode, setReadOnlyModeState] = useState(readReadOnlyMode)

  useEffect(() => {
    const sync = () => setReadOnlyModeState(readReadOnlyMode())
    window.addEventListener('storage', sync)
    window.addEventListener(CHANGE_EVENT, sync)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener(CHANGE_EVENT, sync)
    }
  }, [])

  const setReadOnlyMode = useCallback((value: boolean) => {
    writeReadOnlyMode(value)
    setReadOnlyModeState(value)
  }, [])

  return [readOnlyMode, setReadOnlyMode] as const
}
