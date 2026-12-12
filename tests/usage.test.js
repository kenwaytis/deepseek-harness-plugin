import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import chatgptCatalog from '../plugins/chatgpt/openai-catalog.json' with { type: 'json' }
import usageOpenAiPricing from '../plugins/usage/openai-pricing.json' with { type: 'json' }
import { analyzeQuotaCalibration, recordQuotaSnapshots } from '../plugins/usage/calibration.js'
import { apply, routePath } from '../plugins/usage/index.js'
import { DEFAULT_CONFIG, isDeepSeekPeak, priceRecord, pricingCatalog } from '../plugins/usage/pricing.js'
import { createUsageService } from '../plugins/usage/service.js'
import { attachFastFlags, descendantSessionIds, extractSessionUsageRecords } from '../plugins/usage/sessions.js'

const clientSource = () => readFile(new URL('../plugins/usage/client.js', import.meta.url), 'utf8')

function memoryDb() {
  const tables = new Map()
  return {
    table(name) {
      if (!tables.has(name)) tables.set(name, new Map())
      const map = tables.get(name)
      return {
        get: key => map.get(key),
        async put(key, value) { map.set(key, structuredClone(value)) },
        async delete(key) { map.delete(key) },
        entries: () => map.entries(),
      }
    },
    async close() {},
  }
}

test('DeepSeek wallet amounts display two decimal places throughout the dashboard', async () => {
  const source = await clientSource()
  const formatter = source.match(/    function fmtWallet\(w\) \{[\s\S]*?\n    \}/)?.[0]
  assert.ok(formatter)
  const fmtWallet = runInNewContext(`(${formatter.trim()})`)
  assert.equal(fmtWallet({ currency: 'CNY', balance: '12.3456789' }), '¥12.35')
  assert.equal(fmtWallet({ currency: 'USD', balance: '0.001' }), '$0.00')
  assert.equal(fmtWallet({ currency: 'CNY', balance: 5 }), '¥5.00')
  assert.equal(fmtWallet({ currency: 'CNY', balance: 'invalid' }), '¥—')
  assert.match(source, /\[\.\.\.dsNormal, \.\.\.dsBonus\]\.map\(fmtWallet\)/)
  assert.match(source, /dsNormal\.map\(fmtWallet\)/)
  assert.match(source, /dsBonus\.map\(fmtWallet\)/)
})

test('openai-pricing.json stays aligned with @paidax/dsh-chatgpt catalog costs', () => {
  assert.equal(usageOpenAiPricing.source, chatgptCatalog.source)
  assert.deepEqual(
    usageOpenAiPricing.models,
    chatgptCatalog.models.map(({ id, cost }) => ({ id, cost })),
  )
})

