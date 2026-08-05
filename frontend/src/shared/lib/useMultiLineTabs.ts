import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'multi-line-tabs'
const CHANGE_EVENT = 'topicconsole:multi-line-tabs-changed'

function readMultiLineTabs(): boolean {
  // Multi-line is the default; only an explicit 'false' turns it off.
  return localStorage.getItem(STORAGE_KEY) !== 'false'
}

function writeMultiLineTabs(value: boolean) {
  localStorage.setItem(STORAGE_KEY, String(value))
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

export function useMultiLineTabs() {
  const [multiLineTabs, setMultiLineTabsState] = useState(readMultiLineTabs)

  useEffect(() => {
    const sync = () => setMultiLineTabsState(readMultiLineTabs())
    window.addEventListener('storage', sync)
    window.addEventListener(CHANGE_EVENT, sync)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener(CHANGE_EVENT, sync)
    }
  }, [])

  const setMultiLineTabs = useCallback((value: boolean) => {
    writeMultiLineTabs(value)
    setMultiLineTabsState(value)
  }, [])

  return [multiLineTabs, setMultiLineTabs] as const
}
