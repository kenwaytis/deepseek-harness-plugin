import { resolve } from 'node:path'
import { createRequire } from 'node:module'
import { defineDomain, domainTable } from '@deepseek-ai/dsh-storage-domain'
import { z } from 'zod'
import { descendants, erase } from './history.js'

export const name = 'paidax-session-delete'
export const inject = ['connection', 'sessionPersistence', 'storageDomain', 'workspaceRegistry', 'agents', 'sessions']
const domain = defineDomain({ name: 'paidax_session_delete', version: 1, tables: {
  requests: domainTable(z.object({ root: z.string(), members: z.array(z.object({ id: z.string(), at: z.number() })) })),
} })

export async function apply(ctx) {
  const store = ctx.sessionPersistence
  // rc.5 keeps the JSONL class private. Check the parent of the fiber that
  // actually provides our injected store, not just whether JSONL is installed:
  // another provider can report JSONL locations before importing them.
  const fromHost = createRequire(process.env.DSH_INSTALL_DIR ? resolve(process.env.DSH_INSTALL_DIR, 'package.json') : import.meta.url)
  const jsonl = fromHost('@deepseek-ai/dsh-session-persistence-jsonl')
  const owner = ctx.fiber.committed?.sessionPersistence?.ctx.fiber
  const enabled = owner?.parent.fiber.runtime?.callback === jsonl.apply
  const db = enabled && await ctx.storageDomain.open(domain), table = db && db.table('requests')
  const root = enabled && resolve(store.config.root), failures = new Set()
  let chain = Promise.resolve(), closing = false, timer
  function serial(fn) {
    const next = chain.then(() => { if (closing) throw Error('closed'); return fn() })
    chain = next.catch(() => {})
    return next
  }
  function records() { return table ? [...table.entries()].filter(([, r]) => r.root === root) : [] }
  function targeted(header) {
    return records().some(([, r]) => r.members.some(m => m.id === header.id && m.at === header.createdAt))
  }
  function status() {
    return { enabled, pending: records().map(([id]) => id), failed: [...failures] }
  }
  async function membership(id) {
    const rows = await store.list(), headers = new Map(rows.map(({ header }) => [header.id, header]))
    // An Agent may still be publishing its first batch; the live Session already has its header.
    for (const session of ctx.sessions.list()) headers.set(session.id, session.header)
    return descendants(id, [...headers.values()].map(header => ({ header })))
      .filter(key => headers.has(key)).map(key => ({ id: key, at: headers.get(key).createdAt }))
  }
  async function processRequest(id, request, stop) {
    // Most queued UI sessions keep a resident idle Agent until host shutdown.
    // A retry while it is still resident needs no directory scan.
    if (!stop && ctx.sessions.get(id)?.header.createdAt === request.members[0].at) return
    const current = await store.stat(id)
    if (current && current.header.createdAt !== request.members[0].at) throw Error('identity')
    const known = new Map(request.members.map(m => [m.id, m.at]))
    if (stop || !ctx.sessions.get(id)) {
      for (const m of await membership(id)) {
        if (known.has(m.id) && known.get(m.id) !== m.at) throw Error('identity')
        known.set(m.id, m.at)
      }
    }
    const members = [...known].map(([key, at]) => ({ id: key, at }))
    if (members.length !== request.members.length) {
      await table.put(id, { root, members }); stop = true
    }
    for (const m of members) {
      const live = ctx.sessions.get(m.id)
      const header = live?.header ?? (stop ? (await store.stat(m.id))?.header : undefined)
      if (header && header.createdAt !== m.at) throw Error('identity')
    }
    if (stop) {
      for (const m of members) await ctx.parallel('workspace/session-stop', { sessionId: m.id })
      const agent = ctx.agents.get(id)
      if (agent) await ctx.get('subagents')?.drainDescendants([agent])
    }
    if (members.some(m => ctx.sessions.get(m.id))) return
    for (const m of members) {
      const activity = await ctx.waterfall('workspace/session-activity', { sessionId: m.id }, async () => [])
      if (activity.length) { await ctx.parallel('workspace/session-stop', { sessionId: m.id }); return }
    }
    try {
      await erase(store, members.toReversed(), async () => {
        for (const { id: key } of members) {
          const registry = ctx.workspaceRegistry
          for (const ws of registry.list()) if (ws.sessionIds.includes(key)) await ws.detachSession(key)
          await registry.unpinSession(key)
          await registry.unarchiveSession(key)
        }
      })
    } catch (e) {
      if (e.name === 'SessionAlreadyOwnedError') return
      throw e
    }
    await table.delete(id)
    failures.delete(id)
  }
  function later() {
    if (closing || timer || !records().some(([id]) => !failures.has(id))) return
    timer = setTimeout(() => { timer = undefined; void sweep(false) }, 5000)
    timer.unref?.()
  }
  function sweep(stop) {
    return serial(async () => {
      for (const [id, r] of records()) {
        if (failures.has(id)) continue
        try { await processRequest(id, r, stop) }
        catch (e) { failures.add(id); ctx.logger.warn('Session deletion failed: %s', e.message) }
      }
    }).finally(later).catch(() => {})
  }
  if (enabled) {
    ctx.on('agent/pre-step', ({ agent }, next) => targeted(agent.session.header) ? Promise.resolve({ kind: 'reject' }) : next())
    ctx.effect(() => async () => { closing = true; clearTimeout(timer); await chain; await db.close() })
    await sweep(true)
  }
  // Exact connection routes are owner-only. Client supplies no path or descendant IDs.
  ctx.connection.fetch.register({ path: '/api/paidax-session-delete', methods: ['GET', 'POST'], requestBody: 'buffered', async fetch(req) {
    const reply = (value, code = 200) => Response.json(value, { status: code, headers: { 'cache-control': 'no-store' } })
    if (req.method === 'GET') return reply(status())
    if (!enabled) return reply({}, 409)
    if (req.headers.get('content-type')?.split(';')[0] !== 'application/json') return reply({}, 415)
    try {
      const { sessionId: id } = await req.json()
      if (typeof id !== 'string' || !id) return reply({}, 400)
      return await serial(async () => {
        let request = table.get(id)
        if (request && request.root !== root) throw Error('identity')
        if (!request) {
          const members = await membership(id)
          if (members[0]?.id !== id) return reply({}, 404)
          request = { root, members }; await table.put(id, request)
        }
        failures.delete(id)
        try { await processRequest(id, request, true) }
        catch (e) { failures.add(id); throw e }
        return reply({ ...status(), targets: request.members.map(m => m.id) })
      })
    } catch (e) { ctx.logger.warn('Session deletion failed: %s', e.message); return reply({}, 409) }
    finally { later() }
  } })
}
