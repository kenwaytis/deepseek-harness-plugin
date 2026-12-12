import assert from 'node:assert/strict'
import test from 'node:test'
import { apply, Config } from '../plugins/model-center/index.js'
import { subscription, route } from '../plugins/chatgpt/provider.js'
import { defaultEffort, titleEffort, modelKey, orderedModels, fastForRequest } from '../plugins/model-center/policy.js'

const model = (ids = ['low', 'high'], defaultId = 'low') => ({ reasoning: { efforts: ids.map(id => ({ id, name: id })), defaultEffort: defaultId } })
test('provider defaults use exact capability membership and never approximate a level', () => {
  assert.deepEqual(defaultEffort('deepseek-account', model(['high', 'max'])), { effort: 'max', source: 'channel' })
  assert.deepEqual(defaultEffort('paidax-chatgpt', model()), { effort: 'high', source: 'channel' })
  assert.deepEqual(defaultEffort('paidax-chatgpt', model(['low', 'medium', 'high'], 'medium')), { effort: 'high', source: 'channel' })
  assert.deepEqual(defaultEffort('deepseek-official', model()), { effort: 'low', source: 'model', unavailable: 'max' })
  assert.deepEqual(defaultEffort('paidax-chatgpt', model(), { effort: 'low' }), { effort: 'low', source: 'custom' })
  assert.deepEqual(defaultEffort('paidax-chatgpt', model(), { effort: 'removed' }), { effort: 'low', source: 'model', unavailable: 'removed' })
  assert.deepEqual(defaultEffort('paidax-chatgpt', {}), { source: 'unsupported' })
  assert.notEqual(modelKey('a/b', 'c'), modelKey('a', 'b/c'))
})
test('titles use the lowest available level, independent from conversation preferences', () => {
  assert.equal(titleEffort(model(['low', 'high'])), 'low')
  assert.equal(titleEffort(model(['low', 'off', 'high'])), 'off')
  assert.equal(titleEffort(model(), 'high'), 'high')
  assert.equal(titleEffort(model(), 'default'), 'low')
  assert.equal(titleEffort({}, 'lowest'), undefined)
  assert.throws(() => titleEffort(model(), 'max'), /no longer available/)
  assert.throws(() => titleEffort({}, 'high'), /does not support/)
})
test('favorites and hidden preferences preserve the source catalog and model identity', () => {
  const models = ['a', 'b', 'c'].map(id => ({ id, key: id, name: id, providerName: 'Provider' }))
  const prefs = { a: { hidden: true }, c: { favorite: true } }
  assert.deepEqual(orderedModels(models, prefs).map(m => m.id), ['c', 'b'])
  assert.deepEqual(orderedModels(models, prefs, { includeHidden: true, query: ' a ' }).map(m => m.id), ['a'])
  assert.deepEqual(models.map(m => m.id), ['a', 'b', 'c'])
})
test('session Fast cannot leak across routes, sessions or auxiliary tasks', () => {
  const read = id => id === 'one' ? { provider: 'p', model: 'm', enabled: true } : undefined
  const defaults = () => false
  assert.equal(fastForRequest({ provider: 'p', model: 'm', sessionId: 'one' }, read, defaults), true)
  assert.equal(fastForRequest({ provider: 'p', model: 'm', sessionId: 'two' }, read, defaults), false)
  assert.equal(fastForRequest({ provider: 'p', model: 'other', sessionId: 'one' }, read, defaults), false)
  assert.equal(fastForRequest({ provider: 'p', model: 'm', sessionId: 'one', purpose: 'session-title' }, read, () => true), false)
})