test('DeepSeek peak/off-peak rules handle weekdays, lunch break, weekends, holidays and custom holidays', () => {
  assert.equal(isDeepSeekPeak(Date.parse('2026-12-08T10:30:00+08:00')), true) // Tue morning
  assert.equal(isDeepSeekPeak(Date.parse('2026-12-08T12:30:00+08:00')), false) // lunch break
  assert.equal(isDeepSeekPeak(Date.parse('2026-12-08T15:00:00+08:00')), true) // Tue afternoon
  assert.equal(isDeepSeekPeak(Date.parse('2026-12-08T20:00:00+08:00')), false) // evening
  assert.equal(isDeepSeekPeak(Date.parse('2026-12-06T10:30:00+08:00')), false) // Sunday
  assert.equal(isDeepSeekPeak(Date.parse('2026-10-01T10:30:00+08:00')), false) // National Day holiday
  assert.equal(isDeepSeekPeak(Date.parse('2026-12-08T10:30:00+08:00'), { extraHolidays: ['2026-12-08'] }), false)

  const off = priceRecord({
    time: Date.parse('2026-12-08T21:00:00+08:00'),
    provider: 'deepseek-account',
    model: 'deepseek-flash',
    input: 1_000_000,
    cacheRead: 1_000_000,
    cacheWrite: 1_000_000,
    output: 1_000_000,
    fast: true, // DeepSeek ignores ChatGPT Fast
  }, DEFAULT_CONFIG)
  assert.equal(off.matched, true)
  assert.equal(off.peak, false)
  assert.equal(off.fastApplied, false)
  assert.equal(off.cny, 1 + 0.02 + 1 + 4)

  const peak = priceRecord({
    time: Date.parse('2026-12-08T10:00:00+08:00'),
    provider: 'deepseek-account',
    model: 'deepseek-flash',
    input: 1_000_000,
    cacheRead: 1_000_000,
    cacheWrite: 0,
    output: 1_000_000,
  }, DEFAULT_CONFIG)
  assert.equal(peak.peak, true)
  assert.equal(peak.cny, 2 + 0.04 + 8)

  const proPeak = priceRecord({
    time: Date.parse('2026-12-08T10:00:00+08:00'),
    provider: 'deepseek-account',
    model: 'deepseek-v4-pro',
    input: 1_000_000,
    cacheRead: 1_000_000,
    cacheWrite: 0,
    output: 1_000_000,
  }, DEFAULT_CONFIG)
  assert.equal(proPeak.cny, 9 + 0.3 + 27)
})

test('ChatGPT pricing distinguishes cache buckets, >272k tiers, Fast multiplier, overrides and unknown models', () => {
  const standard = priceRecord({
    time: Date.parse('2026-12-08T10:00:00Z'),
    provider: 'paidax-chatgpt',
    model: 'gpt-6-sol',
    input: 100_000,
    cacheRead: 100_000,
    cacheWrite: 50_000,
    output: 10_000,
    fast: false,
  }, DEFAULT_CONFIG)
  assert.equal(standard.matched, true)
  assert.equal(standard.longContext, false)
  assert.equal(standard.fastApplied, false)
  // input $2/M, cacheRead $0.2/M, cacheWrite $2.5/M, output $10/M
  const expectedStdUsd = (100_000 * 2 + 100_000 * 0.2 + 50_000 * 2.5 + 10_000 * 10) / 1_000_000
  assert.ok(Math.abs(standard.usd - expectedStdUsd) < 1e-9)

  const longFast = priceRecord({
    time: Date.parse('2026-12-08T10:00:00Z'),
    provider: 'paidax-chatgpt',
    model: 'gpt-6-sol',
    input: 100_000,
    cacheRead: 200_000,
    cacheWrite: 0,
    output: 10_000,
    fast: true,
  }, DEFAULT_CONFIG)
  assert.equal(longFast.longContext, true)
  assert.equal(longFast.fastApplied, true)
  // >272k tier: input $4/M, cacheRead $0.4/M, output $15/M; Fast 2x
  const expectedLongFastUsd = ((100_000 * 4 + 200_000 * 0.4 + 10_000 * 15) / 1_000_000) * 2
  assert.ok(Math.abs(longFast.usd - expectedLongFastUsd) < 1e-9)

  const unknown = priceRecord({
    time: Date.now(),
    provider: 'custom-relay',
    model: 'unknown-model-xyz',
    input: 5000,
    cacheRead: 0,
    cacheWrite: 0,
    output: 500,
  }, DEFAULT_CONFIG)
  assert.equal(unknown.matched, false)
  assert.equal(unknown.cny, 0)

  const customCfg = {
    ...DEFAULT_CONFIG,
    rateUsdCny: 7.0,
    models: {
      'unknown-model-xyz': { currency: 'CNY', input: 2, cacheRead: 0.2, cacheWrite: 2, output: 6 },
    },
  }
  const customPriced = priceRecord({
    time: Date.now(),
    provider: 'custom-relay',
    model: 'unknown-model-xyz',
    input: 1_000_000,
    cacheRead: 0,
    cacheWrite: 0,
    output: 0,
  }, customCfg)
  assert.equal(customPriced.matched, true)
  assert.equal(customPriced.cny, 2)
  assert.ok(Math.abs(customPriced.usd - 2 / 7) < 1e-9)
  assert.equal(pricingCatalog(customCfg).items.some(i => i.key === 'unknown-model-xyz' && i.overridden), true)
})

