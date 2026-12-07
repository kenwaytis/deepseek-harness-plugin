import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const code = readFileSync(new URL('../plugins/discover-batch-update/client.js', import.meta.url), 'utf8')
let plugin
// The browser realm supplies these; the vm context mirrors it.
const react = {
  version: '19.3.1', Fragment: 'fragment',
  createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }),
  useSyncExternalStore: (_subscribe, read) => read(),
  useState: initial => [initial, () => {}],
}
vm.runInNewContext(code, { AbortController, AbortSignal, setTimeout, clearTimeout, Promise,
  window: { __ModuleLoader__: { load({ factory }) { plugin = factory(() => react) } } } })
const { scan, controller, decorate } = plugin
const plain = value => JSON.parse(JSON.stringify(value))
const ok = value => ({ ok: true, value })
const failure = message => ({ ok: false, error: { message } })
const sources = (...urls) => async () => ok(urls.map(url => ({ url })))
const row = (name, update = 'git', version = '1.0.0') => ({ name, version, installed: true, update, source: `original:${name}` })
const version = (name, version, fields = {}) => ({ version, update: true, compatibility: { compatible: true },
  install: { spec: `git:${name}:${version}` }, source: { url: 'https://git.example/repo', path: name }, ...fields })
const entry = (name, versions, defaultVersion = versions[0].version) => ({ name, versions, defaultVersion, installation: { installedVersion: '1.0.0' } })
const page = (fetchedAt, entries, nextOffset = null) => ok({ fetchedAt, entries, nextOffset })
const npm = (v, fields = {}) => ({ version: v, bundle: true, ...fields })
const self = '@paidax/dsh-discover-batch-update'

test('scans all unfiltered pages and indexes, deduplicates compatible Git targets, and uses native npm eligibility', async () => {
  const checked = [], registries = []
  const market = {
    listIndexes: sources('first', 'second', 'offline'),
    async search(url, q) {
      checked.push([url, plain(q)])
      if (url === 'offline') return failure('offline source')
      if (url === 'second') return page(2, [entry('git', [version('git', '1.10.0')]), entry('stable', [version('stable', '3.0.0-beta.7')])])
      if (q.offset === 0) return page(1, [entry('git', [version('git', '1.9.0')])], 100)
      return page(1, [
        entry('not-installed', [version('not-installed', '5.0.0')]),
        entry('local', [version('local', '5.0.0')]),
        entry('built-in', [version('built-in', '5.0.0')]),
        entry('wrong-origin', [version('wrong-origin', '5.0.0', { update: false })]),
        entry('stable', [version('stable', '1.1.0', { compatibility: { compatible: false, exempted: true } })]),
        entry('fallback', [version('fallback', '3.0.0', { update: false }), version('fallback', '2.0.0')]),
        entry('blocked', [version('blocked', '2.0.0', { compatibility: { compatible: false } })]),
        entry(self, [version(self, '1.1.0')]),
      ])
    },
  }
  const manager = {
    async listBundles() { return ok(['git', 'wrong-origin', 'stable', 'fallback', 'blocked', self].map(name => row(name)).concat([
      row('local', undefined) && { ...row('local'), update: undefined }, { ...row('built-in'), installed: false }, row('npm', 'registry'), row('npm-offline', 'registry'),
    ])) },
    async listVersions(name) {
      registries.push(name)
      if (name === 'npm-offline') return ok({ status: 'refused', reason: 'offline registry' })
      return ok({ status: 'listed', installed: '1.0.0', registry: 'https://npm.example/', versions: [
        npm('5.0.0', { deprecated: 'old' }), npm('4.0.0-beta.2', { prerelease: true }), npm('3.0.0', { incompatible: {} }),
        npm('2.0.0', { bundle: false }), npm('1.1.0'),
      ] })
    },
  }
  const result = await scan(market, manager, new AbortController().signal)
  assert.deepEqual(plain(result.targets.map(x => [x.name, x.to, x.options])), [
    ['git', '1.10.0', { spec: 'git:git:1.10.0' }], ['stable', '1.1.0', { spec: 'git:stable:1.1.0' }],
    ['fallback', '2.0.0', { spec: 'git:fallback:2.0.0' }], ['npm', '1.1.0', { registry: 'https://npm.example/' }],
    [self, '1.1.0', { spec: `git:${self}:1.1.0` }],
  ])
  assert.deepEqual(plain(result.issues), [{ name: 'offline', reason: 'offline source' }, { name: 'npm-offline', reason: 'offline registry' }])
  assert.deepEqual(checked.filter(([url]) => url === 'first'), [
    ['first', { sort: { kind: 'index' }, limit: 100, offset: 0, refresh: true }],
    ['first', { sort: { kind: 'index' }, limit: 100, offset: 100, fetchedAt: 1 }],
  ])
  assert.deepEqual(registries, ['npm', 'npm-offline'])
})

