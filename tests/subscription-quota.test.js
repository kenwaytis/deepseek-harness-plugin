import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'
import { apply, path, quotaKey } from '../plugins/subscription-quota/index.js'
import { parseQuota } from '../plugins/subscription-quota/quota.js'
import { createQuotaService } from '../plugins/subscription-quota/service.js'

const now = 1_796_636_000_000
const until = now / 1000 + 3600
const clientSource = () => readFile(new URL('../plugins/subscription-quota/client.js', import.meta.url), 'utf8')
const window = (used, seconds, reset_at = until) => ({ used_percent: used, limit_window_seconds: seconds, reset_at })
const payload = { rate_limit: { primary_window: window(20, 18000), secondary_window: window(3, 604800) },
  additional_rate_limits: [{ rate_limit: { primary_window: window(100, 18000) } }],
  credits: { balance: 50 }, chatpass: { windows: [window(80, 18000)] }, privateField: 'forbidden' }
const token = { type: 'oauth', access: 'quota-access', refresh: 'quota-refresh', accountId: 'workspace-key', expires: now + 3600000 }
const asRecord = (value = token, binding = 'initial') => ({ kind: 'grant', payload: { ...value, binding } })
const tick = () => new Promise(resolve => setImmediate(resolve))

function fixture(t, { record = asRecord() } = {}) {
  const key = 'quota/test', reads = [], modifies = [], deletes = [], requests = [], renew = []
  let current = record, channel = 'ready', time = now, fetcher = () => Response.json(payload), attempt, nextGrant = () => ({ ...token, access: 'next-access' })
  const credentials = {
    async readRecord(key) { reads.push(key); return current },
    async modifyRecord(key, fn) { modifies.push(key); current = (await fn(current)) ?? current; return current },
    async deleteRecord(key) { deletes.push(key); current = undefined },
  }
  const quota = createQuotaService({
    credentials, key, channelState: () => channel, now: () => time,
    oauth: {
      async refresh(value, signal) { renew.push(value); return nextGrant(signal) },
      async login(interaction) {
        attempt = Promise.withResolvers()
        const cancel = () => attempt.reject(new Error('cancelled'))
        interaction.signal.addEventListener('abort', cancel, { once: true })
        try {
          assert.equal(await interaction.prompt({ type: 'select' }), 'browser')
          interaction.notify({ type: 'auth_url', url: 'https://auth.openai.com/oauth/authorize?state=test' })
          return await attempt.promise
        } finally { interaction.signal.removeEventListener('abort', cancel) }
      },
    },
    fetchUsage(url, options) { requests.push({ url, options }); return fetcher(options) },
  })
  t.after(quota.close)
  return { quota, reads, modifies, deletes, requests, renew,
    browser: action => quota.operate(action, { browser: true }),
    setChannel: value => { channel = value }, advance: ms => { time += ms }, setFetch: value => { fetcher = value },
    renewWith: next => { nextGrant = next }, setStored: value => { current = value },
    authorize: async value => { await tick(); attempt.resolve(value); await tick() },
    get stored() { return current },
  }
}

test('normalize only returned plan windows; distinguish zero, absence and invalid values', () => {
  assert.deepEqual(parseQuota(payload, now), { observedAt: now, windows: [
    { seconds: 18000, remaining: 80, resetsAt: until * 1000 },
    { seconds: 604800, remaining: 97, resetsAt: until * 1000 },
  ] })
  assert.deepEqual(parseQuota({ rate_limit: { secondary_window: window(100, 604800, null) } }, now).windows,
    [{ seconds: 604800, remaining: 0, resetsAt: null }])
  for (const value of [{}, { rate_limit: {} }, ...[101, -1, '20', null].map(used => ({ rate_limit: { primary_window: window(used, 18000) } })),
    { rate_limit: { primary_window: window(20, 18000, until * 1000) } }]) {
    assert.throws(() => parseQuota(value), { code: 'unavailable' })
  }
})

test('read-only Host request uses its own grant and releases a safe projection', async t => {
  const f = fixture(t)
  const status = await f.browser('state')
  assert.equal(status.connected, true)
  assert.equal(status.reading, null)
  assert.equal(f.requests.length, 0)
  const result = await f.browser('open')
  assert.equal(result.reading.windows[0].remaining, 80)
  assert.equal(f.requests.length, 1)
  const { url, options } = f.requests[0]
  assert.equal(url, 'https://chatgpt.com/backend-api/wham/usage')
  assert.equal(options.method, 'GET')
  assert.equal(options.redirect, 'error')
  assert.equal(options.headers.authorization, 'Bearer quota-access')
  assert.equal(options.headers['chatgpt-account-id'], 'workspace-key')
  assert.deepEqual(f.modifies, [])
  assert.deepEqual(f.reads, f.reads.map(() => 'quota/test'))
  assert.doesNotMatch(JSON.stringify(result), /quota-access|quota-refresh|workspace-key|forbidden|chatpass|credits/)
  await f.browser('open')
  assert.equal(f.requests.length, 1)
  await f.browser('refresh')
  assert.equal(f.requests.length, 2)
  f.setChannel('disconnected')
  assert.equal((await f.browser('refresh')).reading, null)
  assert.equal(f.requests.length, 2)
})

