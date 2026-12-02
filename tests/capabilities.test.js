import test from 'node:test'
import assert from 'node:assert/strict'
import { capabilities } from '../plugins/chatgpt/capabilities.js'
import { route, subscription } from '../plugins/chatgpt/provider.js'
const efforts = ['low', 'medium', 'high', 'xhigh', 'max']
test('both 6.2 models retain real catalog vision, context, output and the five selectable efforts', () => {
  for (const id of ['gpt-6.2-sol', 'gpt-6.2-astra']) {
    const { model, view } = capabilities(id)
    assert.equal(view.source, 'catalog')
    assert.equal(model.contextWindow, 272000)
    assert.equal(model.maxTokens, 128000)
    assert.deepEqual(model.input, ['text', 'image'])
    assert.deepEqual(view.efforts, efforts)
  }
})
test('an unlisted model gets the personal preset; overrides are independent, local and reversible', async () => {
  const future = 'gpt-next',
    other = 'gpt-6.2-astra',
    rows = [future, other].map((id) => ({ id, name: id })),
    overrides = new Map()
  const p = subscription(
    {},
    () => false,
    (id) => overrides.get(id),
  )
  const info = (id) => p.adapter.resolveModel(route, id)
  p.build(rows)
  assert.equal(capabilities(future).view.source, 'preset')
  assert.deepEqual(
    (await info(future)).reasoning.efforts.map((e) => e.id),
    efforts,
  )
  overrides.set(future, { contextWindow: 1050000 })
  p.build(rows)
  assert.deepEqual(
    (await info(future)).reasoning.efforts.map((e) => e.id),
    efforts,
  )
  overrides.set(future, { contextWindow: 1050000, efforts: ['low', 'high'] })
  p.build(rows)
  assert.deepEqual(
    (await info(future)).reasoning.efforts.map((e) => e.id),
    ['low', 'high'],
  )
  assert.equal((await info(future)).context.contextWindow, 1050000)
  assert.equal((await info(other)).context.contextWindow, 272000)
  overrides.clear()
  p.build(rows)
  assert.equal((await info(future)).context.contextWindow, 272000)
})