test('restarts a replaced index page once and never returns stale candidates', async () => {
  const calls = []
  const manager = { async listBundles() { return ok([row('a'), row('b')]) } }
  const market = { listIndexes: sources('main'), async search(_url, q) {
    calls.push(plain(q))
    if (q.refresh) return page(1, [entry('a', [version('a', '2.0.0')])], 100)
    if (q.offset) return page(2, [])
    return page(2, [entry('b', [version('b', '2.0.0')])])
  } }
  const result = await scan(market, manager, new AbortController().signal)
  assert.deepEqual(plain(result.targets.map(x => x.name)), ['b'])
  assert.equal(calls.length, 3)
  assert.equal(calls[2].refresh, false)
})

const turn = () => new Promise(resolve => setImmediate(resolve))
function fixture(names) {
  const signal = new AbortController()
  let installed = names.map(name => row(name))
  const market = { listIndexes: sources('first'), async search() { return page(1, names.map(n => entry(n, [version(n, '2.0.0')]))) } }
  const calls = [], pending = []
  const manager = { async listBundles() { return ok(installed) }, updateBundle(...args) {
    calls.push(plain(args)); return new Promise(resolve => pending.push(resolve))
  } }
  const batch = controller(market, manager, signal.signal)
  return { signal, manager, batch, calls, pending, setInstalled(next) { installed = next } }
}

test('one confirmation submits sequentially, continues after known failure, stops on unknown result', async () => {
  const { batch, calls, pending } = fixture(['a', 'b', 'c', 'd'])
  await batch.check()
  assert.equal(batch.read().phase, 'ready')
  assert.deepEqual(calls, [])
  const running = batch.run()
  await Promise.all([batch.run(), batch.check()])
  assert.deepEqual(calls, [['a', '2.0.0', { spec: 'git:a:2.0.0' }]])
  pending.shift()(ok({ step: 'install', result: { application: 'failed', pendingBuilds: ['script'] }, restore: { application: 'applied' } }))
  await turn()
  assert.equal(batch.read().index, 1)
  pending.shift()(ok({ step: 'install', result: { application: 'restart-required' } }))
  await turn()
  pending.shift()(failure('connection lost'))
  await running
  assert.deepEqual(calls.map(([name]) => name), ['a', 'b', 'c'])
  assert.deepEqual(plain(batch.read().results), [{ status: 'restored', reason: '', build: true }, { status: 'restart' }, { status: 'unknown', reason: 'connection lost' }])
  batch.close()
  assert.equal(batch.read().phase, 'idle')
})

test('skips a changed origin and never starts later updates after disposal', async () => {
  const { batch, signal, calls, pending, setInstalled } = fixture(['a', 'b', 'c'])
  await batch.check()
  setInstalled([{ ...row('a'), source: 'other' }, row('b'), row('c')])
  const running = batch.run()
  await turn()
  assert.deepEqual(calls.map(([name]) => name), ['b'])
  assert.equal(batch.read().results[0].status, 'stale')
  signal.abort()
  pending.shift()(ok({ step: 'install', result: { application: 'applied' } }))
  await running
  assert.deepEqual(calls.map(([name]) => name), ['b'])
})

test('empty check and cancelled confirmation never write', async () => {
  const empty = fixture([])
  await empty.batch.check()
  assert.equal(empty.batch.read().targets.length, 0)
  await empty.batch.run()
  const cancelled = fixture(['a'])
  await cancelled.batch.check()
  cancelled.batch.close()
  await cancelled.batch.run()
  assert.deepEqual([...empty.calls, ...cancelled.calls], [])
})

