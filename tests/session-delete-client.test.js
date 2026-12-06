import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'

// Exercise the action contributed to the sidebar slot, without rendering a
// substitute UI or accessing any profile, browser or real session.
const src = await readFile(new URL('../plugins/session-delete/client.js', import.meta.url), 'utf8')
async function setup(responses, confirm = () => false) {
  let actions, plugin
  const sent = [], notices = [], navigation = [], refreshes = []
  const window = { __ModuleLoader__: { load: m => { plugin = m.factory(() => ({})) } }, confirm, addEventListener() {} }
  runInNewContext(src, { window, document: {createElement: () => ({}), head:{append(){}}}, AbortSignal, AbortController, async fetch(_, options) {
    if (!options.method) return Response.json({enabled:true})
    sent.push(JSON.parse(options.body)); const response = await responses.shift()(); return Response.json(response, {status: response.status === 'deleted' ? 200 : 409})
  } })
  const store = value => ({getSnapshot: () => value})
  plugin.apply({effect: fn => fn(), locale:{register(){}}, get: () => ({notify: text => notices.push(text)}),
    slots:{inject: (_,fn) => fn(), register: spec => { actions = spec.inject().actions }},
    sessions:{retainInfo: () => store({retainedBy:{mainView:true}}),list:store({ids:['s','other'],byId:{other:{}}}), refresh: () => refreshes.push(1)},
    workspaces:{list:store({items:[{workspaceId:'ws',sessionIds:['s','other']}],archivedSessionIds:[]})}, uiWorkspace:{openSession:id=>navigation.push(id)} })
  await new Promise(resolve => setImmediate(resolve))
  return {actions, sent, navigation, notices, refreshes, click: () => actions.remove('s','Title',key=>key)}
}

test('cancel does not send a stop request or navigate, and releases the row', async () => {
  const ui=await setup([()=>({status:'confirm',at:1})]); await ui.click()
  assert.deepEqual(ui.sent,[{sessionId:'s'}]); assert.equal(ui.actions.read('s'),'remove'); assert.deepEqual(ui.notices,[]); assert.deepEqual(ui.navigation,[])
})
test('duplicate clicks coalesce; busy ends on conflict and explicit confirmation can retry successfully',async()=>{
  const first=Promise.withResolvers(), ui=await setup([()=>first.promise,()=>({status:'confirm',at:1}),()=>({status:'deleted',targets:['s']})],()=>true)
  const click=ui.click(); assert.equal(ui.actions.read('s'),'busy'); await ui.click(); assert.equal(ui.sent.length,1)
  first.resolve({status:'resident'}); await click; assert.equal(ui.actions.read('s'),'resident'); assert.deepEqual(ui.navigation,[]); assert.match(ui.notices[0],/resident/)
  await ui.click(); assert.deepEqual(ui.sent[2],{sessionId:'s',confirmedAt:1}); assert.deepEqual(ui.navigation,['other']); assert.equal(ui.actions.read('s'),'remove'); assert.equal(ui.refreshes.length,1)
})
test('lost response shows unknown, refreshes the list and never retries automatically',async()=>{
  const ui=await setup([()=>{throw Error('disconnected')}]); await ui.click(); assert.equal(ui.actions.read('s'),'unknown'); assert.equal(ui.refreshes.length,1); assert.equal(ui.sent.length,1); assert.deepEqual(ui.navigation,[])
})