async function harness(t, persisted = new Map()) {
  const effects = [], handlers = new Map(), routes = new Map(), provided = new Map()
  const settings = { models: {}, title: { effort: 'lowest' } }
  let revision = 1, deployment = { provider: 'deepseek-official', model: 'ds', reasoningEffort: 'low' }
  const defaults = [], selections = [], injections = [], agents = new Map()
  const catalog = [
    { provider: 'deepseek-official', id: 'ds', name: 'DeepSeek', ...model(['low', 'high', 'max']) },
    { provider: 'paidax-chatgpt', id: 'gpt', name: 'GPT', ...model() },
  ]
  const table = { get: key => persisted.get(key), put: async (key, value) => persisted.set(key, value), delete: async key => persisted.delete(key) }
  const ctx = {
    fiber: {}, logger: { warn() {} },
    get: name => name === 'configEditor' ? {} : provided.get(name),
    provide: (name, value) => provided.set(name, value),
    effect: fn => { const off = fn(); if (typeof off === 'function') effects.push(off); return off },
    on: (event, fn) => { const list = handlers.get(event) ?? []; list.push(fn); handlers.set(event, list) },
    inject: (deps, fn) => { injections.push(deps); fn(ctx) },
    tools: { register: () => { throw Error('model center must not register agent tools') } },
    storageDomain: { open: async () => ({ table: () => table, close: async () => {} }) },
    llm: {
      listProviders: () => [...new Set(catalog.map(m => m.provider))].map(id => ({ id, name: id })),
      listConfigurableProviders: () => [],
      listModels: async provider => catalog.filter(m => m.provider === provider),
      resolveModelInfo: async (provider, id) => catalog.find(m => m.provider === provider && m.id === id),
      resolveCallConfig: async selection => selection,
    },
    settings: {
      configure: () => () => {},
      describe: () => [{ ns: 'paidax-model-center', value: structuredClone(settings), revision }],
      mutate: async (_ns, ops, expected) => {
        if (expected !== revision) throw Error('settings/conflict')
        for (const op of ops) {
          let target = settings
          for (const k of op.path.slice(0, -1)) target = target[k] ??= {}
          target[op.path.at(-1)] = structuredClone(op.value)
        }
        revision++
      },
    },
    agentDefaultModel: { currentSelection: () => ({ ...deployment }), saveSelection: async value => { defaults.push(value); deployment = { ...value } } },
    typert: { lookups: { get: () => ({ resolve: async id => {
      if (id === 'child') throw Error('session is owned by subagent routing')
      if (!agents.has(id)) {
        let current = { ...deployment }
        agents.set(id, { id, session: { header: {} }, model: { current: () => current, select: value => { current = { ...value }; selections.push({ id, ...value }) } } })
      }
      return agents.get(id)
    } }) } },
    connection: { fetch: { register: value => routes.set(value.path, value.fetch) } },
  }
  await apply(ctx, { models: { get: () => settings.models }, title: { get: () => settings.title } })
  t.after(async () => { for (const fn of effects.reverse()) await fn() })
  const service = provided.get('paidaxModelCenter')
  return { service, routes, settings, agents, defaults, selections, handlers, injections, catalog, persisted, ctx }
}

