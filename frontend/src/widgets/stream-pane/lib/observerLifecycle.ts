import type { ColumnFilterState } from '../../../entities/message/model/filter'
import { EMPTY_COLUMN_FILTER, observerFilterSignature } from '../../../entities/message/model/filter'
import type { StreamSession } from '../../../entities/session/model/store'

type RestartDependencies = {
  sessions: () => Record<string, StreamSession>
  filter: (topic: string) => ColumnFilterState
  start: (session: StreamSession, filter: ColumnFilterState) => Promise<string>
  stop: (id: string) => Promise<void>
  clear: (id: string) => void
  stopped: (id: string) => void
  state: (id: string, restarting: boolean, error?: string) => void
  replace: (oldId: string, newId: string, signature: string) => void
}

// Workspace ownership serializes one replacement per source session, including
// while its tab is hidden. Every awaited RPC rechecks the user's current intent.
export function createObserverLifecycle(deps: RestartDependencies) {
  const timers = new Map<string, { signature: string; handle: ReturnType<typeof setTimeout> }>()
  const pending = new Set<string>()
  let disposed = false

  const signatureFor = (session: StreamSession) => observerFilterSignature(deps.filter(session.topic))
  const isCurrent = (id: string, status: StreamSession['status'], signature: string) => {
    const session = deps.sessions()[id]
    return !disposed && session?.status === status && signatureFor(session) === signature
  }

  async function restart(id: string, manual = false) {
    const session = deps.sessions()[id]
    const status = manual ? 'stopped' : 'running'
    if (disposed || pending.has(id) || !session || session.mode !== 'observer' || session.status !== status) return
    pending.add(id)
    const filter = deps.filter(session.topic)
    const signature = observerFilterSignature(filter)
    deps.state(id, true)
    try {
      deps.clear(id)
      if (!manual) {
        await deps.stop(id)
      }
      if (!isCurrent(id, status, signature)) return
      const nextId = await deps.start(session, filter)
      if (!isCurrent(id, status, signature)) {
        await deps.stop(nextId)
        return
      }
      deps.replace(id, nextId, signature)
    } catch (err) {
      if (deps.sessions()[id]) {
        deps.stopped(id)
        deps.state(id, true, String(err))
      }
    } finally {
      pending.delete(id)
      const current = deps.sessions()[id]
      if (current) deps.state(id, false, current.error)
      sync()
    }
  }

  function sync() {
    if (disposed) return
    const sessions = deps.sessions()
    for (const [id, timer] of timers) {
      const session = sessions[id]
      if (!session || session.status !== 'running' || signatureFor(session) !== timer.signature) {
        clearTimeout(timer.handle)
        timers.delete(id)
      }
    }
    for (const session of Object.values(sessions)) {
      if (session.mode !== 'observer' || session.status !== 'running' || pending.has(session.id) || timers.has(session.id)) continue
      const signature = signatureFor(session)
      // Legacy unfiltered starts have no applied signature.
      if (signature === (session.backendFilterSignature ?? observerFilterSignature(EMPTY_COLUMN_FILTER))) continue
      const handle = setTimeout(() => {
        timers.delete(session.id)
        void restart(session.id)
      }, 450)
      timers.set(session.id, { signature, handle })
    }
  }

  return {
    sync,
    start: (id: string) => restart(id, true),
    dispose: () => {
      disposed = true
      for (const timer of timers.values()) clearTimeout(timer.handle)
      timers.clear()
      // In-flight starts will stop their result; interrupted readers stay stopped.
      for (const id of pending) deps.stopped(id)
    },
  }
}
