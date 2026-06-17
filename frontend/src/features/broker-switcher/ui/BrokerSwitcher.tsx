import { useEffect, useState } from 'react'
import { Check, ChevronDown, Server } from 'lucide-react'

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/shared/ui/popover'
import { Button } from '@/shared/ui/button'
import { useProfileStore, useFlatBrokers } from '@entities/profile'

export function BrokerSwitcher() {
  const brokers = useFlatBrokers()
  const activeBrokerId = useProfileStore((s) => s.activeBrokerId)
  const setActiveBroker = useProfileStore((s) => s.setActiveBroker)
  const [open, setOpen] = useState(false)

  // Cmd/Ctrl+K → open broker quick-switcher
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

  const active = brokers.find((b) => b.id === activeBrokerId)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          className="h-7 w-44 justify-between gap-1 px-2 text-sm"
          aria-label="Switch broker (⌘K)"
        >
          <span className="flex min-w-0 items-center gap-1.5">
            <Server className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate">{active?.name ?? 'Select broker'}</span>
          </span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-52 p-1" align="start">
        {brokers.length === 0 ? (
          <p className="px-2 py-1.5 text-sm text-muted-foreground">No brokers yet</p>
        ) : (
          brokers.map((b) => (
            <button
              key={b.id}
              className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground"
              onClick={() => {
                setActiveBroker(b.id === activeBrokerId ? null : b.id)
                setOpen(false)
              }}
            >
              <Check className={`h-3.5 w-3.5 shrink-0 ${b.id === activeBrokerId ? 'opacity-100' : 'opacity-0'}`} />
              <span className="truncate">{b.name}</span>
            </button>
          ))
        )}
      </PopoverContent>
    </Popover>
  )
}
