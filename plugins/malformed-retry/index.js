import { z } from 'zod'
import Schema from '@deepseek-ai/schemastery'

export const name = 'paidax-malformed-retry'
export const inject = ['agents', 'sessionProjections']
export const Config = Schema.object({
  maxRetries: Schema.number().step(1).min(0).max(10).default(3).description('Maximum additional retries per failed step.'),
  initialDelayMs: Schema.number().step(1).min(1).max(60000).default(500).description('Initial retry delay in milliseconds.'),
})

const stateSchema = z.object({ turn: z.number().int(), step: z.number().int(), failures: z.number().int().nonnegative() })
const empty = () => ({ turn: -1, step: -1, failures: 0 })
const routes = new Set(['deepseek-account', 'deepseek-official'])

// Failed attempts already contain their terminal chunk and precede recovery dispatch.
export function fold(state, event) {
  if (event.type === 'step/start' || event.type === 'turn/end') return empty()
  if (event.type !== 'assistant/attempt') return state
  const { turn, step, stream } = event.data
  const last = stream.at(-1)
  const finish = last?.type === 'chunk' ? last.chunk : undefined
  if (finish?.type !== 'finish' || finish.reason?.kind !== 'error' || finish.reason.failure?.code !== 'MALFORMED_RESPONSE') return state
  return { turn, step, failures: state.turn === turn && state.step === step ? state.failures + 1 : 1 }
}

function delay(ms, signal) {
  if (signal.aborted) return Promise.resolve(false)
  return new Promise(resolve => {
    const done = value => { clearTimeout(timer); signal.removeEventListener('abort', abort); resolve(value) }
    const abort = () => done(false)
    const timer = setTimeout(() => done(true), ms)
    signal.addEventListener('abort', abort, { once: true })
  })
}

export async function apply(ctx, config = {}) {
  const maxRetries = config.maxRetries ?? 3
  const initialDelayMs = config.initialDelayMs ?? 500
  if (!Number.isInteger(maxRetries) || maxRetries < 0 || maxRetries > 10 || !Number.isInteger(initialDelayMs) || initialDelayMs < 1 || initialDelayMs > 60000) throw new Error('malformed-retry: invalid configuration')
  const ready = ctx.sessionProjections.register({ key: 'paidaxMalformedRetry', stateVersion: 1, stateSchema, init: empty, apply: fold })
  const lifetime = new AbortController()
  const active = new Set()
  const dispose = ctx.on('agent/request-error', (payload, next) => {
    const run = async () => {
      if (lifetime.signal.aborted) return
      const { agent, turn, step, provider, failure, retryPolicy, signal } = payload
      if (!routes.has(provider) || failure.code !== 'MALFORMED_RESPONSE' || !retryPolicy || retryPolicy.mode !== 'normal' || retryPolicy.retryableCodes.includes('MALFORMED_RESPONSE')) return next()
      const downstream = await next()
      if (downstream?.kind === 'retry' || signal.aborted || lifetime.signal.aborted) return downstream
      const projection = await ready
      if (signal.aborted || lifetime.signal.aborted) return
      const state = projection.stateOf(agent.session)
      if (state.turn !== turn || state.step !== step || state.failures < 1 || state.failures > maxRetries) return
      const wait = Math.min(initialDelayMs * 2 ** (state.failures - 1), 60000)
      ctx.logger.info(`malformed-retry: retry ${state.failures}/${maxRetries} for ${provider} after ${wait}ms`)
      if (await delay(wait, AbortSignal.any([signal, lifetime.signal]))) return { kind: 'retry' }
    }
    const task = run().finally(() => active.delete(task))
    active.add(task)
    return task
  })
  ctx.effect(() => async () => {
    dispose()
    lifetime.abort()
    await Promise.allSettled([...active])
  })
  await ready
}
