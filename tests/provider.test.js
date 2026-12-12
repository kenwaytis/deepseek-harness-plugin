import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import attachmentPackage from '@deepseek-ai/dsh-attachment-local/package.json' with { type: 'json' }
import { readRequestImageFile } from '@deepseek-ai/dsh-attachment-local'
import { subscription, route, catalogVersion } from '../plugins/chatgpt/provider.js'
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
    if (r.url === `https://api.openai.com/v1/models?client_version=${catalogVersion}`)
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

test('Astra discovery retains safe capability fields, filters modes and respects visibility and empty catalogs', async t => {
  const p = subscription(fakeContext(), () => false)
  const entry = { slug: 'gpt-6.3-astra', display_name: 'GPT-6.3 Astra', visibility: 'list',
    context_window: 272000, max_context_window: 872000, default_reasoning_level: 'medium',
    supported_reasoning_levels: ['low','medium','high','xhigh','max','ultra','persistent'].map(effort=>({effort})),
    input_modalities: ['text','image','audio'], model_messages: { instructions_template: 'must not cache' },
  }
  let models = [entry, { ...entry, slug: 'hidden', visibility: 'hide' }]
  t.mock.method(globalThis, 'fetch', async (input, init) => {
    assert.equal(new URL(input).searchParams.get('client_version'), catalogVersion)
    assert.equal(init.cache, 'no-store')
    return Response.json({ models })
  })
  const rows = await p.discover()
  assert.deepEqual(rows.map(x=>x.id), ['gpt-6.3-astra'])
  assert.deepEqual(rows[0].metadata.supported_reasoning_levels.map(x=>x.effort), ['low','medium','high','xhigh','max'])
  assert.ok(!JSON.stringify(rows).includes('must not cache'))
  p.build(rows)
  assert.equal((await p.adapter.resolveModel(route, rows[0].id)).reasoning.defaultEffort, 'medium')
  models = []
  assert.deepEqual(await p.discover(), [])
  models = [entry, entry]
  await assert.rejects(p.discover(), /重复/)
})

test('all five Astra efforts cross the adapter into exact wire values in Standard/Fast and auxiliary streams', async t => {
  const id = 'gpt-6.3-astra', efforts = ['low','medium','high','xhigh','max']
  const p = subscription(fakeContext(), () => true, () => undefined, options => options.sessionId === 'fast')
  p.build([{ id, name: 'Astra', metadata: { default_reasoning_level: 'medium', supports_parallel_tool_calls: true } }])
  const prepared = await p.adapter.prepareCall(route, id), bodies = []
  t.mock.method(globalThis, 'fetch', async (input, init) => { bodies.push(await new Request(input, init).json()); return response() })
  await Promise.all(efforts.flatMap(reasoningEffort => ['standard','fast'].map(sessionId =>
    Array.fromAsync(prepared.stream({ provider: route, model: id, reasoningEffort, sessionId, messages: [], tools: [] })))))
  for (const effort of efforts) {
    const matching = bodies.filter(x=>x.reasoning.effort===effort)
    assert.equal(matching.length, 2)
    assert.deepEqual(matching.map(x=>x.service_tier).sort(), ['priority', undefined])
  }
  assert.ok(bodies.every(x=>x.parallel_tool_calls===true && x.store===false && x.stream===true))
  for (const reasoningEffort of ['ultra','persistent','disabled']) {
    await assert.rejects(Array.fromAsync(prepared.stream({ provider: route, model: id, reasoningEffort, messages: [] })), /does not support reasoning/)
  }
  await Array.fromAsync(p.adapter.stream({ provider: route, model: id, sessionId:'fast', purpose:'session-title', messages:[] }))
  assert.equal(bodies.at(-1).service_tier, undefined)
  assert.equal(bodies.at(-1).reasoning.effort, 'medium')
})