test('session extraction skips fork inherited prefix, preserves retries, matches Fast and walks subagent tree', () => {
  const events = [
    { type: 'request/header', time: 1000, data: { header: { config: { provider: 'paidax-chatgpt', model: 'gpt-6-sol' } } } },
    { type: 'assistant/message', time: 1100, data: { turn: 1, step: 1, usage: { inputTokens: 999, outputTokens: 99, cacheReadTokens: 0, cacheWriteTokens: 0 } } },
    // inheritedEventCount = 2 cuts right before turn 2
    { type: 'assistant/attempt', time: 2000, data: { turn: 2, step: 1, stream: [{ type: 'chunk', time: 2000, chunk: { type: 'usage', usage: { inputTokens: 100, outputTokens: 10, cacheReadTokens: 50, cacheWriteTokens: 0 } } }] } },
    { type: 'llm/retry-started', time: 2050, data: { turn: 2, step: 1 } },
    { type: 'assistant/message', time: 2100, data: { turn: 2, step: 1, usage: { inputTokens: 120, outputTokens: 20, cacheReadTokens: 50, cacheWriteTokens: 0 } } },
    // same attempt replacement (no retry-started) -> last wins
    { type: 'assistant/attempt', time: 3000, data: { turn: 3, step: 1, stream: [{ type: 'chunk', time: 3000, chunk: { type: 'usage', usage: { inputTokens: 200, outputTokens: 5, cacheReadTokens: 0, cacheWriteTokens: 0 } } }] } },
    { type: 'assistant/message', time: 3100, data: { turn: 3, step: 1, usage: { inputTokens: 200, outputTokens: 40, cacheReadTokens: 0, cacheWriteTokens: 0 } } },
  ]
  const records = extractSessionUsageRecords({ header: { id: 'fork-1', createdAt: 1000 }, inheritedEventCount: 2, events })
  assert.equal(records.length, 3)
  assert.deepEqual(records.map(r => [r.turn, r.input, r.output, r.isAttempt]), [
    [2, 100, 10, true],
    [2, 120, 20, false],
    [3, 200, 40, false],
  ])
  assert.ok(records.every(r => r.provider === 'paidax-chatgpt' && r.model === 'gpt-6-sol'))

  const withFast = attachFastFlags(records, [
    { time: 2105, model: 'gpt-6-sol', purpose: null, fast: true, usage: { inputTokens: 120, outputTokens: 20, cacheReadTokens: 50, cacheWriteTokens: 0 } },
    { time: 2200, model: 'gpt-6-sol', purpose: 'session-title', fast: false, usage: { inputTokens: 200, outputTokens: 40, cacheReadTokens: 0, cacheWriteTokens: 0 } },
  ])
  assert.deepEqual(withFast.map(r => r.fast), [false, true, false])

  const ids = descendantSessionIds('root', [
    { id: 'root', origin: null },
    { id: 'sub-1', origin: 'subagent', parentSession: 'root' },
    { id: 'sub-2', origin: 'subagent', parentSession: 'sub-1' },
    { id: 'fork-1', origin: 'side', parentSession: 'root' },
  ])
  assert.deepEqual(ids, ['root', 'sub-1', 'sub-2'])
})

