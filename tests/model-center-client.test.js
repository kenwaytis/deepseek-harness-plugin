import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'

const source = await readFile(new URL('../plugins/model-center/client.js', import.meta.url), 'utf8')
// Client contracts and private pure logic only: no DOM/React emulation or visual assertions.
// Expose helpers only in the isolated test VM; do not add exports to the loader's plugin contract.
function capsuleHelpers() {
  let helpers
  runInNewContext(source.replace('    function Composer(', '    capture({ capsuleMaterial, effortText, dust, drainSelection, menuPlacement, panelBounds, preferred });\n    function Composer('), {
    window: { __ModuleLoader__: { load: m => m.factory(() => ({})) } }, capture: value => { helpers = value },
  })
  return helpers
}
test('the disclosure grows away from the composer within the available viewport', () => {
  const { menuPlacement } = capsuleHelpers()
  for (const [top,bottom,height,side,room] of [[740,770,800,'above',724],[350,380,800,'above',334],[50,80,800,'below',704],[130,160,290,'above',114]]) {
    const placement = menuPlacement(top,bottom,height)
    assert.equal(placement.side,side); assert.equal(placement.room,room)
  }
})
test('model menu stays in the document overlay stack underneath the native Team tooltip', () => {
  assert.match(source, /createPortal\(h\('div', \{ ref: pop/)
  assert.doesNotMatch(source, /showPopover|hidePopover|popover: 'auto'/)
  const z = Number(source.match(/\.pmc-pop\{[^}]*z-index:(\d+)/)?.[1])
  assert.ok(z > 0 && z < 1100, 'rc.5 portaled Team tooltip uses z-index 1100')
})
test('body portal stays aligned to the trigger and clipped to the visible viewport', () => {
  const { panelBounds } = capsuleHelpers(), viewport = { offsetLeft:0,offsetTop:0,width:800,height:800 }
  const normal = panelBounds({top:740,bottom:770,right:790},viewport,800)
  assert.equal(normal.left,504); assert.equal(normal.bottom,68); assert.equal(normal.top,undefined)
  const narrow = panelBounds({top:110,bottom:140,right:100},{offsetLeft:15,offsetTop:90,width:240,height:360},800)
  assert.equal(narrow.width,216); assert.equal(narrow.left,27); assert.equal(narrow.top,148); assert.equal(narrow.bottom,undefined)
})
test('capsule follows the declared stops; labels and particle placement stay independent of locale', () => {
  const { capsuleMaterial, effortText, dust } = capsuleHelpers()
  const levels = ['off','low','medium','high','xhigh','max'].map(id => ({ id }))
  assert.deepEqual(levels.map((_,i) => capsuleMaterial(levels,i).count), [0,0,0,9,15,22])
  assert.equal(capsuleMaterial(levels,-1).count,0)
  assert.equal(capsuleMaterial([{ id:'low' },{ id:'deep-custom' }],1).count,22)
  assert.equal(effortText('high',()=>''),'High'); assert.equal(effortText('deep-custom',()=>''),'deep-custom')
  assert.equal(effortText(undefined,()=> 'Default'),'Default')
  for (const k of ['--phase','--y']) assert.equal(new Set(dust.map(p=>p[k])).size,22)
})
test('composer uses a separate model pane and centers the selected model on entry', () => {
  assert.match(source, /pane === 'models' \? h\('section'/)
  assert.match(source, /centeredModel\.current = false; setQuery\(''\); setPane\('models'\)/)
  assert.match(source, /list\.scrollTop \+= selected\.getBoundingClientRect\(\)\.top/)
  assert.match(source, /if \(input\.action === 'select' && pane === 'models'\) collapseModels\(\)/)
  assert.ok(source.indexOf("renderSlot('conversation.input.model.options', { ...controls, openPane: setPane })") < source.indexOf("className: 'pmc-model-link pmc-combined'"))
  assert.match(source, /className: 'pmc-combined-effort'.*effortText\(displayed,t\)/)
  assert.match(source, /h\('span', \{ className: 'pmc-knob' \}\)/)
})
test('composer omits management, reset and model-pane back buttons while preserving escape and selection', () => {
  const composer = source.slice(source.indexOf('    function Composer('), source.indexOf('    function source(initial)'))
  assert.doesNotMatch(composer, /pmc-manage|pmc-reset|button\(`‹ \$\{t\('back'\)\}`, collapseModels\)/)
  assert.match(composer, /pane === 'models'\) collapseModels\(\)/)
  assert.match(composer, /if \(input\.action === 'select' && pane === 'models'\) collapseModels\(\)/)
  assert.match(composer, /button\(`‹ \$\{t\('back'\)\}`, backFromDetail\)/)
})
test('rapid releases serialize writes, keep the last intent and report failure against the last accepted value', async () => {
  const { drainSelection } = capsuleHelpers(), queue = { current:null }, alive = { current:true }
  const writes = [], accepted = [], errors = [], gates = []
  const done = drainSelection('low',queue,input => { writes.push(input); const gate=Promise.withResolvers(); gates.push(gate); return gate.promise },alive,v=>accepted.push(v),e=>errors.push(e.message))
  queue.current='medium'; queue.current='max'; gates[0].resolve('low'); await Promise.resolve(); await new Promise(resolve=>setImmediate(resolve))
  assert.deepEqual(writes,['low','max']); gates[1].reject(Error('denied')); await done
  assert.deepEqual(accepted,['low']); assert.deepEqual(errors,['denied'])
})
function setup() {
  let plugin
  const registrations = [], commands = [], dictionaries = [], effects = [], events = new Map(), requests = []
  const sharedStore = { id: 'settings' }
  runInNewContext(source, {
    window: { __ModuleLoader__: { load(m) { plugin = m.factory(id => { assert.ok(['react','react-dom'].includes(id)); return {} }) } } },
    AbortController, console,
    fetch: async (_url, options) => {
      const input = JSON.parse(options.body); requests.push(input)
      const state = { models: [{ id: 'm', key: '["p","m"]', provider: 'p', providerName: 'P', name: 'M' }], preferences: {}, default: { provider: 'p', model: 'm' } }
      return Response.json(input.action === 'state' ? state : { current: state.default, fast: false })
    },
  })
  const ctx = {
    effect(fn) { const off = fn(); if (typeof off === 'function') effects.push(off); return off },
    provide() {}, get: () => undefined,
    locale: { register: (_ns, d) => { dictionaries.push(d); return () => {} }, bind: () => k => k },
    sessions: { subagentAddress: id => id === 'child' ? {} : undefined },
    remote: { $on: () => () => {} },
    on: (event, callback) => { events.set(event, callback); return () => events.delete(event) },
    commandUi: { register: value => { commands.push(value); return () => {} } },
    inject: (names, fn) => { if (names.includes('commandUi')) fn(ctx) },
    slots: {
      inject: (_name, fn) => { const off = fn(); if (typeof off === 'function') effects.push(off); return off },
      register: (options, component) => { registrations.push({ options, component }); return () => {} },
      entriesOfSlot: () => [{ options: { store: sharedStore } }],
    },
  }
  plugin.apply(ctx)
  return { registrations, commands, dictionaries: dictionaries[0], effects, requests, sharedStore, events }
}
test('register one models page, composer seat and official options child', () => {
  const h = setup()
  const page = h.registrations.find(r => r.options.name === 'settings.section')
  assert.equal(page.options.id, 'models')
  const composer = h.registrations.find(r => r.options.name === 'conversation.input.model')
  assert.equal(composer.options.children['conversation.input.model.options'].scope, 'session')
  assert.equal(composer.options.children['conversation.input.model.pane'].kind, 'keyed')
  assert.equal(composer.options.children['conversation.input.model.pane'].scope, 'session')
  assert.equal(composer.options.inject('child').available, false)
  assert.equal(composer.options.inject('root').available, true)
  assert.equal(h.registrations.some(r => r.options.id === 'paidax-model-center-settings-bridge'), false)
  assert.equal(h.registrations.some(r => r.options.name === 'root'), false)
  for (const off of h.effects.reverse()) off()
})
test('all visible labels have the same keys in English, Chinese and Japanese', () => {
  const h = setup(), keys = Object.keys(h.dictionaries.en).sort()
  for (const language of ['zh', 'ja']) assert.deepEqual(Object.keys(h.dictionaries[language]).sort(), keys)
  assert.doesNotMatch(source, /require\(['"]@deepseek-ai\/dsh-client/)
  assert.doesNotMatch(source, /document\.body\.(append|appendChild)|innerHTML/)
  for (const off of h.effects.reverse()) off()
})
test('/model uses the model-center operation rather than native default-writing selectModel', async () => {
  const h = setup(), command = h.commands[0]
  assert.equal(command.name, 'model')
  assert.equal(command.available({ sessionId: 'child' }), false)
  const options = await command.ui.options({ sessionId: 'root' })
  await command.ui.onSelect(options[0], { sessionId: 'root' })
  assert.deepEqual(h.requests.at(-1), { action: 'select', sessionId: 'root', provider: 'p', model: 'm', useDefault: true })
  assert.doesNotMatch(source, /remote\.session\.selectModel/)
  for (const off of h.effects.reverse()) off()
})

test('Astra UI keeps High as channel preference and uses exactly the five ordinary stops', () => {
  const { preferred, capsuleMaterial } = capsuleHelpers()
  const efforts = ['low','medium','high','xhigh','max'].map(id=>({id,name:id}))
  const m = {provider:'paidax-chatgpt',reasoning:{efforts,defaultEffort:'medium'}}
  assert.equal(preferred(m,{}).effort,'high')
  assert.equal(preferred(m,{effort:'max'}).effort,'max')
  assert.equal(preferred(m,{effort:'low'}).effort,'low')
  for(let i=0;i<efforts.length;i++)assert.ok(capsuleMaterial(efforts,i))
  assert.match(source,/m\.reasoning\?\.efforts\.map/)
  assert.match(source,/m\.provider === 'paidax-chatgpt' && h\(CapabilityEditor/)
})
