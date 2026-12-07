import { resolve } from 'node:path'
import { createRequire } from 'node:module'
import { setTimeout as delay } from 'node:timers/promises'
import { defineDomain, domainTable } from '@deepseek-ai/dsh-storage-domain'
import { z } from 'zod'
import { descendants, erase } from './history.js'

export const name = 'paidax-session-delete'
export const inject = ['connection', 'sessionPersistence', 'storageDomain', 'workspaceRegistry', 'sessions']
// Read the original schema to retire 0.1.1 intents without executing them.
const domain = defineDomain({ name: 'paidax_session_delete', version: 1, tables: {
  requests: domainTable(z.object({ root: z.string(), members: z.array(z.object({ id: z.string(), at: z.number() })) })),
} })

const reply = (status, code = 200, fields = {}) => Response.json({ status, ...fields }, {
  status: code, headers: { 'cache-control': 'no-store' },
})

export async function apply(ctx) {
  const store = ctx.sessionPersistence
  const fromHost = createRequire(process.env.DSH_INSTALL_DIR ? resolve(process.env.DSH_INSTALL_DIR, 'package.json') : import.meta.url)
  // Resolve from the running Host so the constructor matches its store instance.
  const { JsonlSessionPersistence, apply: applyJsonl } = fromHost('@deepseek-ai/dsh-session-persistence-jsonl')
  const provider = ctx.fiber.committed?.sessionPersistence
  // rc.5 does not export the class. Verify the retained implementation's
  // identity and owning plugin, not a constructor name or a storage path.
  const enabled = typeof JsonlSessionPersistence === 'function'
    ? store instanceof JsonlSessionPersistence
    : typeof store.identity === 'symbol' && provider?.value?.identity === store.identity &&
      typeof applyJsonl === 'function' && provider.ctx.fiber.parent?.fiber.runtime?.callback === applyJsonl
  const inFlight = new Set(), lifetime = new AbortController(), jobs = new Set()
  if (enabled) {
    const db = await ctx.storageDomain.open(domain)
    try {
      const table = db.table('requests')
      for (const [key] of [...table.entries()]) await table.delete(key)
    } finally { await db.close() }
  }
  ctx.effect(() => async () => { lifetime.abort(); await Promise.allSettled([...jobs]) })

  async function membership(id) {
    const rows = await store.list(), headers = new Map(rows.map(({ header }) => [header.id, header]))
    for (const session of ctx.sessions.list()) headers.set(session.header.id, session.header)
    if (!headers.has(id)) return []
    return descendants(id, [...headers.values()].map(header => ({ header })))
      .map(key => ({ id: key, at: headers.get(key).createdAt }))
  }
  async function active(members) {
    for (const { id: sessionId } of members) {
      const activity = await ctx.waterfall('workspace/session-activity', { sessionId }, async () => [])
      if (activity.length) return true
    }
    return false
  }
  async function forget(members) {
    const registry = ctx.workspaceRegistry
    for (const { id } of members) {
      for (const ws of registry.list()) if (ws.sessionIds.includes(id)) await ws.detachSession(id)
      await registry.unpinSession(id)
      await registry.unarchiveSession(id)
    }
  }
  async function remove(id, confirmedAt, signal) {
    const members = await membership(id)
    if (!members.length) return reply('missing', 404)
    const at = members[0].at
    if (confirmedAt !== undefined && confirmedAt !== at) return reply('changed', 409)
    if (members.some(m => inFlight.has(m.id))) return reply('inProgress', 409)
    const targets = members.map(m => m.id)
    for (const key of targets) inFlight.add(key)
    try {
      signal.throwIfAborted()
      const running = await active(members)
      signal.throwIfAborted()
      if (running && confirmedAt === undefined) return reply('confirm', 409, { at })
      if (running) {
        for (const sessionId of targets) {
          signal.throwIfAborted()
          await ctx.parallel('workspace/session-stop', { sessionId })
        }
      }
      // No detached worker, persistent intent, pre-step gate or global queue.
      // Bound contention retries (including a foreign writer) within this request.
      for (const wait of [0, 200, 500, 900]) {
        if (wait) await delay(wait, undefined, { signal })
        signal.throwIfAborted()
        if (targets.some(key => ctx.sessions.get(key))) continue
        try {
          await erase(store, members.toReversed(), async () => {
            // Check once under all writer leases, before the first unlink. A
            // stopping parent may have created a child during admission.
            const fresh = await membership(id), expected = new Map(members.map(m => [m.id, m.at]))
            if (fresh.length !== members.length || fresh.some(m => expected.get(m.id) !== m.at)) throw Error('identity')
            if (await active(members)) throw Error('activity')
            signal.throwIfAborted()
          })
        } catch (e) {
          if (e.message === 'activity' && confirmedAt === undefined) return reply('confirm', 409, { at })
          if (e.message !== 'activity' && e.name !== 'SessionAlreadyOwnedError') throw e
          continue
        }
        try { await forget(members) } catch (e) {
          ctx.logger.warn('Deleted session history; workspace cleanup failed: %s', e.message)
          return reply('deletedWithWarning', 200, { targets })
        }
        return reply('deleted', 200, { targets })
      }
      return reply(targets.some(key => ctx.sessions.get(key)) ? 'resident' : 'occupied', 409)
    } finally { for (const key of targets) inFlight.delete(key) }
  }

  ctx.connection.fetch.register({ path: '/api/paidax-session-delete', methods: ['GET', 'POST'], requestBody: 'buffered', async fetch(req) {
    if (req.method === 'GET') return reply('ready', 200, { enabled })
    if (!enabled) return reply('unsupported', 409)
    if (req.headers.get('content-type')?.split(';')[0] !== 'application/json') return reply('invalid', 415)
    let payload
    try { payload = await req.json() } catch { return reply('invalid', 400) }
    const { sessionId: id, confirmedAt } = payload ?? {}
    if (typeof id !== 'string' || !id || (confirmedAt !== undefined && !Number.isFinite(confirmedAt))) return reply('invalid', 400)
    const signal = AbortSignal.any([req.signal, lifetime.signal, AbortSignal.timeout(12000)])
    const job = remove(id, confirmedAt, signal); jobs.add(job)
    try { return await job } catch (e) {
      if (signal.aborted && (e === signal.reason || e.name === 'AbortError')) return reply('expired', 409)
      ctx.logger.warn('Session deletion failed: %s', e.message)
      return reply(['identity', 'path'].includes(e.message) ? 'changed' : 'failed', 409)
    } finally { jobs.delete(job) }
  } })
}
