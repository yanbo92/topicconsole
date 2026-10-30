import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'
import { create } from 'zustand'

async function load(relative, imports = {}, globals = {}) {
  const source = await readFile(new URL(relative, import.meta.url), 'utf8')
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } })
  const module = { exports: {} }
  vm.runInNewContext(compiled.outputText, {
    module, exports: module.exports,
    require: (name) => { assert.ok(name in imports, `unexpected import ${name}`); return imports[name] },
    ...globals,
  })
  return module.exports
}

const filters = await load('../src/entities/message/model/filter.ts')
const { EMPTY_COLUMN_FILTER, observerFilterSignature, toBackendFilter } = filters
const filter = (value = '') => ({ ...EMPTY_COLUMN_FILTER, value })
const deferred = () => {
  let resolve, reject
  const promise = new Promise((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}
const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve() }

async function fixture() {
  let clock = 0, nextId = 0
  const timers = new Map()
  const { createObserverLifecycle } = await load('../src/widgets/stream-pane/lib/observerLifecycle.ts', {
    '../../../entities/message/model/filter': filters,
  }, {
    setTimeout: (callback, delay) => { const id = ++nextId; timers.set(id, { callback, time: clock + delay }); return id },
    clearTimeout: (id) => timers.delete(id),
  })
  const sessions = {}, byTopic = {}, starts = [], stops = []
  let start = async () => `replacement-${starts.length}`
  let stop = async () => {}
  const lifecycle = createObserverLifecycle({
    sessions: () => sessions,
    filter: (topic) => byTopic[topic] ?? filter(),
    start: async (session, applied) => { starts.push({ session, filter: applied }); return start(session, applied) },
    stop: async (id) => { stops.push(id); return stop(id) },
    clear: (id) => { if (sessions[id]) sessions[id].messages = [] },
    stopped: (id) => { if (sessions[id]) sessions[id].status = 'stopped' },
    state: (id, restarting, error) => { if (sessions[id]) Object.assign(sessions[id], { restarting, error, backendFilterSignature: restarting ? '' : sessions[id].backendFilterSignature }) },
    replace: (oldId, newId, signature) => {
      sessions[newId] = { ...sessions[oldId], id: newId, status: 'running', restarting: false, error: undefined, backendFilterSignature: signature }
      delete sessions[oldId]
    },
  })
  return {
    sessions, byTopic, starts, stops, lifecycle,
    setStart: (fn) => { start = fn }, setStop: (fn) => { stop = fn },
    add: (id, topic = 'topic', overrides = {}) => {
      sessions[id] = { id, topic, profileId: 'profile', mode: 'observer', status: 'running', startMode: 'timestamp', startTimestampMs: 1000, messages: ['old'], backendFilterSignature: observerFilterSignature(filter()), ...overrides }
    },
    tick: async (ms = 450) => {
      clock += ms
      for (const [id, timer] of [...timers]) if (timer.time <= clock) { timers.delete(id); timer.callback() }
      await flush()
    },
  }
}

test('debounces fast edits and passes original start time plus the latest filter', async () => {
  const f = await fixture(); f.add('old')
  f.byTopic.topic = filter('first'); f.lifecycle.sync(); await f.tick(300)
  f.byTopic.topic = filter('latest'); f.lifecycle.sync(); await f.tick(449)
  assert.equal(f.starts.length, 0)
  await f.tick(1)
  assert.equal(f.starts.length, 1)
  assert.equal(f.starts[0].filter.value, 'latest')
  assert.equal(f.starts[0].session.startTimestampMs, 1000)
  assert.equal(f.sessions['replacement-1'].messages.length, 0)
})

test('keeps one restart in flight and stops stale results before applying a newer filter', async () => {
  const f = await fixture(); f.add('old')
  const pending = deferred(); f.setStart(() => pending.promise)
  f.byTopic.topic = filter('first'); f.lifecycle.sync(); await f.tick()
  f.byTopic.topic = filter('second'); f.lifecycle.sync(); await f.tick()
  assert.equal(f.starts.length, 1)
  pending.resolve('stale'); await flush()
  assert.ok(f.stops.includes('stale'))
  assert.ok(!f.sessions.stale)
  f.setStart(async () => 'fresh'); await f.tick()
  assert.equal(f.starts.length, 2)
  assert.equal(f.starts[1].filter.value, 'second')
  assert.ok(f.sessions.fresh)
})

for (const action of ['stop', 'close', 'dispose']) {
  for (const phase of ['stopping', 'starting']) {
    test(`${action} while ${phase} cannot resurrect a reader`, async () => {
      const f = await fixture(); f.add('old')
      const pending = deferred()
      if (phase === 'stopping') f.setStop(() => pending.promise)
      else f.setStart(() => pending.promise)
      f.byTopic.topic = filter('new'); f.lifecycle.sync(); await f.tick()
      if (action === 'stop') f.sessions.old.status = 'stopped'
      else if (action === 'close') delete f.sessions.old
      else f.lifecycle.dispose()
      pending.resolve(phase === 'starting' ? 'orphan' : undefined); await flush()
      assert.ok(!f.sessions.orphan)
      if (phase === 'starting') assert.ok(f.stops.includes('orphan'))
      else assert.equal(f.starts.length, 0)
    })
  }
}

test('same-topic inactive observers restart but consumers and unrelated topics do not', async () => {
  const f = await fixture(); f.add('visible'); f.add('hidden'); f.add('other', 'other-topic'); f.add('consumer', 'topic', { mode: 'consumer' })
  f.byTopic.topic = filter('match'); f.lifecycle.sync(); await f.tick()
  assert.deepEqual(f.starts.map(({ session }) => session.id).sort(), ['hidden', 'visible'])
})

test('applied signature survives bridge remount without restarting a filtered reader', async () => {
  const f = await fixture(); f.byTopic.topic = filter('existing')
  f.add('filtered', 'topic', { backendFilterSignature: observerFilterSignature(f.byTopic.topic) })
  f.lifecycle.sync(); await f.tick()
  assert.equal(f.starts.length, 0)
})

test('manual starts use current filter and stop a result after its tab closes', async () => {
  const f = await fixture(); f.add('stopped', 'topic', { status: 'stopped' }); f.byTopic.topic = filter('active')
  const pending = deferred(); f.setStart(() => pending.promise)
  const start = f.lifecycle.start('stopped'); await flush()
  assert.equal(f.starts[0].filter.value, 'active')
  delete f.sessions.stopped; pending.resolve('orphan'); await start
  assert.ok(f.stops.includes('orphan'))
  assert.ok(!f.sessions.orphan)
})

for (const phase of ['stop', 'start']) {
  test(`${phase} failure stops the session and exposes an error without retrying forever`, async () => {
    const f = await fixture(); f.add('old')
    const fail = async () => { throw new Error(`${phase} failed`) }
    if (phase === 'stop') f.setStop(fail); else f.setStart(fail)
    f.byTopic.topic = filter('new'); f.lifecycle.sync(); await f.tick(); await f.tick()
    assert.equal(f.sessions.old.status, 'stopped')
    assert.equal(f.sessions.old.error, `${phase === 'stop' ? 'Error: stop' : 'Error: start'} failed`)
    assert.equal(f.sessions.old.restarting, false)
    assert.ok(f.starts.length <= 1)
  })
}

test('filter serialization rejects invalid timestamps instead of silently broadening the reader', () => {
  assert.throws(() => toBackendFilter({ ...filter(), timestamp: { from: 'bad-time', to: '' } }), /Invalid publish time/)
})

for (const phase of ['stopping', 'starting']) {
  test(`restores original filter after a stale restart while ${phase}`, async () => {
    const f = await fixture(); f.add('old')
    const pending = deferred()
    if (phase === 'stopping') f.setStop(() => pending.promise)
    else f.setStart(() => pending.promise)
    f.byTopic.topic = filter('temporary'); f.lifecycle.sync(); await f.tick()
    f.byTopic.topic = filter(); f.lifecycle.sync()
    pending.resolve(phase === 'starting' ? 'stale' : undefined); await flush()
    f.setStart(async () => 'restored'); f.setStop(async () => {})
    await f.tick()
    assert.ok(f.sessions.restored)
    assert.equal(f.sessions.restored.status, 'running')
    assert.equal(f.starts.at(-1).filter.value, '')
  })
}

const { subscribeStreams } = await load('../src/widgets/stream-pane/lib/subscribeStreams.ts')

test('subscribes every listener before activation so immediate replay is delivered', async () => {
  const calls = [], listeners = new Map(), delivered = []
  const sessions = { a: { mode: 'observer', status: 'running' }, b: { mode: 'observer', status: 'running' } }
  const unsubscribe = subscribeStreams(['a', 'b'], {
    session: (id) => sessions[id],
    subscribe: (id) => { calls.push(`listen:${id}`); listeners.set(id, (msg) => delivered.push(msg)); return () => listeners.delete(id) },
    activate: async (id) => { calls.push(`activate:${id}`); listeners.get(id)(`history:${id}`) },
    failed: () => assert.fail('activation unexpectedly failed'),
  })
  await flush()
  assert.deepEqual(calls, ['listen:a', 'listen:b', 'activate:a', 'activate:b'])
  assert.deepEqual(delivered, ['history:a', 'history:b'])
  unsubscribe(); assert.equal(listeners.size, 0)
})

test('skips removed backend IDs during a restart and ignores late activation errors', async () => {
  const pending = deferred(), failures = [], activated = []
  const sessions = { restarting: { mode: 'observer', status: 'running', restarting: true }, removedBackend: { mode: 'observer', status: 'running', backendFilterSignature: '' }, active: { mode: 'observer', status: 'running' } }
  const unsubscribe = subscribeStreams(['restarting', 'removedBackend', 'active'], {
    session: (id) => sessions[id], subscribe: () => () => {},
    activate: (id) => { activated.push(id); return pending.promise },
    failed: (id) => failures.push(id),
  })
  sessions.active.restarting = true
  pending.reject(new Error('old backend session removed')); await flush()
  assert.deepEqual(activated, ['active'])
  assert.deepEqual(failures, [])
  unsubscribe()
})

test('unsupported backend expression is surfaced with no unfiltered retry', async () => {
  const f = await fixture(); f.add('old')
  f.byTopic.topic = { ...filter('$.items[?(@.x===1)].name'), valueMode: 'jsonpath' }
  f.setStart(async () => { throw new Error('invalid JSONPath') })
  f.lifecycle.sync(); await f.tick(); await f.tick()
  assert.equal(f.starts.length, 1)
  assert.equal(f.starts[0].filter.valueMode, 'jsonpath')
  assert.equal(f.sessions.old.status, 'stopped')
  assert.match(f.sessions.old.error, /invalid JSONPath/)
})

// Use the real store mutation paths: old event batches must not re-enter the
// retained buffer after a restart clears it, including cleanup-time RAF flushes.
test('store discards old batches while restarting and preserves applied state across replacement', async () => {
  let state
  const create = (init) => {
    const set = (update) => { const patch = typeof update === 'function' ? update(state) : update; state = { ...state, ...patch } }
    state = init(set, () => state)
    return { getState: () => state }
  }
  const { useSessionStore } = await load('../src/entities/session/model/store.ts', {
    zustand: { create },
    '@entities/message': { ...filters, DEFAULT_SORT: [], getComparator: () => (a, b) => a.entryId - b.entryId },
    '@shared/lib/useStreamBufferLimit': { readStreamBufferLimit: () => 1000 },
  })
  useSessionStore.getState().addSession({ id: 'old', topic: 'topic', mode: 'observer', backendFilterSignature: 'applied' })
  useSessionStore.getState().setSessionRestartState('old', true)
  assert.equal(useSessionStore.getState().sessions.old.backendFilterSignature, '')
  useSessionStore.getState().clearMessages('old')
  useSessionStore.getState().mergeMessages('old', [{ entryId: 1 }])
  assert.equal(useSessionStore.getState().sessions.old.messages.length, 0)
  useSessionStore.getState().setSessionRestartState('old', false)
  useSessionStore.getState().mergeMessages('old', [{ entryId: 99 }])
  assert.equal(useSessionStore.getState().sessions.old.messages.length, 0)
  useSessionStore.getState().replaceSessionId('old', 'new', 'filtered')
  const next = useSessionStore.getState().sessions.new
  assert.equal(next.backendFilterSignature, 'filtered')
  assert.equal(next.restarting, false)
  useSessionStore.getState().mergeMessages('old', [{ entryId: 1 }])
  useSessionStore.getState().mergeMessages('new', [{ entryId: 2 }])
  assert.equal(useSessionStore.getState().sessions.new.messages.length, 1)
})

test('manual filtered restart clears records buffered before a stopped-state filter change', async () => {
  const f = await fixture(); f.add('stopped', 'topic', { status: 'stopped', messages: ['nonmatching old record'] })
  f.byTopic.topic = filter('new-matching-only')
  await f.lifecycle.start('stopped')
  assert.equal(f.sessions['replacement-1'].messages.length, 0)
  assert.equal(f.starts[0].filter.value, 'new-matching-only')
})

test('Settings navigation keeps the stream bridge at the same mounted root position', async () => {
  const source = await readFile(new URL('../src/pages/main/ui/MainPage.tsx', import.meta.url), 'utf8')
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX } })
  const bridge = () => null, settings = () => null, profileBar = () => null
  const slots = []; let hookIndex = 0
  const hooks = {
    useState: (initial) => {
      const index = hookIndex++
      if (!(index in slots)) slots[index] = initial
      return [slots[index], (update) => { slots[index] = typeof update === 'function' ? update(slots[index]) : update }]
    },
    useMemo: (fn) => fn(), useCallback: (fn) => fn, useEffect: () => {},
  }
  const imports = {
    react: hooks,
    'react/jsx-runtime': { Fragment: Symbol.for('fragment'), jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) },
    '@widgets/profile-bar': { ProfileBar: profileBar }, '@widgets/sidebar': {},
    '@widgets/stream-pane': { StreamEventBridge: bridge }, '@widgets/subscription-panel': {}, '@widgets/broker-dashboard': {},
    '@pages/settings': { SettingsPage: settings }, '@/shared/ui/button': {},
    '@entities/profile': { useProfileStore: (select) => select({ profiles: [{ id: 'profile' }], isLoading: false }) },
    '@entities/session': { useSessionStore: (select) => select({ sessions: {}, activeSessionId: null }) },
    '@entities/search': { useSearchStore: (select) => select({ sessions: {}, activeSearchId: null }) },
    '@features/topic-search': {}, '@/shared/lib/i18n': { useI18n: () => ({ t: (text) => text }) },
  }
  const module = { exports: {} }
  vm.runInNewContext(compiled.outputText, { module, exports: module.exports, require: (name) => { assert.ok(name in imports, name); return imports[name] } })
  const render = () => { hookIndex = 0; return module.exports.MainPage() }
  const main = render()
  assert.equal(main.props.children[0].type, bridge)
  const mainContent = main.props.children[1]
  assert.equal(mainContent.props.children[0].type, profileBar)
  mainContent.props.children[0].props.onSettingsClick()
  const inSettings = render()
  assert.equal(inSettings.type, main.type)
  assert.equal(inSettings.props.children[0].type, bridge)
  assert.equal(inSettings.props.children[1].type, settings)
  inSettings.props.children[1].props.onBack()
  assert.equal(render().props.children[0].type, bridge)
})

