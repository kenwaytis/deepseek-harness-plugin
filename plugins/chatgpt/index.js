import { z } from 'zod'
import { defineDomain, domainTable } from '@deepseek-ai/dsh-storage-domain'
import { subscription, route } from './provider.js'

import { capabilities, levels } from './capabilities.js'

const overrideSchema = z
  .object({
    contextWindow: z.number().int().positive().optional(),
    efforts: z.array(z.enum(levels)).min(1).optional(),
  })
  .strict()
const preferences = defineDomain({
  name: 'paidax_chatgpt_capabilities',
  version: 1,
  tables: { overrides: domainTable(overrideSchema) },
})
export const name = 'paidax-chatgpt'
export const inject = ['llm', 'credentials', 'connection', 'storageDomain']
const state = defineDomain({
  name: 'paidax_chatgpt',
  version: 1,
  tables: {
    catalog: domainTable(
      z.array(z.object({ id: z.string(), name: z.string() })),
    ),
    fast: domainTable(z.boolean()),
  },
})
export async function apply(ctx) {
  const db = await ctx.storageDomain.open(state)
  const catalog = db.table('catalog'),
    fast = db.table('fast')
  const settings = await ctx.storageDomain.open(preferences)
  ctx.effect(() => () => settings.close())
  const overrides = settings.table('overrides')
  const provider = subscription(
    ctx,
    (id) => fast.get(id) === true,
    (id) => overrides.get(id),
  )
  provider.build(catalog.get('models') ?? [])
  const registration = ctx.llm.registerAdapter([route], provider.adapter)
  let attempt,
    notice = '',
    failure = '',
    answer
  const refresh = async (signal) => {
    const rows = await provider.discover(signal)
    signal.throwIfAborted()
    await catalog.put('models', rows)
    provider.build(rows)
    registration.replace([route])
  }
  function login() {
    if (attempt) return
    const controller = new AbortController(),
      signal = AbortSignal.any([controller.signal, AbortSignal.timeout(300000)])
    attempt = { controller }
    failure = ''
    notice = ''
    attempt.work = (async () => {
      await provider.login({
        signal,
        notify: (e) => {
          if (
            e.type === 'auth_url' &&
            new URL(e.url).origin === 'https://auth.openai.com'
          )
            notice = e.url
        },
        prompt: (p) =>
          new Promise((resolve, reject) => {
            const s = p.signal ?? signal
            s.throwIfAborted()
            const cancel = () => {
              answer = undefined
              reject(new Error('已取消'))
            }
            s.addEventListener('abort', cancel, { once: true })
            answer = (v) => {
              s.removeEventListener('abort', cancel)
              answer = undefined
              resolve(v)
            }
          }),
      })
      await refresh(signal)
    })()
      .catch(() => {
        if (!controller.signal.aborted)
          failure = '登录或模型发现失败。若已登录，可重试刷新模型。'
      })
      .finally(() => {
        attempt = undefined
        notice = ''
        answer = undefined
      })
  }
  ctx.effect(() => async () => {
    const work = attempt?.work
    attempt?.controller.abort()
    await work
    await db.close()
  })
  // Exact /api fetch routes are authenticated and owner-only, also on Electron's local transport.
  ctx.connection.fetch.register({
    path: '/api/paidax-chatgpt/account',
    methods: ['POST'],
    requestBody: 'buffered',
    async fetch(req) {
      const reply = (v, status = 200) =>
        Response.json(v, { status, headers: { 'cache-control': 'no-store' } })
      if (req.headers.get('content-type')?.split(';')[0] !== 'application/json')
        return reply({ error: 'JSON required' }, 415)
      try {
        const data = await req.json()
        switch (data?.action) {
          case 'state':
            break
          case 'login':
            login()
            break
          case 'cancel':
            attempt?.controller.abort()
            await attempt?.work
            break
          case 'callback':
            if (
              !answer ||
              typeof data.value !== 'string' ||
              data.value.length > 8192
            )
              return reply({ error: '没有等待中的授权' }, 409)
            answer(data.value)
            break
          case 'refresh':
            if (attempt) return reply({ error: '登录进行中' }, 409)
            await refresh(
              AbortSignal.any([req.signal, AbortSignal.timeout(30000)]),
            )
            failure = ''
            break
          case 'disconnect':
            attempt?.controller.abort()
            await attempt?.work
            await provider.disconnect()
            await catalog.put('models', [])
            provider.build([])
            registration.replace([route])
            failure = ''
            break
          case 'capability': {
            const id = data.model
            if (!catalog.get('models')?.some((x) => x.id === id))
              return reply({ error: '未知模型' }, 400)
            const current = overrides.get(id) ?? {},
              { defaults, view } = capabilities(id, current)
            const next = { ...current }
            if (data.field === 'reset') {
              await overrides.delete(id)
            } else {
              if (
                data.field === 'contextWindow' &&
                Number.isSafeInteger(data.value) &&
                data.value > 0
              ) {
                if (data.value === defaults.contextWindow)
                  delete next.contextWindow
                else next.contextWindow = data.value
              } else if (
                data.field === 'efforts' &&
                Array.isArray(data.value) &&
                data.value.length &&
                data.value.every((x) => view.choices.includes(x)) &&
                new Set(data.value).size === data.value.length
              ) {
                const list = levels.filter((x) => data.value.includes(x))
                if (list.join() === defaults.efforts.join()) delete next.efforts
                else next.efforts = list
              } else return reply({ error: '无效的模型设置' }, 400)
              if (Object.keys(next).length) await overrides.put(id, next)
              else await overrides.delete(id)
            }
            provider.build(catalog.get('models') ?? [])
            registration.replace([route])
            break
          }
          case 'fast':
            if (
              typeof data.enabled !== 'boolean' ||
              !catalog.get('models')?.some((x) => x.id === data.model)
            )
              return reply({ error: '未知的模型或设置' }, 400)
            await fast.put(data.model, data.enabled)
            break
          default:
            return reply({ error: '未知操作' }, 400)
        }
        return reply({
          connected: await provider.connected(),
          busy: !!attempt,
          url: notice,
          canPaste: !!answer,
          error: failure,
          models: (catalog.get('models') ?? []).map((x) => ({
            ...x,
            ...capabilities(x.id, overrides.get(x.id)).view,
            fast: fast.get(x.id) === true,
          })),
        })
      } catch {
        return reply({ error: '操作失败；请检查网络或重新登录订阅。' }, 400)
      }
    },
  })
}
