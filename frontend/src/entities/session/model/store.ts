import { create } from 'zustand'
import type {
  ColumnFilterState,
  PulsarMessage,
  SortState,
} from '@entities/message'
import { DEFAULT_SORT, EMPTY_COLUMN_FILTER, getComparator } from '@entities/message'
import { readStreamBufferLimit } from '@shared/lib/useStreamBufferLimit'

const messageArrivalOrder = new WeakMap<PulsarMessage, number>()
let nextArrivalOrder = 1

export type StreamStartMode = 'latest' | 'earliest' | 'timestamp'

export interface StreamSession {
  id: string
  profileId: string
  profileName: string
  topic: string
  startPosition: string
  startMode: StreamStartMode
  startTimestampMs?: number
  mode: 'observer' | 'consumer'
  status: 'running' | 'stopped'
  subscriptionName?: string
  messages: PulsarMessage[]
  backendFilterSignature?: string
  restarting?: boolean
  error?: string
}

interface SessionState {
  sessions: Record<string, StreamSession>
  activeSessionId: string | null
  messageLimit: number
  sortByTopic: Record<string, SortState>
  filterByTopic: Record<string, ColumnFilterState>

  addSession: (s: Omit<StreamSession, 'messages' | 'status'>) => void
  removeSession: (id: string) => void
  markSessionStopped: (id: string) => void
  replaceSessionId: (oldId: string, newId: string, backendFilterSignature?: string) => void
  setSessionRestartState: (id: string, restarting: boolean, error?: string) => void
  mergeMessages: (sessionId: string, batch: PulsarMessage[]) => void
  setMessageLimit: (messageLimit: number) => void
  setActiveSessionId: (id: string | null) => void
  clearMessages: (sessionId: string) => void
  getSort: (topic: string) => SortState
  setSort: (topic: string, sort: SortState) => void
  getFilter: (topic: string) => ColumnFilterState
  setFilter: (topic: string, filter: ColumnFilterState) => void
}

function mergeSorted(
  existing: PulsarMessage[],
  incoming: PulsarMessage[],
  compare: (a: PulsarMessage, b: PulsarMessage) => number,
): PulsarMessage[] {
  const out: PulsarMessage[] = new Array(existing.length + incoming.length)
  let i = 0
  let j = 0
  let k = 0
  while (i < existing.length && j < incoming.length) {
    out[k++] = compare(existing[i], incoming[j]) <= 0 ? existing[i++] : incoming[j++]
  }
  while (i < existing.length) out[k++] = existing[i++]
  while (j < incoming.length) out[k++] = incoming[j++]
  return out
}

function markArrivals(messages: PulsarMessage[]) {
  for (const message of messages) {
    if (!messageArrivalOrder.has(message)) {
      messageArrivalOrder.set(message, nextArrivalOrder)
      nextArrivalOrder += 1
    }
  }
}

function arrivalOrder(message: PulsarMessage): number {
  const order = messageArrivalOrder.get(message)
  if (order !== undefined) return order
  messageArrivalOrder.set(message, nextArrivalOrder)
  nextArrivalOrder += 1
  return nextArrivalOrder - 1
}

function capMessages(
  messages: PulsarMessage[],
  compare: (a: PulsarMessage, b: PulsarMessage) => number,
  messageLimit: number,
): PulsarMessage[] {
  if (messages.length <= messageLimit) return messages

  const keep = new Set(
    messages
      .slice()
      .sort((a, b) => arrivalOrder(b) - arrivalOrder(a))
      .slice(0, messageLimit),
  )
  return messages.filter((message) => keep.has(message)).sort(compare)
}

