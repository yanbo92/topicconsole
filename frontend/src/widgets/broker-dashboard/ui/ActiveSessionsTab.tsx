import { Eye, Users, Square } from 'lucide-react'

import { IconButton } from '@/shared/ui/icon-button'
import { useSessionStore } from '@entities/session'
import { StopSession } from '@shared/api'

interface Props {
  profileId: string
}

export function ActiveSessionsTab({ profileId }: Props) {
  const { sessions, activeSessionId, setActiveSessionId, markSessionStopped } = useSessionStore()

  const profileSessions = Object.values(sessions).filter((s) => s.profileId === profileId)

  const handleStop = async (sessionId: string) => {
    markSessionStopped(sessionId)
    await StopSession(sessionId)
  }

  if (profileSessions.length === 0) {
    return (
      <div className="flex h-full items-center justify-center py-12 text-xs text-muted-foreground">
        No active sessions for this config.
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-1 p-3">
      {profileSessions.map((session) => {
        const isStopped = session.status === 'stopped'
        return (
          <button
            key={session.id}
            onClick={() => setActiveSessionId(session.id)}
            className={`flex items-center gap-3 rounded-md border px-3 py-2 text-xs transition-colors ${
              session.id === activeSessionId
                ? 'border-primary/40 bg-accent'
                : 'border-border hover:bg-accent/50'
            }`}
          >
            {session.mode === 'consumer' ? (
              <Users className="h-3.5 w-3.5 shrink-0 text-primary/70" />
            ) : (
              <Eye className="h-3.5 w-3.5 shrink-0 text-primary/70" />
            )}
            <div className="flex-1 min-w-0 text-left">
              <span className="font-mono text-foreground/90">{session.topic}</span>
              {session.mode === 'consumer' && session.subscriptionName && (
                <span className="ml-2 text-muted-foreground">subscription: {session.subscriptionName}</span>
              )}
            </div>
            <span className="tabular-nums text-muted-foreground shrink-0">
              {session.messages.length.toLocaleString()} msgs
            </span>
            {isStopped && (
              <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                Stopped
              </span>
            )}
            <IconButton
              variant="ghost"
              size="icon"
              className="h-5 w-5 shrink-0 text-destructive hover:text-destructive"
              onClick={(e) => {
                e.stopPropagation()
                if (!isStopped) void handleStop(session.id)
              }}
              disabled={isStopped}
              tooltip={isStopped ? 'Session stopped' : 'Stop session'}
            >
              <Square className="h-3 w-3 fill-current" />
            </IconButton>
          </button>
        )
      })}
    </div>
  )
}