test('per-turn cost keeps retried attempts in the billed Turn and flags unpriced routes', async (t) => {
  const time = Date.parse('2026-12-08T10:30:00+08:00') // Tuesday peak hour in Beijing
  const header = { id: 's', createdAt: time - 20_000 }
  const usage = { inputTokens: 1_000_000, outputTokens: 0 }
  const events = [
    { type: 'request/header', time: time - 10_000, data: { header: { config: { provider: 'deepseek-account', model: 'deepseek-flash' } } } },
    // A failed attempt is billed, then the retried settlement adds its own usage.
    { type: 'assistant/attempt', time: time - 9_000, data: { turn: 1, step: 1, stream: [{ type: 'chunk', chunk: { type: 'usage', usage } }] } },
    { type: 'llm/retry-started', time: time - 8_000, data: { turn: 1, step: 1 } },
    { type: 'assistant/message', time: time - 7_000, data: { turn: 1, step: 1, usage } },
    { type: 'request/header', time: time - 6_000, data: { header: { config: { provider: 'unknown-provider', model: 'mystery-model' } } } },
    { type: 'assistant/message', time: time - 5_000, data: { turn: 2, step: 1, usage: { inputTokens: 2_000, outputTokens: 0 } } },
  ]
  const sessionPersistence = {
    async list() { return [{ header, revision: 1 }] },
    async open() {
      return {
        header,
        inheritedEventCount: 0,
        async read() { return { events } },
        async close() {},
      }
    },
  }
  const service = createUsageService({
    db: memoryDb(), sessionPersistence, sessions: { list: () => [], get: () => undefined }, now: () => time,
  })
  t.after(() => service.close())

  const retried = await service.turnCostView('s', 1)
  assert.equal(retried.found, true)
  assert.equal(retried.requests, 2)
  assert.equal(retried.cny, 4) // ¥2 peak input per billed request
  assert.equal(retried.currency, 'CNY')

  const unpriced = await service.turnCostView('s', 2)
  assert.equal(unpriced.found, true)
  assert.equal(unpriced.unpricedRequests, 1)
  assert.equal(unpriced.cny, 0)
  assert.equal(unpriced.currency, null)
  assert.equal((await service.turnCostView('s', 3)).found, false)
})

test('quota calibration infers effective ChatGPT capacity, skips resets and rejects external-usage outliers', () => {
  const t0 = Date.parse('2026-12-08T10:00:00Z')
  const resets1 = t0 + 18_000_000
  const resets2 = resets1 + 18_000_000
  let snapshots = []
  for (const [offsetMin, remaining, resetsAt] of [
    [10, 90, resets1],  // 10% used with $6 local spend -> $60 capacity
    [20, 80, resets1],  // +10% used with $6 local spend -> $60
    [30, 60, resets1],  // +20% used with $0.50 local spend (external contamination!) -> outlier rejected
    [40, 50, resets1],  // +10% used with $6 local spend -> $60
    [310, 95, resets2], // new window reset!
    [320, 85, resets2], // +10% used with $6 local spend -> $60
  ]) {
    snapshots = recordQuotaSnapshots(snapshots, {
      observedAt: t0 + offsetMin * 60_000,
      windows: [{ seconds: 18000, remaining, resetsAt }],
    })
  }
  const chatgptEvents = [
    { time: t0 + 5 * 60_000, usd: 6, tokens: 300_000, fast: false },
    { time: t0 + 15 * 60_000, usd: 6, tokens: 300_000, fast: false },
    { time: t0 + 25 * 60_000, usd: 0.5, tokens: 25_000, fast: false }, // external usage contaminated interval
    { time: t0 + 35 * 60_000, usd: 6, tokens: 300_000, fast: false },
    { time: t0 + 315 * 60_000, usd: 6, tokens: 300_000, fast: false },
  ]
  const [win5h] = analyzeQuotaCalibration({
    snapshots,
    chatgptEvents,
    currentQuota: { reading: { observedAt: t0 + 320 * 60_000, windows: [{ seconds: 18000, remaining: 85, resetsAt: resets2 }] } },
    now: t0 + 321 * 60_000,
  })
  assert.equal(win5h.seconds, 18000)
  assert.equal(win5h.confidence, 'high')
  assert.ok(Math.abs(win5h.estimatedCapacityUsd - 60) < 0.01, `expected ~$60, got ${win5h.estimatedCapacityUsd}`)
  assert.ok(Math.abs(win5h.estimatedRemainingUsd - 51) < 0.01)
  assert.equal(win5h.windowLocalUsd, 6)
})