test('decorates only the official live definition and restores it on replacement or unload', () => {
  let listener, publications = 0
  const original = function Discover() {}, replace = function UpdatedDiscover() {}, other = function Other() {}
  const candidate = { options: { id: 'discover' }, locale: 'pluginMarket', component: original }
  const unrelated = { ...candidate, module: '@someone/other', component: other }
  const refresh = { ...candidate, module: '@deepseek-ai/dsh-client-ui-plugin-market', component: replace }
  let entries = [unrelated]
  const slots = { entries: () => entries, subscribe(_slot, fn) { listener = fn; return () => { listener = undefined } },
    provideRoot() { publications++; return () => { publications++ } },
  }
  const stop = decorate(slots, before => function Decorated() { return before })
  assert.equal(publications, 0)
  entries = [unrelated, candidate]; listener()
  assert.equal(unrelated.component, other)
  assert.equal(candidate.component(), original)
  assert.deepEqual(candidate.options, { id: 'discover' })
  entries = [refresh]; listener()
  assert.equal(candidate.component, original)
  assert.equal(refresh.component(), replace)
  stop()
  assert.equal(listener, undefined)
  assert.equal(refresh.component, replace)
  assert.equal(publications, 4)
})

test('client plugin declares every service it reaches, including remote', () => {
  // The client runtime refuses plugins that read ctx.remote without declaring it.
  assert.deepEqual([...plugin.inject], ['slots', 'locale', 'remote', 'remote.pluginMarket', 'remote.pluginManager', 'remoteAccess'])
})

test('client plugin activation wires the panel through the real export form', () => {
  const original = function Discover() {}, listeners = new Set(), disposes = []
  const candidate = { options: { id: 'discover' }, locale: 'pluginMarket', component: original }
  const market = { listIndexes: sources('main'), async search() { return page(1, []) } }
  const manager = { async listBundles() { return ok([]) }, async listVersions() { throw Error('unused') }, async updateBundle() { throw Error('unused') } }
  // Cordis runs effect generators step by step: each yielded disposer is owned,
  // and teardown runs them in reverse order.
  const effect = fn => {
    const produced = fn()
    const owned = []
    if (typeof produced === 'function') owned.push(produced)
    else if (produced !== undefined && typeof produced.next === 'function') {
      let step = produced.next()
      while (!step.done) {
        if (typeof step.value === 'function') owned.push(step.value)
        step = produced.next()
      }
    }
    let stopped = false
    const stop = () => { if (stopped) return; stopped = true; for (const dispose of owned.reverse()) dispose() }
    disposes.push(stop)
    return stop
  }
  const slots = {
    entries: () => [candidate],
    subscribe: (_slot, fn) => { listeners.add(fn); return () => { listeners.delete(fn) } },
    inject: (_slot, cb) => effect(cb),
    provideRoot: () => { let done = false; return () => { done = true } },
  }
  const ctx = {
    effect, slots,
    locale: { register() {}, bind: () => key => key },
    remote: { pluginMarket: market, pluginManager: manager },
    remoteAccess: { whenAccess: (_action, cb) => effect(cb) },
  }
  plugin.apply(ctx)
  const Enhanced = candidate.component
  assert.notEqual(Enhanced, original)
  const ownerProps = { install: () => {}, update: () => {}, openPackage: () => {} }
  const rendered = Enhanced({ ...ownerProps, page: undefined })
  const [barElement, body] = rendered.children
  assert.equal(typeof barElement.type, 'function')
  assert.equal(barElement.props.batch.read().phase, 'idle')
  // The bar's own render starts collapsed, with the entry button available.
  const section = barElement.type(barElement.props)
  assert.equal(section.type, 'section')
  assert.equal(section.props['aria-label'], 'updateAll')
  const buttons = section.children.filter(child => child !== null && child.type === 'div')[0].children
  assert.equal(buttons[1].props.disabled, false)
  assert.equal(body.props.inert, undefined)
  // The official body keeps its own props, and a tab page renders it without the bar.
  assert.equal(body.children[0].type, original)
  assert.equal(body.children[0].props.install, ownerProps.install)
  // React drops falsy children; the stub keeps them, so the count filters them.
  const pageView = Enhanced({ ...ownerProps, page: 'entry-detail' }).children.filter(Boolean)
  assert.equal(pageView.length, 1)
  assert.equal(pageView[0].children[0].props.page, 'entry-detail')
  for (const dispose of disposes.reverse()) dispose()
  assert.equal(candidate.component, original)
})