test('Config defaults are live and title route starts in follow/lowest mode', () => {
  const config = Config({})
  assert.deepEqual(config.models.get(), {})
  assert.deepEqual(config.title.get(), { effort: 'lowest' })
})
test('session model selection never saves deployment default and uses model preferences', async t => {
  const h = await harness(t), exec = h.service.execute
  const response = await exec({ action: 'select', sessionId: 'one', provider: 'paidax-chatgpt', model: 'gpt' })
  assert.equal(response.current.reasoningEffort, 'high')
  assert.equal(h.defaults.length, 0)
  await exec({ action: 'select', sessionId: 'one', provider: 'paidax-chatgpt', model: 'gpt', effort: 'low', useDefault: false })
  assert.equal((await exec({ action: 'session', sessionId: 'one' })).current.reasoningEffort, 'low')
  await assert.rejects(exec({ action: 'select', sessionId: 'child', provider: 'paidax-chatgpt', model: 'gpt' }), /subagent/)
  await assert.rejects(exec({ action: 'select', sessionId: 'one', provider: 'paidax-chatgpt', model: 'gpt', effort: 'max', useDefault: false }), /Unsupported/)
  assert.equal(h.defaults.length, 0)
  await exec({ action: 'default', provider: 'paidax-chatgpt', model: 'gpt' })
  assert.equal(h.defaults.length, 1)
  assert.equal(h.defaults[0].reasoningEffort, 'high')
})
test('session Fast persists independently, default changes do not rewrite it, title ignores it', async t => {
  const h = await harness(t), exec = h.service.execute
  await exec({ action: 'select', sessionId: 'one', provider: 'paidax-chatgpt', model: 'gpt' })
  await exec({ action: 'select', sessionId: 'two', provider: 'paidax-chatgpt', model: 'gpt' })
  await exec({ action: 'fast', sessionId: 'one', provider: 'paidax-chatgpt', model: 'gpt', enabled: true })
  const opts = { provider: 'paidax-chatgpt', model: 'gpt' }
  assert.equal(await h.service.resolveFast({ ...opts, sessionId: 'one' }), true)
  assert.equal(await h.service.resolveFast({ ...opts, sessionId: 'two' }), false)
  assert.equal(await h.service.resolveFast({ ...opts, sessionId: 'one', purpose: 'session-title' }), false)
  await exec({ action: 'preference', ...opts, patch: { fast: true }, revision: 1 })
  assert.equal((await exec({ action: 'session', sessionId: 'two' })).fast, false)
  assert.equal(await h.service.resolveFast({ ...opts, sessionId: 'new' }), true)
  assert.equal(h.persisted.get('one').enabled, true)
  await exec({ action: 'select', sessionId: 'one', provider: 'deepseek-official', model: 'ds' })
  await assert.rejects(exec({ action: 'fast', sessionId: 'one', ...opts, enabled: false }), /changed/)
  assert.equal(h.persisted.get('one').enabled, false)
})
test('revision conflicts retain newer preferences; invalid capability/default/title never writes', async t => {
  const h = await harness(t), exec = h.service.execute, route = { provider: 'paidax-chatgpt', model: 'gpt' }
  await exec({ action: 'preference', ...route, patch: { favorite: true }, revision: 1 })
  await assert.rejects(exec({ action: 'preference', ...route, patch: { hidden: true }, revision: 1 }), /conflict/)
  assert.deepEqual(h.settings.models[modelKey(route.provider, route.model)], { favorite: true })
  await assert.rejects(exec({ action: 'preference', ...route, patch: { effort: 'max' }, revision: 2 }), /Unsupported/)
  await assert.rejects(exec({ action: 'default', provider: 'gone', model: 'gone' }), /unavailable/)
  await assert.rejects(exec({ action: 'title', provider: route.provider, effort: 'lowest', revision: 2 }), /both/)
  await assert.rejects(exec({ action: 'title', ...route, effort: 'max', revision: 2 }), /no longer available/)
  await exec({ action: 'title', ...route, effort: 'high', revision: 2 })
  assert.deepEqual(h.service.titlePolicy(), { ...route, effort: 'high' })
})
test('HTTP actions use the same validated operation; authentication payloads are absent', async t => {
  const h = await harness(t)
  const route = h.routes.get('/api/paidax-model-center')
  const response = await route(new Request('http://localhost/api/paidax-model-center', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'state' }) }))
  assert.equal(response.status, 200)
  const state = await response.json()
  assert.equal(state.models.length, 2)
  assert.equal(state.revision, 1)
  assert.equal(JSON.stringify(state).includes('credential'), false)
  const wrongType = await route(new Request('http://localhost/api/paidax-model-center', { method: 'POST', body: '{}' }))
  assert.equal(wrongType.status, 415)
  // The plugin is GUI/host-only: it must not add agent tools or inject a tool scope.
  assert.deepEqual(h.injections, [])
})

