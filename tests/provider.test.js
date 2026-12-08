import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import attachmentPackage from '@deepseek-ai/dsh-attachment-local/package.json' with { type: 'json' }
import { readRequestImageFile } from '@deepseek-ai/dsh-attachment-local'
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
function sse(events) {
  return new Response(
    events.map((v) => `data: ${JSON.stringify(v)}\n\n`).join(''),
    { headers: { 'content-type': 'text/event-stream' } },
  )
}
function response() {
  const item = {
    type: 'message',
    id: 'm',
    role: 'assistant',
    content: [{ type: 'output_text', text: 'ok', annotations: [] }],
  }
  return sse([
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
  ])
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
test('a pasted PNG respects the installed attachment byte budget and reaches the Responses payload', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'chatgpt-image-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII='
  const data = Buffer.from(png, 'base64')
  const attachment = {
    attachmentId: `sha256:${createHash('sha256').update(data).digest('hex')}`,
    mediaType: 'image/png', bytes: data.length, width: 1, height: 1,
  }
  const ctx = fakeContext()
  ctx.get = (name) => name === 'attachments' ? {
    readImageRequest: (ref, target, signal) => {
      if (attachmentPackage.version === '0.2.2-rc.5') {
        assert.equal(target.maxBytes, 786432)
        return readRequestImageFile(root, { ref, data }, target, signal)
      }
      assert.equal(target.maxImageBytes, 786432)
      assert.equal(target.imageTargetBytes, target.maxImageBytes)
      return readRequestImageFile(root, { ref, data }, target, { minShrinkFactor: 1.1, byteHeadroom: 0.95 }, signal)
    },
    imageHostPath: () => undefined,
  } : undefined
  const p = subscription(ctx, () => false)
  p.build([row])
  let body
  t.mock.method(globalThis, 'fetch', async (input, init) => {
    body = await new Request(input, init).json()
    return response()
  })
  const chunks = await Array.fromAsync(p.adapter.stream({
    provider: route, model: row.id,
    messages: [{ role: 'user', content: [{ type: 'image', attachment }] }],
  }))
  assert.notEqual(chunks.at(-1)?.reason?.kind, 'error', JSON.stringify(chunks.at(-1)))
  const image = body.input.flatMap(m => m.content).find(b => b.type === 'input_image')
  assert.equal(image?.image_url, `data:image/png;base64,${png}`)
})
test('only the explicit overload becomes SERVER; streaming alone does not retry', async (t) => {
  const p = subscription(fakeContext(), () => false)
  p.build([row])
  const request = { provider: route, model: row.id, messages: [], tools: [] }
  const overload = 'Our servers are currently overloaded. Please try again later.'
  let event
  const fetch = t.mock.method(globalThis, 'fetch', async (input, init) => {
    assert.equal(
      new Request(input, init).url,
      'https://api.openai.com/v1/responses',
    )
    return sse([event])
  })
  for (const [message, code, type] of [
    [overload, 'SERVER', 'response.failed'],
    [overload, 'SERVER', 'error'],
    ['An unclassified service error.', 'PI_AI_ERROR', 'response.failed'],
    ['Invalid request.', 'INVALID_REQUEST', 'response.failed'],
  ]) {
    const error = { code: 'server_error', message }
    event = type === 'error'
      ? { type, ...error }
      : { type, response: { status: 'failed', error } }
    const prepared = await p.adapter.prepareCall(route, row.id)
    for (const stream of [p.adapter.stream(request), prepared.stream(request)]) {
      const requestsBefore = fetch.mock.callCount()
      const chunks = await Array.fromAsync(stream)
      assert.deepEqual(chunks.at(-1)?.reason, {
        kind: 'error',
        failure: {
          code,
          message: `${type === 'error' ? 'Error Code ' : ''}server_error: ${message}`,
        },
      })
      assert.equal(fetch.mock.callCount() - requestsBefore, 1)
    }
  }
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

test('prepared and direct concurrent requests capture session Fast independently; titles never inherit it', async (t) => {
  const requests = []
  const fast = new Map([['fast-session', true], ['slow-session', false]])
  const p = subscription(fakeContext(), () => true, () => undefined,
    async options => !options.purpose && fast.get(options.sessionId) === true)
  p.build([row])
  const prepared = await p.adapter.prepareCall(route, row.id)
  t.mock.method(globalThis, 'fetch', async (input, init) => {
    const body = await new Request(input, init).json()
    requests.push(body)
    await new Promise(resolve => setImmediate(resolve))
    return response()
  })
  const request = (sessionId, text, purpose) => ({ provider: route, model: row.id, sessionId,
    ...(purpose ? { purpose } : {}),
    messages: [{ role: 'user', content: [{ type: 'text', text }] }], tools: [],
  })
  await Promise.all([
    Array.fromAsync(prepared.stream(request('fast-session', 'fast'))),
    Array.fromAsync(p.adapter.stream(request('slow-session', 'slow'))),
    Array.fromAsync(prepared.stream(request('fast-session', 'title', 'session-title'))),
  ])
  const tier = text => requests.find(body => JSON.stringify(body.input).includes(`"${text}"`))?.service_tier
  assert.equal(requests.length, 3)
  assert.equal(tier('fast'), 'priority')
  assert.equal(tier('slow'), undefined)
  assert.equal(tier('title'), undefined)
})

test('settled ChatGPT requests emit session Fast telemetry and auxiliary purposes without leaking tokens', async (t) => {
  const emitted = []
  const ctx = {
    ...fakeContext(),
    emit(name, payload) {
      if (name === 'paidax-chatgpt/usage') emitted.push(payload)
    },
  }
  const fast = new Map([['fast-session', true], ['slow-session', false]])
  const p = subscription(ctx, () => true, () => undefined,
    async options => !options.purpose && fast.get(options.sessionId) === true)
  p.build([row])
  const prepared = await p.adapter.prepareCall(route, row.id)
  t.mock.method(globalThis, 'fetch', async () => response())
  const request = (sessionId, purpose) => ({
    provider: route, model: row.id, sessionId, ...(purpose ? { purpose } : {}),
    messages: [], tools: [],
  })
  await Promise.all([
    Array.fromAsync(prepared.stream(request('fast-session'))),
    Array.fromAsync(p.adapter.stream(request('slow-session'))),
    Array.fromAsync(prepared.stream(request('fast-session', 'session-title'))),
  ])
  assert.equal(emitted.length, 3)
  assert.deepEqual(
    emitted.map(({ sessionId, model, purpose, fast: isFast, usage }) => ({ sessionId, model, purpose, fast: isFast, usage }))
      .sort((a, b) => `${a.sessionId}:${a.purpose}`.localeCompare(`${b.sessionId}:${b.purpose}`)),
    [
      { sessionId: 'fast-session', model: row.id, purpose: null, fast: true, usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheWriteTokens: 0 } },
      { sessionId: 'fast-session', model: row.id, purpose: 'session-title', fast: false, usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheWriteTokens: 0 } },
      { sessionId: 'slow-session', model: row.id, purpose: null, fast: false, usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheWriteTokens: 0 } },
    ],
  )
})
