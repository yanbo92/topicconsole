import type { StreamSession } from '../../../entities/session/model/store'

type Dependencies = {
  session: (id: string) => StreamSession | undefined
  subscribe: (id: string) => () => void
  activate: (id: string) => Promise<void>
  failed: (id: string, error: string) => void
}

export function subscribeStreams(ids: string[], deps: Dependencies): () => void {
  let disposed = false
  const unsubscribes = ids.map(deps.subscribe)
  // Register every event listener before releasing any paused reader.
  for (const id of ids) {
    const session = deps.session(id)
    if (session?.mode !== 'observer' || session.status !== 'running' || session.restarting || session.backendFilterSignature === '') continue
    void deps.activate(id).catch((err) => {
      const current = deps.session(id)
      // A late activation failure must not cancel a newer filter restart.
      if (disposed || !current || current.status !== 'running' || current.restarting || current.backendFilterSignature === '') return
      deps.failed(id, String(err))
    })
  }
  return () => {
    disposed = true
    for (const unsubscribe of unsubscribes) unsubscribe()
  }
}