test('usage service aggregates live & persisted sessions, auxiliary calls, DeepSeek balance and HTTP routes', async (t) => {
  let time = Date.parse('2026-12-08T10:30:00+08:00')
  const db = memoryDb()
  let quotaCalls = 0
  let quotaListener = null
  const sessionList = [
    {
      header: { id: 's-ds', createdAt: time - 10_000, cwd: '/work/repo', origin: null, parentSession: null },
      revision: 1,
      inheritedEventCount: 0,
      events: [
        { type: 'request/header', time: time - 9000, data: { header: { config: { provider: 'deepseek-account', model: 'deepseek-flash' } } } },
        { type: 'assistant/message', time: time - 8000, data: { turn: 1, step: 1, usage: { inputTokens: 1_000_000, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 0 } } },
      ],
    },
    {
      header: { id: 's-sub', createdAt: time - 7000, cwd: '/work/repo', origin: 'subagent', parentSession: 's-ds' },
      revision: 1,
      inheritedEventCount: 0,
      events: [
        { type: 'request/header', time: time - 6000, data: { header: { config: { provider: 'paidax-chatgpt', model: 'gpt-6-luna' } } } },
        { type: 'assistant/message', time: time - 5000, data: { turn: 1, step: 1, usage: { inputTokens: 1_000_000, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 0 } } },
      ],
    },
  ]

  const sessionPersistence = {
    async list() { return sessionList.map(s => ({ header: s.header, revision: s.revision })) },
    async open(id) {
      const found = sessionList.find(s => s.header.id === id)
      return {
        header: found.header,
        inheritedEventCount: found.inheritedEventCount,
        async read() { return { events: found.events } },
        async close() {},
      }
    },
  }
  const sessions = { list: () => [], get: () => undefined }
  const quotaService = {
    async operate(action) {
      if (action === 'refresh') quotaCalls += 1
      return {
        channel: 'ready',
        connected: true,
        stale: false,
        error: null,
        reading: { observedAt: time, windows: [{ seconds: 18000, remaining: 90, resetsAt: time + 17_000_000 }] },
      }
    },
    subscribe(fn) { quotaListener = fn; return () => { quotaListener = null } },
  }
  const dsAccount = {
    async getState() { return { status: 'credential-stored', links: { usageUrl: 'https://platform.deepseek.com/usage' } } },
    async getBalance() { return { status: 'ready', value: [{ currency: 'CNY', balance: '12.50' }], bonusWallets: [{ currency: 'CNY', balance: '5.00' }] } },
  }

  const service = createUsageService({
    db,
    sessionPersistence,
    sessions,
    getWorkspaceRegistry: () => ({ list: () => [{ id: 'ws1', title: 'MyRepo', path: '/work/repo', sessionIds: ['s-ds'] }] }),
    getDeepSeekAccount: () => dsAccount,
    getQuotaService: () => quotaService,
    now: () => time,
  })
  t.after(() => service.close())

  // Simulate Fast telemetry on s-sub + auxiliary title call, plus 3-min auto-sampling cooldown.
  await service.recordChatGptUsage({
    time: time - 5000, sessionId: 's-sub', model: 'gpt-6-luna', purpose: null, fast: true,
    usage: { inputTokens: 1_000_000, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 0 },
  })
  await service.recordChatGptUsage({
    time: time - 4000, sessionId: 's-ds', model: 'gpt-6-luna', purpose: 'session-title', fast: false,
    usage: { inputTokens: 1_000_000, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 0 },
  })
  await new Promise(r => setTimeout(r, 10))
  assert.equal(quotaCalls, 1) // 2nd usage within 3m did not hammer quota endpoint

  const single = await service.sessionView('s-ds')
  assert.equal(single.found, true)
  assert.equal(single.subagentCount, 1)
  assert.equal(single.self.totals.cny, 2) // DeepSeek flash peak input = ¥2
  assert.ok(Math.abs(single.subagents.totals.usd - 0.4) < 1e-9) // gpt-6-luna >272k ($0.2/M) * 2x Fast = $0.4

  const turnOne = await service.turnCostView('s-ds', 1)
  assert.equal(turnOne.found, true)
  assert.equal(turnOne.requests, 1)
  assert.equal(turnOne.cny, 2)
  assert.equal(turnOne.currency, 'CNY')
  assert.equal((await service.turnCostView('s-ds', 9)).found, false)

  const dash = await service.dashboardView({ range: '1d', timezoneOffsetSeconds: 8 * 3600 })
  assert.equal(dash.deepseekAccount.balance.value[0].balance, '12.50')
  assert.equal(dash.deepseekAccount.monthLocalCny, 2)
  assert.equal(dash.auxiliary.requests, 1)
  assert.ok(Math.abs(dash.auxiliary.usd - 0.2) < 1e-9) // auxiliary >272k ($0.2/M) * 1x = $0.2
  assert.equal(dash.byWorkspace[0].label, 'MyRepo')
  assert.equal(dash.chatgptQuota.windows[0].remainingPercent, 90)
  assert.equal(typeof quotaListener === 'function' || quotaListener === null, true)

  // Verify HTTP endpoint guards and actions via apply()
  let registeredRoute, cleanup
  const listeners = new Map()
  const mockCtx = {
    storageDomain: { open: async () => memoryDb() },
    sessionPersistence,
    sessions,
    get: name => name === 'deepseekAccount' ? dsAccount : name === 'paidaxSubscriptionQuota' ? quotaService : undefined,
    inject: (_deps, fn) => fn({ paidaxSubscriptionQuota: quotaService, effect: run => { run() } }),
    on: (evt, fn) => listeners.set(evt, fn),
    effect: fn => { cleanup = fn() },
    connection: { fetch: { register(r) { registeredRoute = r } } },
  }
  await apply(mockCtx)
  try {
    assert.equal(registeredRoute.path, routePath)
    assert.equal((await registeredRoute.fetch(new Request('http://test' + routePath, {
      method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{}',
    }))).status, 415)
    assert.equal((await registeredRoute.fetch(new Request('http://test' + routePath, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'unknown' }),
    }))).status, 400)
    const okResp = await registeredRoute.fetch(new Request('http://test' + routePath, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'dashboard', range: '30d' }),
    }))
    assert.equal(okResp.status, 200)

    const turnResp = await registeredRoute.fetch(new Request('http://test' + routePath, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'turnCost', sessionId: 's-ds', turn: 1 }),
    }))
    assert.equal(turnResp.status, 200)
    const turnBody = await turnResp.json()
    assert.equal(turnBody.request, undefined)
    assert.equal(turnBody.found, true)
    assert.equal(turnBody.cny, 2)
    assert.equal((await registeredRoute.fetch(new Request('http://test' + routePath, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'turnCost', sessionId: 's-ds', turn: -1 }),
    }))).status, 400)
  } finally {
    await cleanup()
  }
})

