import schema from '@deepseek-ai/schemastery'
import { z } from 'zod'
import { defineDomain, domainTable } from '@deepseek-ai/dsh-storage-domain'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { installChannels } from './channels.js'
import { defaultEffort, fastForRequest, modelKey, sameRoute, titleEffort } from './policy.js'

export const name = 'paidax-model-center'
export const inject = ['llm', 'settings', 'agentDefaultModel', 'storageDomain', 'connection', 'typert']
const preference = schema.object({
  effort: schema.string(), fast: schema.boolean(), favorite: schema.boolean(),
  hidden: schema.boolean(), order: schema.number(),
})
export const Config = schema.object({
  models: schema.dict(preference).default({}).volatile(),
  title: schema.object({
    provider: schema.string(), model: schema.string(),
    effort: schema.string().default('lowest'),
  }).default({ effort: 'lowest' }).volatile(),
})
const sessionSchema = z.object({ provider: z.string(), model: z.string(), enabled: z.boolean() }).strict()
const domain = defineDomain({ name: 'paidax_model_center_sessions', version: 1,
  tables: { fast: domainTable(sessionSchema) } })
const routeSchema = z.object({ provider: z.string().min(1).max(256), model: z.string().min(1).max(512) })
const preferenceSchema = z.object({
  effort: z.string().max(100).optional(), fast: z.boolean().optional(),
  favorite: z.boolean().optional(), hidden: z.boolean().optional(), order: z.number().int().min(-100000).max(100000).optional(),
}).strict()
const actionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('state'), refresh: z.boolean().optional() }),
  z.object({ action: z.literal('preference'), ...routeSchema.shape, patch: preferenceSchema, revision: z.number().int() }),
  z.object({ action: z.literal('default'), ...routeSchema.shape }),
  z.object({ action: z.literal('capability'), model: z.string().min(1).max(512),
    field: z.enum(['contextWindow', 'efforts', 'reset']), value: z.union([z.number().int().positive(), z.array(z.string()).min(1)]).optional() }),
  z.object({ action: z.literal('reorder'), ...routeSchema.shape, direction: z.enum(['up', 'down']), revision: z.number().int() }),
  z.object({ action: z.literal('title'), provider: z.string().optional(), model: z.string().optional(), effort: z.string().max(100), revision: z.number().int() }),
  z.object({ action: z.literal('session'), sessionId: z.string().min(1).max(256) }),
  z.object({ action: z.literal('select'), sessionId: z.string().min(1).max(256), ...routeSchema.shape,
    effort: z.string().max(100).optional(), useDefault: z.boolean().optional() }),
  z.object({ action: z.literal('fast'), sessionId: z.string().min(1).max(256), ...routeSchema.shape, enabled: z.boolean() }),
])