test('fresh root sessions freeze channel defaults, while resumed, forked and subagent sessions stay intact', async t => {
  const h = await harness(t)
  await h.service.execute({ action: 'session', sessionId: 'root' })
  const agent = h.agents.get('root'), hook = h.handlers.get('agent/created')[0]
  await hook({ agent, source: 'startup' })
  assert.equal(agent.model.current().reasoningEffort, 'max')
  agent.model.select({ provider: 'deepseek-official', model: 'ds', reasoningEffort: 'low' })
  await hook({ agent, source: 'resume' })
  assert.equal(agent.model.current().reasoningEffort, 'low')
  agent.session.header.isSeeded = true
  await hook({ agent, source: 'startup' })
  assert.equal(agent.model.current().reasoningEffort, 'low')
  agent.session.header.isSeeded = false
  agent.delegationDepth = 1
  await hook({ agent, source: 'startup' })
  assert.equal(agent.model.current().reasoningEffort, 'low')
})
test('reorder swaps adjacent rows instead of repeatedly decrementing equal ranks', async t => {
  const h = await harness(t)
  await h.service.execute({ action: 'reorder', provider: 'paidax-chatgpt', model: 'gpt', direction: 'up', revision: 1 })
  const state = await h.service.execute({ action: 'state' })
  assert.deepEqual(orderedModels(state.models, state.preferences).map(m => m.id), ['gpt', 'ds'])
  await h.service.execute({ action: 'reorder', provider: 'paidax-chatgpt', model: 'gpt', direction: 'down', revision: 2 })
  const next = await h.service.execute({ action: 'state' })
  assert.deepEqual(orderedModels(next.models, next.preferences).map(m => m.id), ['ds', 'gpt'])
})

test('model-center persists every Astra effort, rejects Harness modes and sends selections unchanged to subscription', async t => {
  const id='gpt-6.3-astra', efforts=['low','medium','high','xhigh','max'], h=await harness(t)
  const p=subscription({credentials:{readRecord:async()=>({kind:'grant',payload:{type:'oauth',access:'subscription-test',refresh:'unused',expires:Date.now()+3600000,clientId:'test'}})}},()=>false,()=>undefined,h.service.resolveFast)
  p.build([{id,name:'Astra',metadata:{default_reasoning_level:'medium'}}])
  h.catalog.push(await p.adapter.resolveModel(route,id))
  h.handlers.get('llm/models-updated')[0]()
  const bodies=[]
  t.mock.method(globalThis,'fetch',async(input,init)=>{
    bodies.push(await new Request(input,init).json())
    return new Response('data: '+JSON.stringify({type:'response.completed',response:{id:'probe',status:'completed',output:[],usage:{input_tokens:1,output_tokens:1,total_tokens:2}}})+'\n\n',{headers:{'content-type':'text/event-stream'}})
  })
  assert.equal((await h.service.execute({action:'select',sessionId:'astra',provider:route,model:id})).current.reasoningEffort,'high')
  for(const effort of efforts){
    await h.service.execute({action:'preference',provider:route,model:id,patch:{effort},revision:(await h.service.execute({action:'state'})).revision})
    const selected=await h.service.execute({action:'select',sessionId:'astra',provider:route,model:id})
    assert.equal(selected.current.reasoningEffort,effort)
    await h.service.execute({action:'fast',sessionId:'astra',provider:route,model:id,enabled:effort==='max'})
    await Array.fromAsync(p.adapter.stream({...selected.current,sessionId:'astra',messages:[]}))
    assert.equal(bodies.at(-1).reasoning.effort,effort)
    assert.equal(bodies.at(-1).service_tier,effort==='max'?'priority':undefined)
  }
  for(const effort of ['ultra','persistent'])await assert.rejects(h.service.execute({action:'select',sessionId:'astra',provider:route,model:id,useDefault:false,effort}),/Unsupported/)
  assert.equal(h.settings.models[modelKey(route,id)].effort,'max')
})