test('share one refresh across callers; network failures and elapsed windows mark old data stale', async t => {
  const f = fixture(t)
  const pending = Promise.withResolvers()
  f.setFetch(() => pending.promise)
  const first = f.browser('open'), second = f.quota.operate('refresh')
  await tick()
  assert.equal(f.requests.length, 1)
  pending.resolve(Response.json(payload))
  assert.deepEqual((await first).reading, (await second).reading)
  f.advance(300000)
  assert.equal((await f.browser('state')).stale, true)
  f.setFetch(() => { throw new Error('private upstream debug data') })
  const failed = await f.browser('refresh')
  assert.equal(failed.error, 'unavailable')
  assert.equal(failed.stale, true)
  assert.equal(failed.reading.windows[0].remaining, 80)
  assert.doesNotMatch(JSON.stringify(failed), /private upstream debug data/)
  f.setStored(asRecord(token, 'different-binding'))
  assert.equal((await f.browser('state')).reading, null)
})

test('honor a short cooldown on 429; require reauthorization on terminal 401', async t => {
  const f = fixture(t)
  f.setFetch(() => new Response('raw details', { status: 429 }))
  assert.equal((await f.browser('refresh')).error, 'throttled')
  await f.browser('refresh')
  assert.equal(f.requests.length, 1)
  f.advance(30_000)
  f.setFetch(() => new Response('raw details', { status: 401 }))
  const unavailable = await f.browser('refresh')
  assert.equal(unavailable.error, 'reauthorize')
  assert.equal(unavailable.reading, null)
  await f.browser('refresh')
  assert.equal(f.requests.length, 2)
})

test('renew an expiring grant under the store lock and reject a changed account', async t => {
  const f = fixture(t, { record: asRecord({ ...token, expires: now - 1 }) })
  f.renewWith(() => ({ ...token, access: 'wrong', accountId: 'other-workspace' }))
  assert.equal((await f.browser('refresh')).error, 'reauthorize')
  assert.equal(f.requests.length, 0)
  assert.equal(f.stored.payload.access, token.access)
  f.setStored(asRecord({ ...token, expires: now - 1 }, 'new-binding'))
  f.renewWith(() => ({ ...token, access: 'next-access' }))
  const value = await f.browser('refresh')
  assert.equal(value.reading.windows[1].remaining, 97)
  assert.equal(f.requests[0].options.headers.authorization, 'Bearer next-access')
  assert.equal(f.stored.payload.binding, 'new-binding')
})

test('an invalid OAuth refresh needs new authorization without returning upstream text', async t => {
  const f = fixture(t, { record: asRecord({ ...token, expires: now - 1 }) })
  f.renewWith(() => { throw new Error('OpenAI Codex token refresh failed (400): {"error":"invalid_grant","message":"private"}') })
  const value = await f.browser('refresh')
  assert.equal(value.error, 'reauthorize')
  assert.doesNotMatch(JSON.stringify(value), /private|invalid_grant/)
  assert.equal(f.requests.length, 0)
  await f.browser('refresh')
  assert.equal(f.renew.length, 1)
})

test('authorization is user-only and isolated from the ChatGPT channel', async t => {
  const f = fixture(t, { record: null })
  f.setChannel('missing')
  await assert.rejects(f.browser('authorize'), { code: 'channelRequired' })
  f.setChannel('ready')
  await assert.rejects(f.quota.operate('authorize'), { code: 'invalidAction' })
  await assert.rejects(f.quota.operate('disconnect'), { code: 'invalidAction' })
  await f.browser('authorize')
  const waiting = await f.browser('state')
  assert.equal(waiting.authorizing, true)
  assert.match(waiting.authorizationUrl, /^https:\/\/auth\.openai\.com\/oauth\/authorize\?/)
  assert.equal('authorizationUrl' in await f.quota.operate('state'), false)
  assert.equal(f.requests.length, 0)
  await f.authorize(token)
  assert.equal((await f.browser('state')).connected, true)
  assert.equal((await f.browser('state')).authorizationUrl, null)
  assert.equal(await f.browser('disconnect').then(x => x.connected), false)
  assert.deepEqual(f.modifies, ['quota/test'])
  assert.deepEqual(f.deletes, ['quota/test'])
})

test('cancel pending authorization and abort rather than publish a disconnected refresh', async t => {
  const f = fixture(t)
  await f.browser('authorize')
  assert.equal((await f.browser('cancel')).authorizing, false)
  assert.equal(f.modifies.length, 0)
  f.setFetch(({ signal }) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true })))
  const pending = f.browser('refresh')
  await tick()
  const disconnected = await f.browser('disconnect')
  await pending
  assert.equal(disconnected.reading, null)
  assert.equal(disconnected.error, null)
  assert.equal(f.requests[0].options.signal.aborted, true)
})

