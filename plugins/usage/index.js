import { z } from 'zod'
import { defineDomain, domainTable } from '@deepseek-ai/dsh-storage-domain'
import { createUsageService } from './service.js'

export const name = 'paidax-usage'
export const inject = ['connection', 'storageDomain', 'sessionPersistence', 'sessions']
export const routePath = '/api/paidax-usage'

const overrideSchema = z.object({
  currency: z.enum(['CNY', 'USD']),
  input: z.number().finite().min(0).max(100_000),
  cacheRead: z.number().finite().min(0).max(100_000),
  cacheWrite: z.number().finite().min(0).max(100_000).optional(),
  output: z.number().finite().min(0).max(100_000),
  peakMultiplier: z.number().finite().min(1).max(20).optional(),
  label: z.string().max(120).optional(),
}).strict()

const configSchema = z.object({
  rateUsdCny: z.number().finite().positive().max(1000).optional(),
  fastMultiplier: z.number().finite().positive().max(20).optional(),
  models: z.record(z.string(), overrideSchema).optional(),
  budgets: z.object({
    deepseekMonthlyCny: z.number().finite().positive().max(1_000_000).nullable().optional(),
  }).strict().optional(),
  extraHolidays: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(120).optional(),
}).strict()

const sessionRecordSchema = z.object({
  time: z.number(),
  turn: z.number(),
  step: z.number(),
  provider: z.string().nullable(),
  model: z.string().nullable(),
  input: z.number(),
  cacheRead: z.number(),
  cacheWrite: z.number(),
  output: z.number(),
  isAttempt: z.boolean().optional(),
})

const sessionCacheSchema = z.object({
  revision: z.union([z.string(), z.number()]),
  header: z.object({
    id: z.string(),
    createdAt: z.number(),
    cwd: z.string().nullable(),
    origin: z.string().nullable(),
    parentSession: z.string().nullable(),
    agentPreset: z.string().nullable(),
  }),
  records: z.array(sessionRecordSchema),
})

const fastRecordSchema = z.object({
  time: z.number(),
  sessionId: z.string().nullable(),
  model: z.string(),
  purpose: z.string().nullable(),
  fast: z.boolean(),
  usage: z.object({
    inputTokens: z.number(),
    outputTokens: z.number(),
    cacheReadTokens: z.number(),
    cacheWriteTokens: z.number(),
  }),
})

const quotaSnapshotSchema = z.object({
  windowSeconds: z.number().int().positive(),
  resetsAt: z.number().nullable(),
  usedPercent: z.number().min(0).max(100),
  remaining: z.number().min(0).max(100),
  observedAt: z.number(),
})

const usageDomain = defineDomain({
  name: 'paidax_usage',
  version: 1,
  tables: {
    config: domainTable(configSchema),
    sessions: domainTable(sessionCacheSchema),
    fast: domainTable(z.array(fastRecordSchema)),
    quota: domainTable(z.array(quotaSnapshotSchema)),
  },
})

const actionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('session'), sessionId: z.string().min(1).max(256) }).strict(),
  z.object({
    action: z.literal('turnCost'),
    sessionId: z.string().min(1).max(256),
    turn: z.number().int().min(0).max(1_000_000),
  }).strict(),
  z.object({
    action: z.literal('dashboard'),
    range: z.enum(['1d', '7d', '30d', 'all', 'custom']).optional(),
    startAt: z.number().finite().optional(),
    endAt: z.number().finite().optional(),
    refreshQuota: z.boolean().optional(),
    refreshBalance: z.boolean().optional(),
    locale: z.string().max(32).optional(),
    timezoneOffsetSeconds: z.number().int().min(-43200).max(50400).optional(),
  }).strict(),
  z.object({
    action: z.literal('config'),
    rateUsdCny: z.number().finite().positive().max(1000).optional(),
    fastMultiplier: z.number().finite().positive().max(20).optional(),
    deepseekMonthlyCny: z.number().finite().positive().max(1_000_000).nullable().optional(),
    extraHolidays: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(120).optional(),
    setModel: z.object({ key: z.string().min(1).max(200), override: overrideSchema }).strict().optional(),
    removeModel: z.string().min(1).max(200).optional(),
  }).strict(),
  z.object({ action: z.literal('resetCalibration') }).strict(),
])

export async function apply(ctx) {
  const db = await ctx.storageDomain.open(usageDomain)
  const service = createUsageService({
    db,
    sessionPersistence: ctx.sessionPersistence,
    sessions: ctx.sessions,
    getWorkspaceRegistry: () => ctx.get('workspaceRegistry'),
    getDeepSeekAccount: () => ctx.get('deepseekAccount'),
    getQuotaService: () => ctx.get('paidaxSubscriptionQuota'),
  })

  let closing = false
  const jobs = new Set()

  ctx.effect(() => async () => {
    closing = true
    service.close()
    await Promise.allSettled([...jobs])
    await db.close()
  })

  ctx.on('paidax-chatgpt/usage', event => {
    if (closing) return
    const job = service.recordChatGptUsage(event).catch(() => {})
    jobs.add(job)
    void job.finally(() => jobs.delete(job))
  })

  ctx.on('agent/status', ({ agent, status }) => {
    if (closing || status !== 'idle') return
    const route = agent.model?.current?.()
    if (route?.provider === 'paidax-chatgpt') service.scheduleAutoQuotaSample()
  })

  ctx.inject(['paidaxSubscriptionQuota'], scope => {
    scope.effect(() => scope.paidaxSubscriptionQuota.subscribe(state => {
      if (closing) return
      const job = service.onQuotaSnapshot(state).catch(() => {})
      jobs.add(job)
      void job.finally(() => jobs.delete(job))
    }))
  })

  ctx.connection.fetch.register({
    path: routePath,
    methods: ['POST'],
    requestBody: 'buffered',
    async fetch(req) {
      const reply = (value, status = 200) => Response.json(value, {
        status,
        headers: { 'cache-control': 'no-store' },
      })
      if (req.headers.get('content-type')?.split(';')[0] !== 'application/json') {
        return reply({ error: 'JSON required' }, 415)
      }
      const job = (async () => {
        try {
          const text = await req.text()
          if (text.length > 65_536) return reply({ error: 'Payload too large' }, 413)
          const input = actionSchema.parse(JSON.parse(text))
          if (input.action === 'session') return reply(await service.sessionView(input.sessionId))
          if (input.action === 'turnCost') return reply(await service.turnCostView(input.sessionId, input.turn))
          if (input.action === 'dashboard') return reply(await service.dashboardView(input))
          if (input.action === 'config') {
            const config = await service.updateConfig(input)
            return reply({ ok: true, config })
          }
          if (input.action === 'resetCalibration') return reply(await service.resetCalibration())
          return reply({ error: 'Invalid action' }, 400)
        } catch (err) {
          return reply({ error: err instanceof z.ZodError ? 'Invalid request' : String(err?.message ?? 'Unavailable') }, 400)
        }
      })()
      jobs.add(job)
      try { return await job } finally { jobs.delete(job) }
    },
  })
}
