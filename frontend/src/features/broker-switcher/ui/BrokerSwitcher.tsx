import { useEffect, useState } from 'react'
import { Check, ChevronDown, Server } from 'lucide-react'

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/shared/ui/popover'
import { Button } from '@/shared/ui/button'
import { EventsOn, SwitchProfile } from '@shared/api'
import { useProfileStore } from '@entities/profile'

export function BrokerSwitcher() {
  const profiles = useProfileStore((s) => s.profiles)
  const activeProfileId = useProfileStore((s) => s.activeProfileId)
  const setActiveProfileId = useProfileStore((s) => s.setActiveProfileId)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    return EventsOn('profile:switched', (id: string) => {
      setActiveProfileId(id)
    })
  }, [setActiveProfileId])

  // Cmd/Ctrl+K → open config quick-switcher
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  const active = profiles.find((p) => p.id === activeProfileId)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          className="h-7 w-44 justify-between gap-1 px-2 text-sm"
          aria-label="Switch config (⌘K)"
        >
          <span className="flex min-w-0 items-center gap-1.5">
            <Server className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate">{active?.name ?? 'Select config'}</span>
          </span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-52 p-1" align="start">
        {profiles.length === 0 ? (
          <p className="px-2 py-1.5 text-sm text-muted-foreground">No configs yet</p>
        ) : (
          profiles.map((p) => (
            <button
              key={p.id}
              className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground"
              onClick={async () => {
                await SwitchProfile(p.id)
                setActiveProfileId(p.id)
                setOpen(false)
              }}
            >
              <Check className={`h-3.5 w-3.5 shrink-0 ${p.id === activeProfileId ? 'opacity-100' : 'opacity-0'}`} />
              <span className="truncate">{p.name}</span>
            </button>
          ))
        )}
      </PopoverContent>
    </Popover>
  )
}