test('client plugin registers main, sidebar, settings link and composer dock with complete trilingual locales', async () => {
  const source = await clientSource()
  assert.doesNotMatch(source, /document\.body\.(append|appendChild)|innerHTML/)
  let plugin, dictionaries, selectedPanel
  const registrations = []
  runInNewContext(source, {
    window: { __ModuleLoader__: { load(entry) {
      assert.equal(entry.id, '@paidax/dsh-usage')
      plugin = entry.factory(id => { assert.equal(id, 'react'); return { createElement: () => null, Fragment: 'fragment' } })
    } } },
  })
  plugin.apply({
    effect: run => run(),
    locale: {
      register(_ns, value) { dictionaries = value },
      bind: () => key => dictionaries.en[key] ?? key,
    },
    layout: { selectPanel(id) { selectedPanel = id } },
    slots: {
      inject(_name, run) { run() },
      register(opts, comp) { registrations.push({ opts, comp }) },
    },
  })
  assert.deepEqual(registrations.map(r => r.opts.name).sort(), [
    'conversation.composer.dock',
    'main',
    'settings.section',
    'sidebar.panellist',
  ])
  for (const lang of ['zh', 'ja']) {
    assert.deepEqual(Object.keys(dictionaries[lang]).sort(), Object.keys(dictionaries.en).sort())
  }
  const settingsReg = registrations.find(r => r.opts.name === 'settings.section')
  assert.equal(typeof settingsReg.opts.inject().openDashboard, 'function')
  settingsReg.opts.inject().openDashboard()
  assert.equal(selectedPanel, 'paidax-usage')
})

