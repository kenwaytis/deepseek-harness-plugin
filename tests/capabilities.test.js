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

test('Astra subscription fallback never adopts API context or unsupported modalities', async () => {
  const { model, view } = capabilities('gpt-6.3-astra')
  assert.equal(model.contextWindow, 272000)
  assert.equal(model.maxTokens, 128000)
  assert.equal(view.maxContextWindow, 872000)
  assert.equal(view.defaultEffort, 'low')
  assert.deepEqual(view.efforts, efforts)
  assert.deepEqual(model.input, ['text', 'image'])
  const p = subscription({}, () => false)
  p.build([{ id: 'gpt-6.3-astra', name: 'GPT-6.3 Astra' }])
  const info = await p.adapter.resolveModel(route, 'gpt-6.3-astra')
  assert.equal(info.reasoning.defaultEffort, 'low')
  assert.equal(info.defaultMaxTokens, undefined, 'output capability is not a configured request cap')
})

test('account capabilities win per field, user overrides remain reversible and modes never become efforts', () => {
  const metadata = {
    context_window: 300000, max_context_window: 872000, max_output_tokens: 64000,
    default_reasoning_level: 'medium', input_modalities: ['text', 'image', 'audio', 'video'],
    supported_reasoning_levels: [...efforts, 'ultra', 'persistent'].map(effort => ({ effort })),
    service_tiers: [], supports_parallel_tool_calls: false,
  }
  const resolve = override => capabilities('gpt-6.3-astra', override, metadata)
  assert.equal(resolve().view.source, 'account')
  assert.equal(resolve().view.defaultEffort, 'medium')
  assert.equal(resolve().model.contextWindow, 300000)
  assert.equal(resolve().model.maxTokens, 64000)
  assert.equal(resolve().model.supportsParallelToolCalls, false)
  assert.equal(resolve().view.supportsFast, false)
  assert.deepEqual(resolve().view.efforts, efforts)
  assert.deepEqual(resolve().model.input, ['text', 'image'])
  const custom = resolve({ contextWindow: 800000, efforts: ['high', 'max'] })
  assert.equal(custom.model.contextWindow, 800000)
  assert.equal(custom.view.defaultEffort, 'high')
  assert.deepEqual(custom.view.choices, efforts)
  assert.deepEqual(resolve().view.efforts, efforts)
  assert.equal(capabilities('gpt-4.1').model.reasoning, false)
  assert.equal(capabilities('gpt-6.3-astra', {}, { default_reasoning_level: 'persistent' }).view.defaultEffort, undefined)
})