export const useSessionStore = create<SessionState>((set, get) => ({
  sessions: {},
  activeSessionId: null,
  messageLimit: readStreamBufferLimit(),
  sortByTopic: {},
  filterByTopic: {},

  addSession: (s) =>
    set((state) => ({
      sessions: { ...state.sessions, [s.id]: { ...s, status: 'running', messages: [] } },
      activeSessionId: s.id,
    })),

  removeSession: (id) =>
    set((state) => {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { [id]: _removed, ...rest } = state.sessions
      return {
        sessions: rest,
        activeSessionId: state.activeSessionId === id ? null : state.activeSessionId,
      }
    }),

  markSessionStopped: (id) =>
    set((state) => {
      const session = state.sessions[id]
      if (!session || session.status === 'stopped') return state
      return {
        sessions: { ...state.sessions, [id]: { ...session, status: 'stopped' } },
      }
    }),

  replaceSessionId: (oldId, newId, backendFilterSignature) =>
    set((state) => {
      const session = state.sessions[oldId]
      if (!session) return state
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { [oldId]: _removed, ...rest } = state.sessions
      return {
        sessions: {
          ...rest,
          [newId]: { ...session, id: newId, status: 'running', restarting: false, error: undefined, backendFilterSignature },
        },
        activeSessionId: state.activeSessionId === oldId ? newId : state.activeSessionId,
      }
    }),

  setSessionRestartState: (id, restarting, error) =>
    set((state) => {
      const session = state.sessions[id]
      if (!session) return state
      return { sessions: { ...state.sessions, [id]: { ...session, restarting, error, backendFilterSignature: restarting ? '' : session.backendFilterSignature } } }
    }),

  mergeMessages: (sessionId, batch) =>
    set((state) => {
      const session = state.sessions[sessionId]
      if (!session || session.status === 'stopped' || session.restarting ||
        (session.mode === 'observer' && session.backendFilterSignature === '') || batch.length === 0) return state
      const sort = state.sortByTopic[session.topic] ?? DEFAULT_SORT
      const compare = getComparator(sort)
      markArrivals(batch)
      const sortedBatch = batch.slice().sort(compare)
      const merged = mergeSorted(session.messages, sortedBatch, compare)
      const capped = capMessages(merged, compare, state.messageLimit)
      return {
        sessions: { ...state.sessions, [sessionId]: { ...session, messages: capped } },
      }
    }),

  setMessageLimit: (messageLimit) =>
    set((state) => {
      if (state.messageLimit === messageLimit) return state
      const sessions = Object.fromEntries(Object.entries(state.sessions).map(([id, session]) => {
        const sort = state.sortByTopic[session.topic] ?? DEFAULT_SORT
        return [id, { ...session, messages: capMessages(session.messages, getComparator(sort), messageLimit) }]
      }))
      return { messageLimit, sessions }
    }),

  setActiveSessionId: (id) => set({ activeSessionId: id }),

  clearMessages: (sessionId) =>
    set((state) => {
      const session = state.sessions[sessionId]
      if (!session) return state
      return {
        sessions: { ...state.sessions, [sessionId]: { ...session, messages: [] } },
      }
    }),

  getSort: (topic) => get().sortByTopic[topic] ?? DEFAULT_SORT,

  setSort: (topic, sort) =>
    set((state) => {
      const effective = sort.length === 0 ? DEFAULT_SORT : sort
      const compare = getComparator(effective)
      const nextSessions: Record<string, StreamSession> = {}
      for (const [id, session] of Object.entries(state.sessions)) {
        if (session.topic === topic && session.messages.length > 0) {
          nextSessions[id] = {
            ...session,
            messages: session.messages.slice().sort(compare),
          }
        } else {
          nextSessions[id] = session
        }
      }
      return {
        sortByTopic: { ...state.sortByTopic, [topic]: sort },
        sessions: nextSessions,
      }
    }),

  getFilter: (topic) => get().filterByTopic[topic] ?? EMPTY_COLUMN_FILTER,

  setFilter: (topic, filter) =>
    set((state) => ({
      filterByTopic: { ...state.filterByTopic, [topic]: filter },
    })),
}))
