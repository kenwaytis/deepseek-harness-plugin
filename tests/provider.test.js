import test from 'node:test'
import assert from 'node:assert/strict'
import { subscription, route } from '../plugins/chatgpt/provider.js'
const row = { id: 'gpt-4.1', name: 'Account GPT' }
function fakeContext(hasGrant = true) {
  const map = new Map()
  return {
    credentials: {
      async readRecord(key) {
        assert.match(String(key), /^paidax-chatgpt\//)
        return map.has(key)
          ? map.get(key)
          : hasGrant
            ? {
                kind: 'grant',
                payload: {
                  type: 'oauth',
                  access: 'subscription-test',
                  refresh: 'no-refresh-needed',
                  expires: Date.now() + 3600000,
                  clientId: 'test',
                },
              }
            : undefined
      },
      async deleteRecord(k) {
        map.set(k, undefined)
      },
    },
  }
}
function response() {
  const item = {
    type: 'message',
    id: 'm',
    role: 'assistant',
    content: [{ type: 'output_text', text: 'ok', annotations: [] }],
  }
  return new Response(
    [
      { type: 'response.created', response: { id: 'r' } },
      { type: 'response.output_item.added', output_index: 0, item },
      { type: 'response.output_item.done', output_index: 0, item },
      {
        type: 'response.completed',
        response: {
          id: 'r',
          status: 'completed',
          output: [item],
          usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 },
        },
      },
    ]
      .map((v) => `data: ${JSON.stringify(v)}\n\n`)
      .join(''),
    { headers: { 'content-type': 'text/event-stream' } },
  )
}
test('account discovery and Responses stay subscription-only; Fast is an outbound field, not a second model', async (t) => {
  let fast = false
  const p = subscription(fakeContext(), (id) => id === row.id && fast)
  const requests = []
  t.mock.method(globalThis, 'fetch', async (input, init) => {
    const r = new Request(input, init)
    assert.equal(r.headers.get('authorization'), 'Bearer subscription-test')
    if (r.url === 'https://api.openai.com/v1/models')
      return Response.json({
        models: [{ slug: row.id, display_name: row.name, visibility: 'list' }],
      })
    assert.equal(r.url, 'https://api.openai.com/v1/responses')
    requests.push(await r.json())
    return response()
  })
  const rows = await p.discover()
  assert.deepEqual(rows, [row])
  p.build(rows)
  assert.equal((await p.adapter.listModels(route))[0].provider, route)
  for (fast of [false, true, false]) {
    let content = ''
    for await (const chunk of p.adapter.stream({
      provider: route,
      model: row.id,
      messages: [],
      tools: [],
    })) {
      if (chunk.type === 'error') assert.fail(JSON.stringify(chunk))
      content += JSON.stringify(chunk)
    }
    assert.ok(content.length)
    assert.equal(requests.at(-1)?.service_tier, fast ? 'priority' : undefined)
  }
  assert.equal(requests.length, 3)
  assert.ok(requests.every((b) => b.store === false && b.stream === true))
  await p.disconnect()
  assert.deepEqual(await p.adapter.listModels(route), [])
})
test('no subscription means no request even when OPENAI_API_KEY is present', async (t) => {
  const old = process.env.OPENAI_API_KEY
  process.env.OPENAI_API_KEY = 'sk-not-to-be-used'
  t.after(() => {
    if (old === undefined) delete process.env.OPENAI_API_KEY
    else process.env.OPENAI_API_KEY = old
  })
  t.mock.method(globalThis, 'fetch', () => assert.fail('unexpected network'))
  const p = subscription(fakeContext(false), () => false)
  p.build([row])
  assert.deepEqual(await p.adapter.listModels(route), [])
  await assert.rejects(async () => {
    for await (const _ of p.adapter.stream({
      provider: route,
      model: row.id,
      messages: [],
    })) {
    }
  }, /ChatGPT/)
  await assert.rejects(p.discover())
})
