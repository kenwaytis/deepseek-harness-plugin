import test from 'node:test'
import assert from 'node:assert/strict'
import { apply, fold } from '../plugins/malformed-retry/index.js'

const attempt = (code = 'MALFORMED_RESPONSE', turn = 1, step = 1) => ({ type: 'assistant/attempt', data: { turn, step, stream: [{ type: 'chunk', time: 1, chunk: { type: 'finish', reason: { kind: 'error', failure: { code } } } }] } })
const policy = { mode: 'normal', retryableCodes: ['SERVER'] }
async function fixture(config = { initialDelayMs: 1 }) {
  let state, listener, cleanup, removed = false
  const ctx = {
    sessionProjections: { register(def) { state = def.init(); ctx.feed = e => { state = def.apply(state, e) }; return Promise.resolve({ stateOf: () => state }) } },
    on(name, fn) { assert.equal(name, 'agent/request-error'); listener = fn; return () => { removed = true } },
    effect(fn) { cleanup = fn() }, logger: { info() {} },
  }
  await apply(ctx, config)
  const signal = new AbortController()
  const payload = { agent: { session: {} }, turn: 1, step: 1, provider: 'deepseek-account', failure: { code: 'MALFORMED_RESPONSE' }, retryPolicy: policy, signal: signal.signal }
  return { ctx, signal, payload, run: (p = payload, next = async () => undefined) => listener(p, next), close: () => cleanup(), removed: () => removed }
}

test('projection counts terminal malformed attempts and resets at boundaries', () => {
  let state = { turn: -1, step: -1, failures: 0 }
  state = fold(state, attempt())
  state = fold(state, attempt('SERVER'))
  state = fold(state, attempt())
  assert.equal(state.failures, 2)
  state = fold(state, { type: 'step/start' })
  assert.equal(state.failures, 0)
  assert.equal(fold(state, attempt('MALFORMED_RESPONSE', 2, 3)).step, 3)
})

test('retries three times and leaves fourth failure terminal for both routes', async () => {
  for (const provider of ['deepseek-account', 'deepseek-official']) {
    const f = await fixture()
    f.payload.provider = provider
    for (let i = 1; i <= 4; i++) {
      f.ctx.feed(attempt())
      assert.deepEqual(await f.run(), i <= 3 ? { kind: 'retry' } : undefined)
    }
    await f.close()
  }
})

test('delegates covered policies, other routes and failures', async () => {
  const f = await fixture(); f.ctx.feed(attempt())
  let calls = 0; const next = async () => { calls++; return { kind: 'retry' } }
  for (const change of [
    { provider: 'other' }, { failure: { code: 'SERVER' } }, { retryPolicy: undefined },
    { retryPolicy: { mode: 'always' } }, { retryPolicy: { mode: 'normal', retryableCodes: ['MALFORMED_RESPONSE'] } },
  ]) assert.deepEqual(await f.run({ ...f.payload, ...change }, next), { kind: 'retry' })
  assert.equal(calls, 5)
  assert.deepEqual(await f.run(f.payload, next), { kind: 'retry' })
  await f.close()
})

test('cancels backoff on turn cancellation or disposal', async () => {
  for (const disposal of [false, true]) {
    const f = await fixture({ initialDelayMs: 60000 }); f.ctx.feed(attempt())
    const task = f.run(); await new Promise(resolve => setImmediate(resolve))
    if (disposal) await f.close(); else f.signal.abort()
    assert.equal(await task, undefined)
    if (!disposal) await f.close()
    assert.equal(f.removed(), true)
  }
})

test('missing evidence, zero budget and downstream retry do not add retries', async () => {
  const f = await fixture({ initialDelayMs: 1, maxRetries: 0 })
  assert.equal(await f.run(), undefined)
  f.ctx.feed(attempt()); assert.equal(await f.run(), undefined)
  assert.deepEqual(await f.run(f.payload, async () => ({ kind: 'retry' })), { kind: 'retry' })
  await f.close()
})
