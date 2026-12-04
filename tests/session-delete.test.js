import assert from 'node:assert/strict'
import test from 'node:test'
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtemp, readFile, realpath, rm, writeFile, symlink, readdir } from 'node:fs/promises'
import { descendants, erase } from '../plugins/session-delete/history.js'

// Ordinary Node cannot open Desktop's app.asar. Use the rc.5 development
// dependencies there; under Electron, exercise the installed package itself.
if (process.env.DSH_INSTALL_DIR && !existsSync(join(process.env.DSH_INSTALL_DIR, 'package.json'))) {
  process.env.DSH_INSTALL_DIR = dirname(createRequire(import.meta.url).resolve('@deepseek-ai/dsh/package.json'))
}
async function backend(root, compression) {
  const req = createRequire(join(process.env.DSH_INSTALL_DIR, 'package.json'))
  const { Context } = req('@deepseek-ai/cordis'), ctx = new Context()
  const provider = await ctx.plugin(req('@deepseek-ai/dsh-session-persistence-jsonl'), { root, compression })
  let consumer
  await ctx.plugin({ inject: ['sessionPersistence'], apply(c) { consumer = c } })
  return { store: consumer.sessionPersistence, fiber: consumer.fiber, close: () => provider.dispose() }
}

const header = (id, parentSession, origin) => ({ id, createdAt: 1, version: 4, isSeeded: false, ...(parentSession && { parentSession }), ...(origin && { origin }) })
const headers = [header('parent'), header('child', 'parent', 'subagent'), header('grandchild', 'child', 'subagent'), header('fork', 'parent'), header('other')]
test('ownership includes nested subagents but not forks or unrelated sessions', () => {
  assert.deepEqual(descendants('parent', headers.map(header => ({ header }))), ['parent', 'child', 'grandchild'])
})

for (const compression of ['none', 'zstd']) test(`installed JSONL (${compression}): exclusive deletion, old generations, restart and fork retention`, { skip: !process.env.DSH_INSTALL_DIR }, async () => {
  const root = await mkdtemp(join(await realpath(tmpdir()), 'paidax-session-delete-test-'))
  const mounts = []
  const openStore = async () => { const b = await backend(root, compression); mounts.push(b); return b.store }
  try {
    const store = await openStore(), foreign = await openStore()
    for (const h of headers) { const w = await store.create(h); await w.flush(); await w.close() }
    const path = (await store.stat('parent')).location.path
    const dir = dirname(path), old = join(dir, compression === 'none' ? 'session.jsonl' : 'session.jsonl.zstd')
    await writeFile(old, 'superseded generation')
    const before = await readFile((await store.stat('fork')).location.path)
    const members = ['grandchild', 'child', 'parent'].map(id => ({ id, at: 1 }))
    let cleaned = false
    const cleanup = async () => { cleaned = true }
    const writer = await foreign.open('parent', 'write')
    await assert.rejects(erase(store, members, cleanup), { name: 'SessionAlreadyOwnedError' })
    assert.equal(cleaned, false); assert.equal((await store.list()).length, 5)
    await writer.close()
    await assert.rejects(erase(store, [{ id: 'parent', at: 2 }], cleanup), /identity/)
    const sentinel = join(root, 'project-note'); await writeFile(sentinel, 'keep')
    const link = join(dir, compression === 'none' ? 'session.v2.jsonl' : 'session.v2.jsonl.zstd')
    if (process.platform !== 'win32') {
      await symlink(sentinel, link)
      await assert.rejects(erase(store, members, cleanup), /path/)
      assert.equal(cleaned, false)
      assert.equal(dirname(link), dir); await rm(link)
    }
    await erase(store, members, cleanup); assert.equal(cleaned, true)
    assert.equal(await readFile(sentinel, 'utf8'), 'keep')
    assert.ok((await readdir(dir)).every(name => name === 'session.lock'))
    const reopened = await openStore()
    assert.deepEqual((await reopened.list()).map(s => s.header.id).sort(), ['fork', 'other'])
    assert.deepEqual(await readFile((await reopened.stat('fork')).location.path), before)
    await assert.rejects(reopened.open('parent', 'read'))
  } finally {
    await Promise.all(mounts.map(b => b.close()))
    assert.equal(await realpath(root), resolve(root)); assert.equal(dirname(root), await realpath(tmpdir()))
    await rm(root, { recursive: true })
  }
})

test('host request stops once, survives plugin reload and drains only after release', { skip: !process.env.DSH_INSTALL_DIR }, async () => {
  const { apply } = await import('../plugins/session-delete/index.js')
  const root = await mkdtemp(join(await realpath(tmpdir()), 'paidax-delete-queue-'))
  const rows = new Map(), stopped = [], live = new Map(), table = { get: k => rows.get(k), put: (k, v) => rows.set(k, v), entries: () => rows.entries(), delete: k => rows.delete(k) }
  let b = await backend(root, 'none'), store = b.store, route, dispose, gate
  const ctx = { get fiber() { return b.fiber }, get sessionPersistence() { return store }, storageDomain: { open: async () => ({ table: () => table, close() {} }) },
    sessions: { get: k => live.get(k), list: () => [...live.values()] }, agents: { get() {} }, get() {},
    workspaceRegistry: { list: () => [], unpinSession() {}, unarchiveSession() {} },
    parallel: async (event, {sessionId}) => { assert.equal(event, 'workspace/session-stop'); stopped.push(sessionId) }, waterfall: async () => [],
    effect(fn) { dispose = fn() }, on(event, fn) { if (event === 'agent/pre-step') gate = fn }, logger: {warn() {}}, connection: {fetch: { register(spec) { route = spec.fetch } }} }
  const post = () => route(new Request('http://localhost/api/paidax-session-delete', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessionId: 'parent' }) }))
  try {
    const writer = await store.create(headers[0]); await writer.flush(); live.set('parent', {header: headers[0]})
    for (const h of headers.slice(1)) { const w = await store.create(h); await w.flush(); await w.close() }
    await apply(ctx); const accepted = await post(); assert.equal(accepted.status, 200)
    assert.deepEqual((await accepted.json()).pending, ['parent']); assert.deepEqual(stopped, ['parent', 'child', 'grandchild'])
    assert.deepEqual(await gate({agent:{session:live.get('parent')}}, () => 'allow'), {kind:'reject'})
    await dispose(); await writer.close(); live.clear()
    await b.close(); b = await backend(root, 'none'); store = b.store; await apply(ctx)
    assert.equal(rows.size, 0); assert.deepEqual((await store.list()).map(s => s.header.id).sort(), ['fork','other']); await dispose()
    await b.close(); b = { fiber: {} }
    store = { list() { assert.fail('queried unsupported store') } }; await apply(ctx)
    const status = await route(new Request('http://localhost/api/paidax-session-delete')); assert.equal((await status.json()).enabled, false)
    assert.equal((await post()).status, 409)
  } finally { await b.close?.(); assert.equal(await realpath(root), root); assert.equal(dirname(root), await realpath(tmpdir())); await rm(root, {recursive:true}) }
})
