import assert from 'node:assert/strict'
import test from 'node:test'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtemp, readFile, realpath, rm, writeFile, symlink, readdir } from 'node:fs/promises'
import { descendants, erase } from '../plugins/session-delete/history.js'

// Use the packaged Host or the linked development CLI as the dependency anchor.
if (!process.env.DSH_INSTALL_DIR || !existsSync(join(process.env.DSH_INSTALL_DIR, 'package.json'))) {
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

async function harness(t, opts = {}) {
  const { apply } = await import('../plugins/session-delete/index.js')
  const root = await mkdtemp(join(await realpath(tmpdir()), 'paidax-delete-case-'))
  const b = await backend(root, 'none'), store = b.store
  let dispose, route, running = opts.running
  const rows = new Map([['parent', {root, members: [{id:'parent',at:1}]}]])
  const stopped = [], live = new Map(), forgotten = []
  const table = { entries: () => rows.entries(), delete: key => rows.delete(key) }
  const ctx = { fiber: b.fiber, sessionPersistence: store, storageDomain:{open: async () => ({table: () => table, close() {}})},
    sessions: {get: id => live.get(id), list: () => [...live.values()]},
    workspaceRegistry: { list: () => [], unpinSession: id => forgotten.push(id), unarchiveSession() {} },
    parallel: async (event, {sessionId}) => { assert.equal(event,'workspace/session-stop'); stopped.push(sessionId); running = false },
    waterfall: async (event, {sessionId}) => { assert.equal(event,'workspace/session-activity'); return running && sessionId === 'child' ? [{kind:'turn'}] : [] },
    effect(fn) { dispose=fn() }, logger:{warn(){}}, connection:{fetch:{register(spec){route=spec.fetch}}} }
  t.after(async () => { await dispose?.(); await b.close(); assert.equal(await realpath(root),root); assert.equal(dirname(root),await realpath(tmpdir())); await rm(root,{recursive:true}) })
  for (const h of headers) { const w=await store.create(h); await w.flush(); await w.close() }
  await apply(ctx)
  const post = async (id='parent', extra={}) => (await route(new Request('http://localhost/api/paidax-session-delete', {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({sessionId:id,...extra})}))).json()
  const ids = async () => (await store.list()).map(s=>s.header.id).sort()
  return {ctx,post,ids,rows,stopped,live,forgotten,store,root, reload: async () => {await dispose(); await apply(ctx)} }
}

test('upgrade drops old intents without stopping, hiding or erasing; idle delete succeeds immediately',async t=>{
  const h=await harness(t); assert.equal(h.rows.size,0); assert.equal((await h.ids()).length,5); assert.deepEqual(h.stopped,[])
  const r=await h.post(); assert.equal(r.status,'deleted'); assert.deepEqual(r.targets,['parent','child','grandchild']); assert.deepEqual(await h.ids(),['fork','other']); assert.deepEqual(h.stopped,[])
  assert.equal((await h.post()).status,'missing')
})
test('a non-JSONL provider is rejected without erasing history', async t => {
  const h = await harness(t)
  h.ctx.sessionPersistence = { list: () => h.store.list() }
  await h.reload()
  assert.equal((await h.post()).status, 'unsupported')
  assert.equal((await h.ids()).length, 5)
  assert.deepEqual(h.stopped, [])
})
test('confirmation checks descendant work, cancellation has no side effects, stale confirmations fail',async t=>{
  const h=await harness(t,{running:true}); assert.deepEqual(await h.post(),{status:'confirm',at:1})
  assert.equal((await h.post('parent',{confirmedAt:2})).status,'changed'); assert.equal(h.rows.size,0); assert.deepEqual(h.stopped,[]); assert.equal((await h.ids()).length,5)
  assert.equal((await h.post('parent',{confirmedAt:1})).status,'deleted'); assert.deepEqual(h.stopped,['parent','child','grandchild'])
})
test('resident sessions finish as not deleted; overlapping clicks do not queue; release never triggers a later delete',async t=>{
  const h=await harness(t), entered=Promise.withResolvers(), check=h.ctx.waterfall
  h.live.set('child',{header:headers[1]}); h.ctx.waterfall=async (...args)=>{entered.resolve();return check(...args)}
  const first=h.post(); await entered.promise; assert.equal((await h.post('child')).status,'inProgress'); assert.equal((await h.post('other')).status,'deleted')
  assert.equal((await first).status,'resident'); assert.deepEqual(h.forgotten,['other']); assert.equal(h.rows.size,0); h.live.clear(); await h.reload(); assert.equal((await h.ids()).length,4)
  assert.equal((await h.post()).status,'deleted')
})
test('a real cross-process writer yields a retryable conflict without removing history or workspace entries', {timeout:20000},async t=>{
  const h=await harness(t)
  const script=`const {createRequire}=require('node:module');const req=createRequire(require('node:path').join(process.env.DSH_INSTALL_DIR,'package.json'));(async()=>{const {Context}=req('@deepseek-ai/cordis'),ctx=new Context();const provider=await ctx.plugin(req('@deepseek-ai/dsh-session-persistence-jsonl'),{root:process.argv[1],compression:'none'});let c;await ctx.plugin({inject:['sessionPersistence'],apply(v){c=v}});const handle=await c.sessionPersistence.open('parent','write');process.send('locked');process.on('message',async()=>{await handle.close();await provider.dispose();process.disconnect()})})().catch(e=>{console.error(e);process.exit(1)})`
  const child=spawn(process.execPath,['-e',script,h.root],{stdio:['ignore','ignore','inherit','ipc']}); const exit=once(child,'exit')
  try {
    await Promise.race([once(child,'message'),exit.then(()=>{throw Error('writer exited before acquiring lock')})]); assert.equal((await h.post()).status,'occupied'); assert.deepEqual(h.forgotten,[]); assert.equal((await h.ids()).length,5)
    child.send('release'); assert.equal((await exit)[0],0); assert.equal((await h.post()).status,'deleted')
  } finally { if(child.exitCode===null && child.signalCode===null) child.kill(); await exit }
})