export async function apply(ctx, config) {
  const db = await ctx.storageDomain.open(domain), sessions = db.table('fast')
  let closing = false, queue = Promise.resolve(), catalogPromise, generation = 0
  const jobs = new Set()
  const preferences = () => config.models.get()
  const savedTitle = () => config.title.get()
  const serial = (fn) => {
    const work = queue.then(() => { if (closing) throw Error('Model center is unloading'); return fn() })
    queue = work.catch(() => {})
    return work
  }
  ctx.effect(() => ctx.settings.configure({ auto: false }, ctx.fiber))
  ctx.effect(() => async () => {
    closing = true
    await Promise.allSettled([...jobs, queue])
    await db.close()
  })
  const invalidate = () => { generation++; catalogPromise = undefined }
  installChannels(ctx, invalidate)
  for (const event of ['llm/adapters-updated', 'llm/models-updated', 'credentials/reference-updated', 'credentials/record-updated'])
    ctx.on(event, invalidate)
  async function catalog() {
    if (!catalogPromise) {
      const version = generation
      catalogPromise = Promise.all(ctx.llm.listProviders().map(async p => {
        try {
          const models = await ctx.llm.listModels(p.id)
          return { models: await Promise.all(models.map(async m => ({
            ...await ctx.llm.resolveModelInfo(p.id, m.id), id: m.id, name: m.name,
            key: modelKey(p.id, m.id), provider: p.id, providerName: p.name,
            supportsFast: p.id === 'paidax-chatgpt',
          }))) }
        } catch (e) { return { failure: { provider: p.id, name: p.name, message: e.message } } }
      })).then(rows => ({ models: rows.flatMap(r => r.models ?? []), failures: rows.flatMap(r => r.failure ? [r.failure] : []) }))
        .catch(e => { if (version === generation) catalogPromise = undefined; throw e })
    }
    return catalogPromise
  }
  async function modelOf(route) {
    const model = (await catalog()).models.find(m => sameRoute({ provider: m.provider, model: m.id }, route))
    if (!model) throw Error('This model is unavailable; reconnect its provider or refresh the catalog')
    return model
  }
  async function resolveSelection(route, effort, useDefault = true) {
    const model = await modelOf(route)
    const selected = useDefault ? defaultEffort(route.provider, model, preferences()[model.key]).effort : effort
    if (selected !== undefined && !model.reasoning?.efforts.some(e => e.id === selected)) throw Error('Unsupported reasoning level')
    const selection = { provider: route.provider, model: route.model, ...(selected === undefined ? {} : { reasoningEffort: selected }) }
    await ctx.llm.resolveCallConfig(selection)
    return selection
  }
  async function agentOf(id) {
    const lookup = ctx.typert.lookups.get('agent')
    if (!lookup) throw Error('Session model selection is unavailable')
    // This is the official lookup: it resumes ordinary sessions and refuses
    // subagent-owned sessions rather than creating a second Agent.
    const agent = await lookup.resolve(id)
    if (!agent) throw Error('Session not found')
    return agent
  }
  const defaultFast = (provider, model) => {
    const explicit = preferences()[modelKey(provider, model)]?.fast
    return explicit ?? (provider === 'paidax-chatgpt' && ctx.get('paidaxChatgpt')?.defaultFast(model) === true)
  }
  async function resolveFast(options) {
    if (options.purpose) return false
    return serial(async () => {
      const enabled = fastForRequest(options, id => sessions.get(id), defaultFast)
      // A late stream from the previous route must never overwrite the new
      // route's saved Fast choice. Session/select owns route transitions.
      if (options.sessionId && !sessions.get(options.sessionId))
        await sessions.put(options.sessionId, { provider: options.provider, model: options.model, enabled })
      return enabled
    })
  }
  async function state() {
    const listing = await catalog()
    const descriptor = ctx.settings.describe({ redactSecrets: true }).find(r => r.ns === name)
    return {
      ...listing, preferences: preferences(), title: savedTitle(),
      effectiveFast: Object.fromEntries(listing.models.map(m => [m.key, defaultFast(m.provider, m.id)])),
      default: ctx.agentDefaultModel.currentSelection(), revision: descriptor?.revision,
      writable: !!ctx.get('configEditor') && descriptor !== undefined,
    }
  }
  async function execute(raw) {
    const input = actionSchema.parse(raw)
    if (input.action === 'state') { if (input.refresh) invalidate(); return state() }
    return serial(async () => {
      if (input.action === 'session') {
        const agent = await agentOf(input.sessionId), current = agent.model.current()
        let fast = sessions.get(input.sessionId)
        if (current && !sameRoute(fast, current)) {
          fast = { provider: current.provider, model: current.model, enabled: defaultFast(current.provider, current.model) }
          await sessions.put(input.sessionId, fast)
        }
        return { current: current ?? null, fast: fast?.enabled ?? false }
      }
      if (input.action === 'select' || input.action === 'fast') {
        const agent = await agentOf(input.sessionId)
        const current = agent.model.current()
        if (input.action === 'fast') {
          if (!sameRoute(current, input)) throw Error('The selected model changed; reopen the menu and retry')
          const model = await modelOf(input)
          if (!model.supportsFast) throw Error('This provider does not support Fast')
          await sessions.put(input.sessionId, { provider: input.provider, model: input.model, enabled: input.enabled })
        } else {
          const selection = await resolveSelection(input, input.effort, input.useDefault !== false)
          const previous = sessions.get(input.sessionId)
          const fast = sameRoute(current, selection) && sameRoute(previous, selection)
            ? previous.enabled : defaultFast(selection.provider, selection.model)
          await sessions.put(input.sessionId, { provider: selection.provider, model: selection.model, enabled: fast })
          try { agent.model.select(selection) }
          catch (e) {
            if (previous) await sessions.put(input.sessionId, previous)
            else await sessions.delete(input.sessionId)
            throw e
          }
        }
        return { current: agent.model.current(), fast: sessions.get(input.sessionId)?.enabled ?? false }
      }
      if (input.action === 'capability') {
        const channel = ctx.get('paidaxChatgpt')
        if (!channel) throw Error('ChatGPT channel is unavailable')
        await channel.operate(input)
        invalidate()
      } else if (input.action === 'default') {
        if (!ctx.get('configEditor')) throw Error('Default model configuration is read-only')
        const selection = await resolveSelection(input)
        await ctx.agentDefaultModel.saveSelection(selection)
        if (!sameRoute(ctx.agentDefaultModel.currentSelection(), selection)) throw Error('The deployment did not accept the default model')
      } else if (input.action === 'reorder') {
        const model = await modelOf(input), prefs = preferences()
        const ordered = (await catalog()).models.filter(m => !!prefs[m.key]?.favorite === !!prefs[model.key]?.favorite)
          .toSorted((a, b) => (prefs[a.key]?.order ?? 0) - (prefs[b.key]?.order ?? 0))
        const at = ordered.findIndex(m => m.key === model.key), next = at + (input.direction === 'up' ? -1 : 1)
        if (next >= 0 && next < ordered.length) {
          ;[ordered[at], ordered[next]] = [ordered[next], ordered[at]]
          await ctx.settings.mutate(name, ordered.map((m, i) => ({ op: 'set', path: ['models', m.key], value: { ...prefs[m.key], order: i } })), input.revision)
        }
      } else if (input.action === 'preference') {
        const model = await modelOf(input)
        if (input.patch.effort && !model.reasoning?.efforts.some(e => e.id === input.patch.effort)) throw Error('Unsupported default reasoning level')
        if (input.patch.fast && !model.supportsFast) throw Error('This model does not support Fast')
        const next = { ...preferences()[model.key], ...input.patch }
        if (!next.effort) delete next.effort
        await ctx.settings.mutate(name, [{ op: 'set', path: ['models', model.key], value: next }], input.revision)
        if (sameRoute(ctx.agentDefaultModel.currentSelection(), input) && Object.hasOwn(input.patch, 'effort')) {
          // Do not silently report a combined save if the official default write fails.
          try { await ctx.agentDefaultModel.saveSelection(await resolveSelection(input)) }
          catch { throw Error('Model preference saved, but updating the new-session default failed; select Set as default to retry') }
        }
      } else if (input.action === 'title') {
        if (!!input.provider !== !!input.model) throw Error('Select both title provider and model')
        if (input.provider) titleEffort(await modelOf(input), input.effort)
        else if (!['lowest', 'default'].includes(input.effort)) throw Error('Choose a fixed title model before specifying an exact reasoning level')
        await ctx.settings.mutate(name, [{ op: 'set', path: ['title'], value: {
          ...(input.provider ? { provider: input.provider, model: input.model } : {}), effort: input.effort,
        } }], input.revision)
      }
      return state()
    })
  }
  // Freeze preferences when a fresh root session is created, not when an
  // existing conversation is reopened. Explicit preset/subagent routes win.
  ctx.on('agent/created', async ({ agent, source }) => {
    if (source !== 'startup' || agent.delegationDepth > 0 || agent.session.header.parentSession || agent.session.header.isSeeded) return
    const current = agent.model.current()
    if (!current || !sameRoute(current, ctx.agentDefaultModel.currentSelection())) return
    try {
      const model = await modelOf(current)
      const effort = defaultEffort(current.provider, model, preferences()[model.key]).effort
      agent.model.select({ provider: current.provider, model: current.model, ...(effort === undefined ? {} : { reasoningEffort: effort }) })
      await sessions.put(agent.id, { provider: current.provider, model: current.model, enabled: defaultFast(current.provider, current.model) })
    } catch (e) { ctx.logger.warn('Model center could not initialize session preferences: %s', e.message) }
  })
  const service = { execute, resolveFast, titlePolicy: savedTitle }
  ctx.provide('paidaxModelCenter', service)
  ctx.connection.fetch.register({ path: '/api/paidax-model-center', methods: ['POST'], requestBody: 'buffered', async fetch(req) {
    const reply = (value, status = 200) => Response.json(value, { status, headers: { 'cache-control': 'no-store' } })
    if (req.headers.get('content-type')?.split(';')[0] !== 'application/json') return reply({ error: 'JSON required' }, 415)
    const job = (async () => {
      try { return reply(await execute(await req.json())) }
      catch (e) { return reply({ error: e.message }, 400) }
    })()
    jobs.add(job)
    try { return await job } finally { jobs.delete(job) }
  } })
  ctx.inject(['tools'], scope => {
    scope.effect(() => scope.tools.register(defineTool({
      name: 'manage_models', deferLoading: true,
      description: 'Read model-center state or update a model preference, new-session default, title policy, or session model/Fast. Read state first for the revision required by preference/title writes. Does not grant account access or enable agent-team permissions.',
      parameters: { request: { type: 'string', required: true, description: 'JSON object: action state | capability(model,field: contextWindow|efforts|reset,value?) | preference(provider,model,patch,revision) | reorder(provider,model,direction: up|down,revision) | default(provider,model) | title(provider?,model?,effort,revision) | session(sessionId) | select(sessionId,provider,model,effort?,useDefault?) | fast(sessionId,provider,model,enabled).' } },
      output: { schema: { type: 'string' }, render: (_, value) => [{ type: 'text', text: value }] },
      async execute(args) { return JSON.stringify(await execute(JSON.parse(args.request))) },
    })))
  })
}