test('register owner Fetch path and read tool with the same safe status, rejecting pasted callback data', async () => {
  let route, handler, cleanup, providedName, providedService
  const ctx = {
    credentials: { async readRecord(key) { assert.equal(key, quotaKey); return asRecord() } },
    get(name) { assert.equal(name, 'paidaxChatgpt'); return { operate: async args => { assert.deepEqual(args, { action: 'state' }); return { connected: true } } } },
    provide(name, service) { providedName = name; providedService = service },
    effect(fn) { cleanup = fn() },
    connection: { fetch: { register(value) { route = value } } },
    inject(names, fn) { assert.deepEqual(names, ['tools']); fn({ effect(run) { run() }, tools: { register(tool) { handler = tool } } }) },
  }
  apply(ctx)
  try {
    assert.equal(providedName, 'paidaxSubscriptionQuota')
    assert.equal(typeof providedService.operate, 'function')
    assert.equal(typeof providedService.subscribe, 'function')
    await assert.rejects(providedService.operate('authorize'), { code: 'invalidAction' })
    assert.equal(route.path, path)
    const send = (value, type = 'application/json') => route.fetch(new Request('http://test' + path, {
      method: 'POST', headers: { 'content-type': type }, body: JSON.stringify(value),
    }))
    const response = await send({ action: 'state' })
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    const { authorizing, authorizationUrl, needsAuthorization, ...view } = await response.json()
    assert.equal(authorizing, false)
    assert.equal(authorizationUrl, null)
    assert.equal(needsAuthorization, false)
    assert.deepEqual(JSON.parse(await handler.execute({ action: 'state' })), view)
    await assert.rejects(handler.execute({ action: 'authorize' }), /state.*refresh/)
    assert.equal((await send({ action: 'authorize', callback: 'private' })).status, 400)
    assert.equal((await send({ action: 'state' }, 'text/plain')).status, 415)
  } finally { await cleanup() }
})

test('subscribe notifies Host listeners on refreshed snapshots and disconnects without leaking tokens', async t => {
  const f = fixture(t)
  const snapshots = []
  const off = f.quota.subscribe(state => snapshots.push(state))
  await f.quota.operate('refresh')
  await tick()
  assert.equal(snapshots.length, 1)
  assert.equal(snapshots[0].reading.windows[0].remaining, 80)
  assert.equal('authorizationUrl' in snapshots[0], false)
  await f.browser('disconnect')
  await tick()
  assert.equal(snapshots.length, 2)
  assert.equal(snapshots[1].connected, false)
  assert.equal(snapshots[1].reading, null)
  off()
})

test('client registers one conversation dock entry with three identical locale key sets', async () => {
  const source = await clientSource()
  let plugin, names, seat, dictionaries
  runInNewContext(source, { window: { __ModuleLoader__: { load(entry) {
    assert.equal(entry.id, '@paidax/dsh-subscription-quota')
    plugin = entry.factory(id => { assert.equal(id, 'react'); return {} })
  } } } })
  plugin.apply({
    effect: run => run(), locale: { register(id, value) { names = id; dictionaries = value } },
    slots: { inject(name, run) { assert.equal(name, 'conversation.composer.dock'); run() }, register(value) { assert.equal(seat, undefined); seat = value } },
  })
  assert.equal(seat.name, 'conversation.composer.dock')
  assert.equal(seat.order, 2)
  assert.equal(seat.locale, names)
  for (const language of ['zh', 'ja']) assert.deepEqual(Object.keys(dictionaries[language]).sort(), Object.keys(dictionaries.en).sort())
  assert.doesNotMatch(source, /document\.body\.(append|appendChild)|innerHTML/)
})

test('open the authorization page in the browser once per attempt and keep the link as fallback', async () => {
  const opened = []
  let helpers, refuse = false
  // Private helper only: expose it in this VM so the rule is testable without a DOM.
  const source = (await clientSource())
    .replace('    function Quota({ t }) {', '    capture({ openAuthorization });\n    function Quota({ t }) {')
  assert.match(source, /window\.open\(url, '_blank', 'noopener,noreferrer'\)/)
  runInNewContext(source, {
    window: { __ModuleLoader__: { load(entry) { entry.factory(() => ({})) } },
      open(...args) { opened.push(args); if (refuse) throw new Error('popup blocked') } },
    capture(value) { helpers = value },
  })
  const { openAuthorization } = helpers
  const url = 'https://auth.openai.com/oauth/authorize?state=first'
  assert.equal(openAuthorization(null, null), null)
  assert.equal(openAuthorization('', url), url)
  assert.deepEqual(opened, [])
  const first = openAuthorization(url, null)
  assert.equal(first, url)
  assert.deepEqual(opened, [[url, '_blank', 'noopener,noreferrer']])
  assert.equal(openAuthorization(url, first), first)
  assert.equal(opened.length, 1)
  const next = openAuthorization('https://auth.openai.com/oauth/authorize?state=second', first)
  assert.equal(opened.length, 2)
  refuse = true
  assert.equal(openAuthorization('https://auth.openai.com/oauth/authorize?state=third', next),
    'https://auth.openai.com/oauth/authorize?state=third')
  refuse = false
})