test('prepared capabilities stay pinned during refresh and Fast awaits; explicit no-Fast catalog is honored', async t => {
  const id = 'gpt-6.3-astra', gate = Promise.withResolvers()
  const p = subscription(fakeContext(), () => true, () => undefined, () => gate.promise)
  p.build([{id,name:'Astra',metadata:{default_reasoning_level:'low'}}])
  const prepared = await p.adapter.prepareCall(route,id)
  const task = Array.fromAsync(prepared.stream({provider:route,model:id,messages:[]}))
  const bodies = []
  t.mock.method(globalThis,'fetch',async(input,init)=>{bodies.push(await new Request(input,init).json());return response()})
  p.build([{id,name:'Astra',metadata:{default_reasoning_level:'high', service_tiers:[]}}])
  gate.resolve(true)
  await task
  assert.equal(bodies[0].reasoning.effort,'low')
  assert.equal(bodies[0].service_tier,'priority')
  await Array.fromAsync(p.adapter.stream({provider:route,model:id,messages:[]}))
  assert.equal(bodies[1].reasoning.effort,'high')
  assert.equal(bodies[1].service_tier,undefined)
})

test('Astra streams tool calls and replays multi-turn history while effort changes stay exact', async t => {
  const id='gpt-6.3-astra', p=subscription(fakeContext(),()=>false)
  p.build([{id,name:'Astra'}])
  const bodies=[]
  const item={type:'function_call',id:'fc_probe',call_id:'call_probe',name:'probe',arguments:'{"value":1}'}
  t.mock.method(globalThis,'fetch',async(input,init)=>{
    bodies.push(await new Request(input,init).json())
    if(bodies.length>1)return response()
    return sse([
      {type:'response.created',response:{id:'resp_tool'}},
      {type:'response.output_item.added',output_index:0,item:{...item,arguments:''}},
      {type:'response.function_call_arguments.delta',output_index:0,delta:item.arguments},
      {type:'response.output_item.done',output_index:0,item},
      {type:'response.completed',response:{id:'resp_tool',status:'completed',output:[item],usage:{input_tokens:10,output_tokens:3,total_tokens:13}}},
    ])
  })
  const messages=[{role:'user',content:[{type:'text',text:'Use probe then explain.'}]}]
  const tools=[{name:'probe',description:'Probe',parameters:{type:'object',properties:{value:{type:'number'}},required:['value'],additionalProperties:false}}]
  const first=await Array.fromAsync(p.adapter.stream({provider:route,model:id,messages,tools,reasoningEffort:'low',sessionId:'history'}))
  assert.equal(first.at(-1).reason.kind,'tool-calls')
  const block=first.find(x=>x.type==='block-end').block
  assert.equal(block.name,'probe')
  messages.push({id:'assistant-1',role:'assistant',source:{kind:'model',provider:route,model:id,replayState:first.at(-1).replayState},content:[block]},
    {id:'tool-1',role:'tool',toolCallId:block.id,source:{kind:'tool',callId:block.id},content:[{type:'text',text:'{"value":2}'}]})
  const second=await Array.fromAsync(p.adapter.stream({provider:route,model:id,messages,tools,reasoningEffort:'max',sessionId:'history'}))
  assert.equal(second.at(-1).reason.kind,'stop')
  assert.ok(bodies[1].input.some(x=>x.type==='function_call_output'&&x.output.includes('value')))
  assert.equal(bodies[1].reasoning.effort,'max')
  assert.equal(bodies[0].prompt_cache_key,bodies[1].prompt_cache_key)
  assert.equal(bodies[1].input.some(x=>x.type==='configuration_update'),false,'direct ChatGPT OAuth uses top-level effort')
})

test('cancelled subscription stream terminates without retry or API-key fallback', async t => {
  const p=subscription(fakeContext(),()=>false)
  p.build([{id:'gpt-6.3-astra',name:'Astra'}])
  const controller=new AbortController()
  t.mock.method(globalThis,'fetch',async(_input,init)=>{
    controller.abort()
    init.signal.throwIfAborted()
  })
  const chunks=await Array.fromAsync(p.adapter.stream({provider:route,model:'gpt-6.3-astra',messages:[],signal:controller.signal}))
  assert.ok(chunks.at(-1)?.reason, 'adapter emits a terminal result on cancellation')
})
