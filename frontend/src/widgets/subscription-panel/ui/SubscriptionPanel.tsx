import { CheckCheck } from 'lucide-react'

import { useSessionStore } from '@entities/session'
import { Separator } from '@/shared/ui/separator'

export function SubscriptionPanel() {
  const { sessions, activeSessionId } = useSessionStore()
  const session = activeSessionId ? sessions[activeSessionId] : null

  if (!session || session.mode !== 'consumer' || !session.subscriptionName) {
    return null
  }

  return (
    <div className="shrink-0 border-t border-border">
      <Separator />
      <div className="flex items-center gap-3 px-3 py-2 text-xs">
        <span className="shrink-0 text-muted-foreground">Subscription</span>
        <span className="shrink-0 rounded border border-border bg-muted/40 px-1.5 py-0.5 font-mono text-foreground">
          {session.subscriptionName}
        </span>
        <span className="shrink-0 text-muted-foreground">topic</span>
        <span className="truncate font-mono text-foreground/80">{session.topic}</span>

        <span className="ml-auto shrink-0 text-muted-foreground/60">
          {session.messages.length.toLocaleString()} received
        </span>
        <span className="flex shrink-0 items-center gap-1 text-muted-foreground/70">
          <CheckCheck className="h-3 w-3" />
          Ack from stream toolbar
        </span>
      </div>
    </div>
  )
}