test('client cost rows ride only the host dialog markers and match the channel currency', async () => {
  const source = await clientSource()
  assert.match(source, /data-session-stats-usage/)
  assert.match(source, /data-turn-usage-details/)
  assert.match(source, /MutationObserver/)
  assert.match(source, /position-anchor/)
  assert.doesNotMatch(source, /document\.body\.(append|appendChild)|innerHTML/)

  const money = source.match(/    function fmtMoneyVal\(amount, symbol\) \{[\s\S]*?\n    \}/)?.[0]
  const currency = source.match(/    function costCurrency\(rows\) \{[\s\S]*?\n    \}/)?.[0]
  const format = source.match(/    function fmtNativeCost\(amounts, currency\) \{[\s\S]*?\n    \}/)?.[0]
  const content = source.match(/    function nativeCostContent\(t, amounts, currency\) \{[\s\S]*?\n    \}/)?.[0]
  assert.ok(money && currency && format && content)
  const helpers = runInNewContext(`(() => {
    ${money.trim()}
    ${currency.trim()}
    ${format.trim()}
    ${content.trim()}
    return { costCurrency, fmtNativeCost, nativeCostContent }
  })()`)

  assert.equal(helpers.costCurrency([{ matched: true, currency: 'CNY' }, { matched: true, currency: 'CNY' }]), 'CNY')
  assert.equal(helpers.costCurrency([{ matched: true, currency: 'USD' }]), 'USD')
  assert.equal(helpers.costCurrency([{ matched: true, currency: 'CNY' }, { matched: true, currency: 'USD' }]), null)
  assert.equal(helpers.costCurrency([{ matched: false, currency: 'CNY' }]), null)
  assert.equal(helpers.costCurrency([]), null)

  assert.equal(helpers.fmtNativeCost({ cny: 1.234, usd: 0.171 }, 'CNY'), '¥1.23')
  assert.equal(helpers.fmtNativeCost({ cny: 1.234, usd: 0.171 }, 'USD'), '$0.171')
  assert.equal(helpers.fmtNativeCost({ cny: 1.234, usd: 0.171 }, null), '¥1.23 / $0.171')

  const t = key => key
  assert.equal(helpers.nativeCostContent(t, { requests: 0 }, 'CNY'), null)
  const priced = helpers.nativeCostContent(t, { requests: 2, unpricedRequests: 0, cny: 2, usd: 0.28 }, 'CNY')
  assert.deepEqual({ ...priced }, { value: '¥2.00', noteText: '', hint: 'costHint' })
  assert.equal(
    helpers.nativeCostContent(t, { requests: 2, unpricedRequests: 1, cny: 1, usd: 0.14 }, 'CNY').value,
    '¥1.00*',
  )
  assert.equal(
    helpers.nativeCostContent(t, { requests: 1, unpricedRequests: 1, cny: 0, usd: 0 }, null).value,
    'unpriced',
  )
})
