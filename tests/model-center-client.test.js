import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'

const source = await readFile(new URL('../plugins/model-center/client.js', import.meta.url), 'utf8')
// Registration-contract tests only: no DOM/React emulation or visual assertions.
function setup() {
  let plugin
  const registrations = [], commands = [], dictionaries = [], effects = [], events = new Map(), requests = []
  const sharedStore = { id: 'settings' }
  runInNewContext(source, {
    window: { __ModuleLoader__: { load(m) { plugin = m.factory(id => { assert.equal(id, 'react'); return {} }) } } },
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
test('register one models page, composer seat, official options child and shared settings navigation', () => {
  const h = setup()
  const page = h.registrations.find(r => r.options.name === 'settings.section')
  assert.equal(page.options.id, 'models')
  const composer = h.registrations.find(r => r.options.name === 'conversation.input.model')
  assert.equal(composer.options.children['conversation.input.model.options'].scope, 'session')
  assert.equal(composer.options.inject('child').available, false)
  assert.equal(composer.options.inject('root').available, true)
  const bridge = h.registrations.find(r => r.options.id === 'paidax-model-center-settings-bridge')
  assert.equal(bridge.options.store, h.sharedStore)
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