test('real Zustand subscriptions recover A-B-A after stopping without recursive replacements', async () => {
  const buffer = await load('../src/shared/lib/useStreamBufferLimit.ts', { react: {} }, {
    localStorage: { getItem: () => '500' },
  })
  const { useSessionStore: store } = await load('../src/entities/session/model/store.ts', {
    zustand: { create },
    '@entities/message': { ...filters, DEFAULT_SORT: [], getComparator: () => (a, b) => a.entryId - b.entryId },
    '@shared/lib/useStreamBufferLimit': buffer,
  })
  let clock = 0, timerId = 0
  const timers = new Map()
  const { createObserverLifecycle } = await load('../src/widgets/stream-pane/lib/observerLifecycle.ts', {
    '../../../entities/message/model/filter': filters,
  }, {
    setTimeout: (callback, delay) => { const id = ++timerId; timers.set(id, { callback, time: clock + delay }); return id },
    clearTimeout: (id) => timers.delete(id),
  })
  const pendingStop = deferred(), starts = [], stops = []
  const lifecycle = createObserverLifecycle({
    sessions: () => store.getState().sessions,
    filter: (topic) => store.getState().getFilter(topic),
    start: async (_session, applied) => { starts.push(applied); return 'replacement' },
    stop: async (id) => { stops.push(id); if (stops.length === 1) await pendingStop.promise },
    clear: (id) => store.getState().clearMessages(id),
    stopped: (id) => store.getState().markSessionStopped(id),
    state: (...args) => store.getState().setSessionRestartState(...args),
    replace: (...args) => store.getState().replaceSessionId(...args),
  })
  const unsubscribe = store.subscribe(lifecycle.sync)
  const tick = async () => {
    clock += 450
    for (const [id, timer] of [...timers]) {
      if (timer.time <= clock) { timers.delete(id); timer.callback() }
    }
    await flush()
  }
  try {
    assert.equal(store.getState().messageLimit, 500)
    store.getState().addSession({ id: 'old', topic: 'topic', mode: 'observer', startMode: 'earliest', backendFilterSignature: observerFilterSignature(filter()) })
    store.getState().setFilter('topic', filter('temporary'))
    await tick()
    store.getState().setFilter('topic', filter())
    pendingStop.resolve()
    await flush()
    store.getState().mergeMessages('old', [{ entryId: 1 }])
    assert.equal(store.getState().sessions.old.messages.length, 0)
    await tick()
    assert.equal(starts.length, 1)
    assert.equal(starts[0].value, '')
    assert.equal(store.getState().sessions.old, undefined)
    assert.equal(store.getState().sessions.replacement.status, 'running')
    assert.equal(store.getState().sessions.replacement.backendFilterSignature, observerFilterSignature(filter()))
    await tick()
    assert.equal(starts.length, 1)
  } finally {
    unsubscribe()
    lifecycle.dispose()
  }
})
