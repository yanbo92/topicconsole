import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'show-system-resources'
const CHANGE_EVENT = 'topicconsole:system-resources-visibility-changed'

function readShowSystemResources(): boolean {
  return localStorage.getItem(STORAGE_KEY) === 'true'
}

function writeShowSystemResources(value: boolean) {
  localStorage.setItem(STORAGE_KEY, String(value))
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

export function useSystemResourcesVisibility() {
  const [showSystemResources, setShowSystemResourcesState] = useState(readShowSystemResources)

  useEffect(() => {
    const sync = () => setShowSystemResourcesState(readShowSystemResources())
    window.addEventListener('storage', sync)
    window.addEventListener(CHANGE_EVENT, sync)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener(CHANGE_EVENT, sync)
    }
  }, [])

  const setShowSystemResources = useCallback((value: boolean) => {
    writeShowSystemResources(value)
    setShowSystemResourcesState(value)
  }, [])

  return [showSystemResources, setShowSystemResources] as const
}
