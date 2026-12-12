import test from 'node:test'
import assert from 'node:assert/strict'
import { apply } from '../plugins/chatgpt/index.js'
import { route } from '../plugins/chatgpt/provider.js'

const id = 'gpt-6.3-astra'
function memory() {
  const domains = new Map()
  return { domains, async open(spec) {
    let tables = domains.get(spec.name)
    if (!tables) domains.set(spec.name, tables = new Map())
    for (const [name, rows] of tables) for (const value of rows.values()) spec.tables[name].valueSchema.parse(value)
    return { table(name) {
      if (!tables.has(name)) tables.set(name, new Map())
      const rows = tables.get(name), schema = spec.tables[name].valueSchema
      return { get: k => rows.get(k), put: async (k,v) => rows.set(k, schema.parse(structuredClone(v))), delete: async k => rows.delete(k) }
    }, close: async () => {} }
  } }
}
async function host(t, storageDomain) {
  let service, adapter, replaces = 0
  const effects = []
  const ctx = {
    storageDomain, get: () => undefined, provide: (_name,v) => { service = v },
    effect: fn => effects.push(fn()), connection: { fetch: { register() {} } },
    credentials: { readRecord: async () => ({ kind:'grant', payload:{ type:'oauth', access:'subscription-test', refresh:'unused', expires:Date.now()+3600000, clientId:'test' } }) },
    llm: { registerAdapter: (_routes,a) => { adapter = a; return { replace: () => replaces++ } } },
  }
  await apply(ctx)
  t.after(async () => { for (const off of effects.reverse()) await off() })
  return { service, adapter, replaces: () => replaces }
}

test('legacy cache loads offline, refresh caches metadata, restart restores it and failed refresh is atomic', async t => {
  const db = memory()
  db.domains.set('paidax_chatgpt', new Map([['catalog', new Map([['models',[{ id,name:'Old cached Astra' }]]])], ['fast', new Map([[id,true]])]]))
  const h = await host(t,db)
  assert.equal((await h.adapter.resolveModel(route,id)).reasoning.defaultEffort,'low')
  assert.equal(h.service.defaultFast(id),true)
  let fail = false, models = [{ slug:id,display_name:'GPT-6.3 Astra',visibility:'list',context_window:280000,default_reasoning_level:'medium',
    supported_reasoning_levels:['low','medium','high','xhigh','max','ultra','persistent'].map(effort=>({effort})),input_modalities:['text','image','audio'] }]
  const fetch = t.mock.method(globalThis,'fetch',async()=>fail ? new Response('',{status:503}) : Response.json({models}))
  await h.service.operate({action:'refresh'})
  assert.equal(h.replaces(),1)
  assert.equal((await h.adapter.resolveModel(route,id)).context.contextWindow,280000)
  await h.service.operate({action:'capability',model:id,field:'contextWindow',value:800000})
  await h.service.operate({action:'capability',model:id,field:'efforts',value:['high','max']})
  await assert.rejects(h.service.operate({action:'capability',model:id,field:'efforts',value:['persistent']}),/无效/)
  const calls = fetch.mock.callCount()
  const restarted = await host(t,db)
  assert.equal(fetch.mock.callCount(),calls,'startup reads cache without network')
  let info = await restarted.adapter.resolveModel(route,id)
  assert.equal(info.context.contextWindow,800000)
  assert.deepEqual(info.reasoning.efforts.map(x=>x.id),['high','max'])
  fail = true
  await assert.rejects(restarted.service.operate({action:'refresh'}),/503/)
  assert.equal((await restarted.adapter.resolveModel(route,id)).context.contextWindow,800000)
  await restarted.service.operate({action:'capability',model:id,field:'reset'})
  info = await restarted.adapter.resolveModel(route,id)
  assert.equal(info.context.contextWindow,280000)
  assert.equal(info.reasoning.defaultEffort,'medium')
  fail = false; models = []
  await restarted.service.operate({action:'refresh'})
  assert.deepEqual(await restarted.adapter.listModels(route),[])
  assert.deepEqual((await restarted.service.operate({action:'state'})).models,[])
  assert.equal(restarted.service.defaultFast(id),true,'refresh does not erase saved Fast preferences')
})
