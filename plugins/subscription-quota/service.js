import { randomUUID } from 'node:crypto'
import { QuotaError, readQuota } from './quota.js'

const authorizationTimeout = 5 * 60_000
const freshFor = 5 * 60_000
const openCacheFor = 30_000

function grantOf(value) {
  const headerValue = (s, max) => typeof s === 'string' && s.length <= max && /^[\x21-\x7e]+$/.test(s)
  if (value?.type !== 'oauth' || !headerValue(value.access, 32_768) ||
      !headerValue(value.refresh, 8192) || !headerValue(value.accountId, 200) ||
      !Number.isFinite(value.expires)) throw new QuotaError('reauthorize')
  return { type: 'oauth', access: value.access, refresh: value.refresh, accountId: value.accountId, expires: value.expires }
}

function storedGrant(record) {
  if (record?.kind !== 'grant' || typeof record.payload?.binding !== 'string') return null
  try { return { binding: record.payload.binding, ...grantOf(record.payload) } }
  catch { return null }
}

const recordOf = (binding, value) => ({ kind: 'grant', payload: { ...grantOf(value), binding } })
const errorCode = (error, fallback) => error instanceof QuotaError ? error.code : fallback

export function createQuotaService({ credentials, key, channelState, oauth, fetchUsage, now = Date.now }) {
  const lifetime = new AbortController()
  const listeners = new Set()
  let authorization, authorizationError, flight, disconnecting, snapshot, error, lastFailureAt = -Infinity

  function emitSnapshot() {
    if (!listeners.size || lifetime.signal.aborted) return
    void view().then(state => {
      if (lifetime.signal.aborted) return
      for (const listener of listeners) {
        try { listener(state) } catch { /* listener errors stay isolated */ }
      }
    }).catch(() => {})
  }

  async function view({ browser = false } = {}) {
    const channel = await channelState()
    const grant = storedGrant(await credentials.readRecord(key))
    const reading = channel === 'ready' && snapshot?.binding === grant?.binding ? snapshot?.reading : undefined
    const readError = error && (error.binding == null || error.binding === grant?.binding) ? error.code : null
    const problem = (browser && authorizationError) || readError
    return {
      channel,
      connected: Boolean(grant),
      ...(browser ? {
        authorizing: Boolean(authorization), authorizationUrl: authorization?.url ?? null,
        needsAuthorization: !grant || readError === 'reauthorize',
      } : {}),
      reading: reading ?? null,
      stale: Boolean(reading && (problem || now() - reading.observedAt >= freshFor || reading.windows.some(w => w.resetsAt != null && now() >= w.resetsAt))),
      error: problem,
    }
  }

  function beginAuthorization() {
    if (authorization || disconnecting) return
    const controller = new AbortController()
    const signal = AbortSignal.any([controller.signal, lifetime.signal, AbortSignal.timeout(authorizationTimeout)])
    const attempt = { controller, url: null }
    authorization = attempt
    authorizationError = undefined
    attempt.work = (async () => {
      try {
        // The bundled OAuth helper otherwise honors an environment override for its bind address.
        if (process.env.PI_OAUTH_CALLBACK_HOST && process.env.PI_OAUTH_CALLBACK_HOST !== '127.0.0.1') throw new QuotaError('authorizationFailed')
        const value = await oauth.login({
          signal,
          notify(event) {
            if (event.type !== 'auth_url' || signal.aborted) return
            const url = new URL(event.url)
            if (url.origin !== 'https://auth.openai.com' || url.pathname !== '/oauth/authorize') throw new QuotaError('authorizationFailed')
            attempt.url = url.href
          },
          prompt(prompt) {
            if (prompt.type === 'select') return Promise.resolve('browser')
            if (prompt.type !== 'manual_code') return Promise.reject(new QuotaError('authorizationFailed'))
            // Only accept the SDK's state-checked loopback callback. Never collect pasted codes.
            const stop = AbortSignal.any([signal, prompt.signal ?? signal])
            return new Promise((_, reject) => {
              const abort = () => reject(new QuotaError('authorizationFailed'))
              if (stop.aborted) abort()
              else stop.addEventListener('abort', abort, { once: true })
            })
          },
        }, { agentName: 'DeepSeek Harness' })
        signal.throwIfAborted()
        if (await channelState() !== 'ready') throw new QuotaError('channelRequired')
        await credentials.modifyRecord(key, () => {
          signal.throwIfAborted()
          return recordOf(randomUUID(), value)
        })
        snapshot = undefined
        error = undefined
      } catch (cause) {
        if (!controller.signal.aborted && !lifetime.signal.aborted) authorizationError = errorCode(cause, 'authorizationFailed')
      } finally {
        if (authorization === attempt) authorization = undefined
      }
    })()
  }

  async function refresh(force = false) {
    lifetime.signal.throwIfAborted()
    if (flight) { await flight.work; return }
    if (authorization || disconnecting) return
    const controller = new AbortController()
    const signal = AbortSignal.any([controller.signal, lifetime.signal, AbortSignal.timeout(15_000)])
    const attempt = { controller }
    flight = attempt
    attempt.work = (async () => {
      let binding
      try {
        if (await channelState() !== 'ready') return
        let grant = storedGrant(await credentials.readRecord(key))
        if (!grant) return
        binding = grant.binding
        if (error?.code === 'throttled' && error.binding === binding && now() - lastFailureAt < openCacheFor) return
        if (!force && snapshot?.binding === binding && !error && now() - snapshot.reading.observedAt < openCacheFor &&
            snapshot.reading.windows.every(w => w.resetsAt == null || now() < w.resetsAt)) return
        if (error?.code === 'reauthorize' && error.binding === binding) return
        if (grant.expires <= now() + 60_000) {
          const updated = await credentials.modifyRecord(key, async current => {
            signal.throwIfAborted()
            const latest = storedGrant(current)
            if (latest?.binding !== binding || latest.expires > now() + 60_000) return undefined
            // The SDK includes upstream response text in failures. Recognize a
            // terminal OAuth code locally without exposing that response to callers.
            let renewed
            try { renewed = await oauth.refresh(latest, signal) }
            catch (cause) {
              if (signal.aborted) throw cause
              const detail = /^OpenAI Codex token refresh failed \((?:400|401)\): ([\s\S]{1,8192})$/.exec(cause?.message ?? '')?.[1]
              let code
              try { const value = detail && JSON.parse(detail).error; code = value?.code ?? value }
              catch { /* an unreadable response is a temporary failure */ }
              if (['invalid_grant', 'invalid_refresh_token', 'refresh_token_expired', 'refresh_token_reused', 'refresh_token_invalidated'].includes(code)) throw new QuotaError('reauthorize')
              throw cause
            }
            const next = grantOf(renewed)
            if (next.accountId !== latest.accountId) throw new QuotaError('reauthorize')
            return recordOf(binding, next)
          })
          grant = storedGrant(updated) ?? storedGrant(await credentials.readRecord(key))
          if (grant?.binding !== binding) return
        }
        signal.throwIfAborted()
        const reading = await readQuota(grant, signal, fetchUsage, now)
        const stillCurrent = storedGrant(await credentials.readRecord(key))?.binding === binding
        if (signal.aborted || !stillCurrent) return
        snapshot = { binding, reading }
        error = undefined
        authorizationError = undefined
        emitSnapshot()
      } catch (cause) {
        if (!controller.signal.aborted && !lifetime.signal.aborted) {
          error = { code: errorCode(cause, 'unavailable'), binding }
          lastFailureAt = now()
        }
      } finally {
        if (flight === attempt) flight = undefined
      }
    })()
    await attempt.work
  }

  async function cancelAuthorization() {
    const attempt = authorization
    attempt?.controller.abort()
    await attempt?.work
  }

  function disconnect() {
    if (disconnecting) return disconnecting
    disconnecting = (async () => {
      const current = flight
      current?.controller.abort()
      await cancelAuthorization()
      await current?.work
      await credentials.deleteRecord(key)
      snapshot = undefined
      error = undefined
      authorizationError = undefined
      emitSnapshot()
    })().finally(() => { disconnecting = undefined })
    return disconnecting
  }

  async function operate(action, { browser = false } = {}) {
    lifetime.signal.throwIfAborted()
    if (action === 'refresh' || action === 'open') await refresh(action === 'refresh')
    else if (browser && action === 'authorize') {
      if (await channelState() !== 'ready') throw new QuotaError('channelRequired')
      lifetime.signal.throwIfAborted()
      if (!flight) beginAuthorization()
    } else if (browser && action === 'cancel') await cancelAuthorization()
    else if (browser && action === 'disconnect') await disconnect()
    else if (action !== 'state') throw new QuotaError('invalidAction')
    return view({ browser })
  }

  function subscribe(listener) {
    if (typeof listener !== 'function' || lifetime.signal.aborted) return () => {}
    listeners.add(listener)
    return () => listeners.delete(listener)
  }

  async function close() {
    lifetime.abort()
    listeners.clear()
    await Promise.allSettled([authorization?.work, flight?.work, disconnecting])
    snapshot = undefined
  }

  return { operate, subscribe, close }
}
