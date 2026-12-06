import test from 'node:test'
import assert from 'node:assert/strict'
import { apply } from '../plugins/model-center/title.js'

function fixture(policy = { effort: 'lowest' }) {
  let provider, requestOptions
  const records = []
  const info = { reasoning: { efforts: [{ id: 'low' }, { id: 'high' }], defaultEffort: 'high' } }
  const ctx = {
    paidaxModelCenter: { titlePolicy: () => policy },
    sessionTitle: { register: value => { provider = value } },
    llm: { prepareCall: async (config, signal, configure) => {
      const prepared = { ...config, ...configure(config, info) }
      return { config: prepared, async *stream(options) {
        requestOptions = options
        yield { type: 'block-start', index: 0, blockType: 'text' }
        yield { type: 'text-delta', index: 0, text: '统一模型管理' }
        yield { type: 'block-end', index: 0, block: { type: 'text', text: '统一模型管理' } }
        yield { type: 'finish', reason: { kind: 'stop' } }
      } }
    } },
  }
  apply(ctx)
  const request = { session: { id: 's', append: (type, data) => records.push({ type, data }) }, route: { provider: 'deepseek-official', model: 'main' },
    messages: [{ seq: 1, text: '帮我设计统一模型管理' }], signal: AbortSignal.timeout(10000), currentTitle: undefined }
  return { provider, request, records, options: () => requestOptions }
}
test('title provider uses the official executor and records exact independent route and reasoning', async () => {
  const f = fixture({ provider: 'paidax-chatgpt', model: 'title', effort: 'high' })
  const result = await f.provider.generate(f.request)
  assert.equal(f.provider.automatic, 'first-prompt')
  assert.equal(result.title, '统一模型管理')
  assert.deepEqual(result.model, { provider: 'paidax-chatgpt', model: 'title' })
  assert.equal(f.options().purpose, 'session-title')
  assert.equal(f.options().reasoningEffort, 'high')
  assert.equal(f.options().sessionId, 's')
  assert.equal(f.records[0].type, 'session/title-llm-request')
  assert.equal(f.records[0].data.reasoningEffort, 'high')
})
test('default title policy follows the logged route, chooses lowest and respects cancellation', async () => {
  const f = fixture()
  await f.provider.generate(f.request)
  assert.equal(f.options().model, 'main')
  assert.equal(f.options().reasoningEffort, 'low')
  const controller = new AbortController(); controller.abort()
  await assert.rejects(f.provider.generate({ ...f.request, signal: controller.signal }))
  assert.equal(f.records.length, 1)
})
