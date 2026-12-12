import { basename } from 'node:path'
import { analyzeQuotaCalibration, recordQuotaSnapshots } from './calibration.js'
import { DEFAULT_CONFIG, DEFAULT_FAST_MULTIPLIER, DEFAULT_RATE_USD_CNY, isChatGptChannel, normalizeModelId, priceRecord, pricingCatalog } from './pricing.js'
import { attachFastFlags, descendantSessionIds, extractSessionUsageRecords } from './sessions.js'

const AUTO_SAMPLE_COOLDOWN_MS = 3 * 60_000
const BALANCE_CACHE_MS = 30_000
const MAX_FAST_PER_SESSION = 500
const MAX_AUXILIARY_RECORDS = 2000

function emptyBucket() {
  return {
    input: 0,
    cacheRead: 0,
    cacheWrite: 0,
    output: 0,
    totalTokens: 0,
    requests: 0,
    attemptRequests: 0,
    fastRequests: 0,
    peakRequests: 0,
    offPeakRequests: 0,
    unpricedRequests: 0,
    unpricedTokens: 0,
    cny: 0,
    usd: 0,
  }
}

function addToBucket(bucket, rec, priced) {
  const tokens = rec.input + rec.cacheRead + rec.cacheWrite + rec.output
  bucket.input += rec.input
  bucket.cacheRead += rec.cacheRead
  bucket.cacheWrite += rec.cacheWrite
  bucket.output += rec.output
  bucket.totalTokens += tokens
  bucket.requests += 1
  if (rec.isAttempt) bucket.attemptRequests += 1
  if (priced.fastApplied) bucket.fastRequests += 1
  if (priced.peak === true) bucket.peakRequests += 1
  else if (priced.peak === false) bucket.offPeakRequests += 1
  if (priced.matched) {
    bucket.cny += priced.cny
    bucket.usd += priced.usd
  } else {
    bucket.unpricedRequests += 1
    bucket.unpricedTokens += tokens
  }
}

function finalizeBucket(bucket) {
  const promptTokens = bucket.input + bucket.cacheRead + bucket.cacheWrite
  return {
    ...bucket,
    cacheHitRate: promptTokens > 0 ? bucket.cacheRead / promptTokens : null,
  }
}

function sanitizeConfig(raw) {
  const rate = Number.isFinite(raw?.rateUsdCny) && raw.rateUsdCny > 0 ? raw.rateUsdCny : DEFAULT_RATE_USD_CNY
  const fastMultiplier = Number.isFinite(raw?.fastMultiplier) && raw.fastMultiplier > 0 ? raw.fastMultiplier : DEFAULT_FAST_MULTIPLIER
  const models = {}
  if (raw?.models && typeof raw.models === 'object') {
    for (const [key, value] of Object.entries(raw.models)) {
      const k = normalizeModelId(key)
      if (!k || !value || typeof value !== 'object') continue
      if (!Number.isFinite(value.input) || value.input < 0 ||
          !Number.isFinite(value.cacheRead) || value.cacheRead < 0 ||
          !Number.isFinite(value.output) || value.output < 0) continue
      models[k] = {
        currency: value.currency === 'CNY' ? 'CNY' : 'USD',
        input: value.input,
        cacheRead: value.cacheRead,
        ...(Number.isFinite(value.cacheWrite) && value.cacheWrite >= 0 ? { cacheWrite: value.cacheWrite } : {}),
        output: value.output,
        ...(Number.isFinite(value.peakMultiplier) && value.peakMultiplier > 1 ? { peakMultiplier: value.peakMultiplier } : {}),
        ...(typeof value.label === 'string' && value.label.trim() ? { label: value.label.trim() } : {}),
      }
    }
  }
  const deepseekMonthlyCny = Number.isFinite(raw?.budgets?.deepseekMonthlyCny) && raw.budgets.deepseekMonthlyCny > 0
    ? raw.budgets.deepseekMonthlyCny
    : null
  const extraHolidays = Array.isArray(raw?.extraHolidays)
    ? [...new Set(raw.extraHolidays.filter(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort()
    : []
  return {
    rateUsdCny: rate,
    fastMultiplier,
    models,
    budgets: { deepseekMonthlyCny },
    extraHolidays,
  }
}

function resolveRangeBounds(range, { startAt, endAt, timezoneOffsetSeconds, now }) {
  const offsetMs = (Number.isFinite(timezoneOffsetSeconds) ? timezoneOffsetSeconds : 8 * 3600) * 1000
  const localDayStart = (ts) => {
    const shifted = new Date(ts + offsetMs)
    return Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()) - offsetMs
  }
  if (range === '1d') return { start: localDayStart(now), end: Infinity }
  if (range === '7d') return { start: localDayStart(now) - 6 * 86_400_000, end: Infinity }
  if (range === '30d') return { start: localDayStart(now) - 29 * 86_400_000, end: Infinity }
  if (range === 'custom') {
    const start = Number.isFinite(startAt) ? startAt : -Infinity
    const end = Number.isFinite(endAt) ? endAt : Infinity
    return { start: Math.min(start, end), end: Math.max(start, end) }
  }
  return { start: -Infinity, end: Infinity }
}

function localDateKey(tsMs, timezoneOffsetSeconds) {
  const offsetMs = (Number.isFinite(timezoneOffsetSeconds) ? timezoneOffsetSeconds : 8 * 3600) * 1000
  const d = new Date(tsMs + offsetMs)
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
}

function monthStartMs(tsMs, timezoneOffsetSeconds) {
  const offsetMs = (Number.isFinite(timezoneOffsetSeconds) ? timezoneOffsetSeconds : 8 * 3600) * 1000
  const d = new Date(tsMs + offsetMs)
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - offsetMs
}

export function createUsageService({
  db,
  sessionPersistence,
  sessions,
  getWorkspaceRegistry = () => undefined,
  getDeepSeekAccount = () => undefined,
  getQuotaService = () => undefined,
  appVersion = '0.2.2',
  now = Date.now,
}) {
  const configTable = db.table('config')
  const sessionsTable = db.table('sessions')
  const fastTable = db.table('fast')
  const quotaTable = db.table('quota')

  const lifetime = new AbortController()
  let lastAutoQuotaAttemptAt = -Infinity
  let autoQuotaInFlight = null
  let balanceCache = null
  let scanPromise = null

  function getConfig() {
    return sanitizeConfig(configTable.get('main') ?? DEFAULT_CONFIG)
  }

  async function saveConfig(nextConfig) {
    const clean = sanitizeConfig(nextConfig)
    await configTable.put('main', clean)
    return clean
  }

  async function recordChatGptUsage(event) {
    if (!event || typeof event !== 'object' || !event.usage) return
    const key = event.purpose || !event.sessionId ? '__auxiliary__' : event.sessionId
    const existing = Array.isArray(fastTable.get(key)) ? [...fastTable.get(key)] : []
    existing.push({
      time: Number.isFinite(event.time) ? event.time : now(),
      sessionId: typeof event.sessionId === 'string' ? event.sessionId : null,
      model: typeof event.model === 'string' ? event.model : '',
      purpose: typeof event.purpose === 'string' ? event.purpose : null,
      fast: event.fast === true,
      usage: {
        inputTokens: Math.max(0, Number(event.usage.inputTokens) || 0),
        outputTokens: Math.max(0, Number(event.usage.outputTokens) || 0),
        cacheReadTokens: Math.max(0, Number(event.usage.cacheReadTokens) || 0),
        cacheWriteTokens: Math.max(0, Number(event.usage.cacheWriteTokens) || 0),
      },
    })
    const limit = key === '__auxiliary__' ? MAX_AUXILIARY_RECORDS : MAX_FAST_PER_SESSION
    const trimmed = existing.length > limit ? existing.slice(existing.length - limit) : existing
    await fastTable.put(key, trimmed)
    scheduleAutoQuotaSample()
  }

  async function onQuotaSnapshot(state) {
    if (lifetime.signal.aborted || !state) return
    if (state.channel !== 'ready' || state.stale || !state.reading) return
    lastAutoQuotaAttemptAt = Math.max(lastAutoQuotaAttemptAt, state.reading.observedAt ?? 0)
    const current = quotaTable.get('chatgpt') ?? []
    const next = recordQuotaSnapshots(current, state.reading)
    if (next !== current) {
      await quotaTable.put('chatgpt', next)
    }
  }

  function scheduleAutoQuotaSample() {
    if (lifetime.signal.aborted) return
    const quotaService = getQuotaService()
    if (!quotaService) return
    const t = now()
    if (autoQuotaInFlight || t - lastAutoQuotaAttemptAt < AUTO_SAMPLE_COOLDOWN_MS) return
    lastAutoQuotaAttemptAt = t
    autoQuotaInFlight = (async () => {
      try {
        const state = await quotaService.operate('refresh')
        await onQuotaSnapshot(state)
      } catch { /* background sampling never surfaces errors */ }
      finally { autoQuotaInFlight = null }
    })()
  }

  function fastListFor(sessionId) {
    return fastTable.get(sessionId) ?? []
  }

  function auxiliaryRecords() {
    const rows = fastTable.get('__auxiliary__') ?? []
    return rows.map(e => ({
      time: e.time,
      turn: 0,
      step: 0,
      provider: 'paidax-chatgpt',
      model: e.model,
      input: e.usage.inputTokens,
      cacheRead: e.usage.cacheReadTokens,
      cacheWrite: e.usage.cacheWriteTokens,
      output: e.usage.outputTokens,
      isAttempt: false,
      fast: e.fast === true,
      purpose: e.purpose || 'auxiliary',
    }))
  }

  function headerSummary(header) {
    return {
      id: header.id,
      createdAt: Number(header.createdAt) || 0,
      cwd: typeof header.cwd === 'string' ? header.cwd : null,
      origin: header.origin ?? null,
      parentSession: typeof header.parentSession === 'string' ? header.parentSession : null,
      agentPreset: typeof header.agentPreset === 'string' ? header.agentPreset : null,
    }
  }

  async function readColdRecords(sessionId) {
    const handle = await sessionPersistence.open(sessionId, 'read', { signal: lifetime.signal })
    try {
      const read = await handle.read(0, undefined, { signal: lifetime.signal })
      return {
        header: headerSummary(handle.header),
        records: extractSessionUsageRecords({
          header: handle.header,
          inheritedEventCount: handle.inheritedEventCount,
          events: read.events,
        }),
      }
    } finally {
      await handle.close().catch(() => {})
    }
  }

  async function collectAllSessions() {
    if (scanPromise) return scanPromise
    scanPromise = (async () => {
      const liveMap = new Map()
      for (const live of sessions.list()) {
        liveMap.set(live.header?.id ?? live.id, live)
      }
      const storedList = await sessionPersistence.list({ signal: lifetime.signal })
      const knownIds = new Set(liveMap.keys())
      const result = []

      for (const snap of storedList) {
        const id = snap.header.id
        knownIds.add(id)
        if (liveMap.has(id)) continue
        const cached = sessionsTable.get(id)
        if (cached && cached.revision === snap.revision) {
          result.push({ header: cached.header, records: attachFastFlags(cached.records, fastListFor(id)) })
          continue
        }
        try {
          const parsed = await readColdRecords(id)
          await sessionsTable.put(id, { revision: snap.revision, header: parsed.header, records: parsed.records })
          result.push({ header: parsed.header, records: attachFastFlags(parsed.records, fastListFor(id)) })
        } catch {
          if (cached) result.push({ header: cached.header, records: attachFastFlags(cached.records, fastListFor(id)) })
        }
      }

      for (const [id, live] of liveMap) {
        const records = extractSessionUsageRecords({
          header: live.header,
          inheritedEventCount: live.inheritedEventCount,
          events: live.snapshotEvents(),
        })
        result.push({ header: headerSummary(live.header), records: attachFastFlags(records, fastListFor(id)) })
      }

      // Prune deleted sessions from cache.
      for (const [id] of [...sessionsTable.entries()]) {
        if (!knownIds.has(id)) await sessionsTable.delete(id)
      }

      return result
    })().finally(() => { scanPromise = null })
    return scanPromise
  }

  async function readSingleSession(sessionId) {
    const allStored = await sessionPersistence.list({ signal: lifetime.signal })
    const headers = new Map(allStored.map(s => [s.header.id, headerSummary(s.header)]))
    for (const live of sessions.list()) headers.set(live.header.id, headerSummary(live.header))

    if (!headers.has(sessionId)) return null
    const ids = descendantSessionIds(sessionId, [...headers.values()])
    const byId = new Map()

    for (const id of ids) {
      const live = sessions.get(id)
      if (live) {
        const records = extractSessionUsageRecords({
          header: live.header,
          inheritedEventCount: live.inheritedEventCount,
          events: live.snapshotEvents(),
        })
        byId.set(id, { header: headerSummary(live.header), records: attachFastFlags(records, fastListFor(id)) })
        continue
      }
      const snap = allStored.find(s => s.header.id === id)
      const cached = sessionsTable.get(id)
      if (snap && cached && cached.revision === snap.revision) {
        byId.set(id, { header: cached.header, records: attachFastFlags(cached.records, fastListFor(id)) })
        continue
      }
      try {
        const parsed = await readColdRecords(id)
        if (snap) await sessionsTable.put(id, { revision: snap.revision, header: parsed.header, records: parsed.records })
        byId.set(id, { header: parsed.header, records: attachFastFlags(parsed.records, fastListFor(id)) })
      } catch {
        if (cached) byId.set(id, { header: cached.header, records: attachFastFlags(cached.records, fastListFor(id)) })
      }
    }

    return { ids, byId }
  }

  function aggregateRecords(records, config) {
    const totals = emptyBucket()
    const byModelMap = new Map()
    for (const rec of records) {
      const priced = priceRecord(rec, config)
      addToBucket(totals, rec, priced)
      const key = `${priced.channel}::${priced.ruleKey ?? normalizeModelId(rec.model) ?? '(unknown)'}`
      let entry = byModelMap.get(key)
      if (!entry) {
        entry = {
          model: rec.model || '(unknown)',
          ruleKey: priced.ruleKey,
          label: priced.label,
          channel: priced.channel,
          currency: priced.currency,
          matched: priced.matched,
          ...emptyBucket(),
        }
        byModelMap.set(key, entry)
      }
      addToBucket(entry, rec, priced)
    }
    const byModel = [...byModelMap.values()]
      .map(finalizeBucket)
      .sort((a, b) => b.cny - a.cny || b.totalTokens - a.totalTokens)
    return { totals: finalizeBucket(totals), byModel }
  }

  async function sessionView(sessionId) {
    const config = getConfig()
    const loaded = await readSingleSession(sessionId)
    if (!loaded) {
      return {
        found: false,
        sessionId,
        subagentCount: 0,
        rateUsdCny: config.rateUsdCny,
        fastMultiplier: config.fastMultiplier,
        self: aggregateRecords([], config),
        subagents: aggregateRecords([], config),
        combined: aggregateRecords([], config),
      }
    }
    const selfRecords = loaded.byId.get(sessionId)?.records ?? []
    const subagentRecords = []
    for (const id of loaded.ids) {
      if (id === sessionId) continue
      subagentRecords.push(...(loaded.byId.get(id)?.records ?? []))
    }
    return {
      found: true,
      sessionId,
      subagentCount: Math.max(0, loaded.ids.length - 1),
      rateUsdCny: config.rateUsdCny,
      fastMultiplier: config.fastMultiplier,
      self: aggregateRecords(selfRecords, config),
      subagents: aggregateRecords(subagentRecords, config),
      combined: aggregateRecords([...selfRecords, ...subagentRecords], config),
    }
  }

  async function turnCostView(sessionId, turn) {
    const config = getConfig()
    const loaded = await readSingleSession(sessionId)
    const records = (loaded?.byId.get(sessionId)?.records ?? []).filter(rec => rec.turn === turn)
    const totals = emptyBucket()
    const currencies = new Set()
    for (const rec of records) {
      const priced = priceRecord(rec, config)
      addToBucket(totals, rec, priced)
      if (priced.matched && (priced.currency === 'CNY' || priced.currency === 'USD')) currencies.add(priced.currency)
    }
    const finalized = finalizeBucket(totals)
    return {
      turn,
      found: records.length > 0,
      requests: finalized.requests,
      totalTokens: finalized.totalTokens,
      cny: finalized.cny,
      usd: finalized.usd,
      unpricedRequests: finalized.unpricedRequests,
      fastRequests: finalized.fastRequests,
      peakRequests: finalized.peakRequests,
      currency: currencies.size === 1 ? [...currencies][0] : null,
    }
  }

  async function readDeepSeekAccount({ refresh = false, locale = 'zh-CN', timezoneOffsetSeconds = 8 * 3600 } = {}) {
    const account = getDeepSeekAccount()
    if (!account) return { available: false, status: 'unavailable', links: null, balance: null }
    try {
      const state = await account.getState()
      if (state.status !== 'credential-stored') {
        balanceCache = null
        return { available: true, status: state.status, links: state.links ?? null, balance: null }
      }
      if (!refresh && balanceCache && now() - balanceCache.observedAt < BALANCE_CACHE_MS) {
        return { available: true, status: state.status, links: state.links ?? null, balance: balanceCache.balance, observedAt: balanceCache.observedAt }
      }
      const balance = await account.getBalance({ version: appVersion, locale, timezoneOffsetSeconds })
      if (balance?.status === 'ready') {
        balanceCache = { balance, observedAt: now() }
      }
      return { available: true, status: state.status, links: state.links ?? null, balance: balance ?? { status: 'failed' }, observedAt: now() }
    } catch {
      return { available: true, status: 'error', links: null, balance: { status: 'failed' } }
    }
  }

  async function readChatGptQuota({ refresh = false } = {}) {
    const quotaService = getQuotaService()
    if (!quotaService) return { available: false, state: null }
    try {
      const state = await quotaService.operate(refresh ? 'refresh' : 'open')
      await onQuotaSnapshot(state)
      return { available: true, state }
    } catch {
      return { available: true, state: null }
    }
  }

  async function dashboardView(params = {}) {
    const config = getConfig()
    const currentNow = now()
    const range = params.range ?? '30d'
    const tz = Number.isFinite(params.timezoneOffsetSeconds) ? params.timezoneOffsetSeconds : 8 * 3600
    const { start, end } = resolveRangeBounds(range, {
      startAt: params.startAt,
      endAt: params.endAt,
      timezoneOffsetSeconds: tz,
      now: currentNow,
    })

    const [allSessions, quotaResult, dsAccount] = await Promise.all([
      collectAllSessions(),
      readChatGptQuota({ refresh: Boolean(params.refreshQuota) }),
      readDeepSeekAccount({ refresh: Boolean(params.refreshBalance), locale: params.locale, timezoneOffsetSeconds: tz }),
    ])

    const summary = emptyBucket()
    const byChannelMap = new Map()
    const byModelMap = new Map()
    const byDayMap = new Map()
    const byWorkspaceMap = new Map()
    const sessionSummaries = []
    const chatgptTimeline = []
    const auxBucket = emptyBucket()

    const wsNames = new Map()
    const wsByPath = new Map()
    for (const ws of getWorkspaceRegistry()?.list?.() ?? []) {
      const title = ws.title || (ws.path ? basename(ws.path) : null)
      const entry = { key: ws.id ?? ws.path ?? title ?? 'ws', label: title || ws.path || 'Workspace' }
      if (ws.path && !wsByPath.has(ws.path)) wsByPath.set(ws.path, entry)
      for (const sid of ws.sessionIds ?? []) wsNames.set(sid, entry)
    }

    const monthStart = monthStartMs(currentNow, tz)
    let deepseekMonthCny = 0

    const recordStep = (rec, sessionMeta, isAux = false) => {
      const priced = priceRecord(rec, config)
      if (isChatGptChannel(rec.provider) && priced.matched) {
        chatgptTimeline.push({
          time: rec.time,
          usd: priced.usd,
          tokens: rec.input + rec.cacheRead + rec.cacheWrite + rec.output,
          fast: priced.fastApplied,
        })
      }
      if (rec.provider === 'deepseek-account' && rec.time >= monthStart && priced.matched) {
        deepseekMonthCny += priced.cny
      }
      if (rec.time < start || rec.time > end) return null

      addToBucket(summary, rec, priced)
      if (isAux) addToBucket(auxBucket, rec, priced)

      const chKey = priced.channel
      let ch = byChannelMap.get(chKey)
      if (!ch) {
        ch = { channel: chKey, ...emptyBucket() }
        byChannelMap.set(chKey, ch)
      }
      addToBucket(ch, rec, priced)

      const mKey = `${priced.channel}::${priced.ruleKey ?? normalizeModelId(rec.model) ?? '(unknown)'}`
      let m = byModelMap.get(mKey)
      if (!m) {
        m = {
          model: rec.model || '(unknown)',
          ruleKey: priced.ruleKey,
          label: priced.label,
          channel: priced.channel,
          currency: priced.currency,
          matched: priced.matched,
          ...emptyBucket(),
        }
        byModelMap.set(mKey, m)
      }
      addToBucket(m, rec, priced)

      const day = localDateKey(rec.time || currentNow, tz)
      let d = byDayMap.get(day)
      if (!d) {
        d = { date: day, deepseekCny: 0, chatgptUsd: 0, ...emptyBucket() }
        byDayMap.set(day, d)
      }
      addToBucket(d, rec, priced)
      if (priced.matched) {
        if (priced.channel.startsWith('deepseek')) d.deepseekCny += priced.cny
        else if (isChatGptChannel(rec.provider)) d.chatgptUsd += priced.usd
      }

      if (sessionMeta) {
        const ws = wsNames.get(sessionMeta.id)
          ?? (sessionMeta.parentSession ? wsNames.get(sessionMeta.parentSession) : undefined)
          ?? (sessionMeta.cwd ? wsByPath.get(sessionMeta.cwd) : undefined)
          ?? (sessionMeta.cwd
            ? { key: sessionMeta.cwd, label: basename(sessionMeta.cwd) || sessionMeta.cwd }
            : { key: '__no_cwd__', label: '' })
        let w = byWorkspaceMap.get(ws.key)
        if (!w) {
          w = { key: ws.key, label: ws.label, sessionIds: new Set(), ...emptyBucket() }
          byWorkspaceMap.set(ws.key, w)
        }
        w.sessionIds.add(sessionMeta.id)
        addToBucket(w, rec, priced)
      }

      return priced
    }

    for (const s of allSessions) {
      const bucket = emptyBucket()
      const modelsUsed = new Set()
      let lastActivityAt = s.header.createdAt || 0
      for (const rec of s.records) {
        if (rec.time > lastActivityAt) lastActivityAt = rec.time
        const priced = recordStep(rec, s.header, false)
        if (!priced) continue
        addToBucket(bucket, rec, priced)
        if (rec.model) modelsUsed.add(rec.model)
      }
      if (bucket.requests > 0) {
        sessionSummaries.push({
          ...s.header,
          lastActivityAt,
          models: [...modelsUsed],
          ...finalizeBucket(bucket),
        })
      }
    }

    for (const aux of auxiliaryRecords()) {
      recordStep(aux, null, true)
    }

    const snapshots = quotaTable.get('chatgpt') ?? []
    const calibrationWindows = analyzeQuotaCalibration({
      snapshots,
      chatgptEvents: chatgptTimeline,
      currentQuota: quotaResult.state,
      now: currentNow,
    })

    return {
      generatedAt: currentNow,
      range,
      config,
      summary: finalizeBucket(summary),
      auxiliary: finalizeBucket(auxBucket),
      byChannel: [...byChannelMap.values()].map(finalizeBucket).sort((a, b) => b.cny - a.cny || b.totalTokens - a.totalTokens),
      byModel: [...byModelMap.values()].map(finalizeBucket).sort((a, b) => b.cny - a.cny || b.totalTokens - a.totalTokens),
      byDay: [...byDayMap.values()].map(finalizeBucket).sort((a, b) => a.date.localeCompare(b.date)),
      byWorkspace: [...byWorkspaceMap.values()]
        .map(({ sessionIds, ...rest }) => ({ ...finalizeBucket(rest), sessions: sessionIds.size }))
        .sort((a, b) => b.cny - a.cny || b.totalTokens - a.totalTokens),
      recentSessions: sessionSummaries
        .sort((a, b) => b.lastActivityAt - a.lastActivityAt)
        .slice(0, 50),
      chatgptQuota: {
        available: quotaResult.available,
        channel: quotaResult.state?.channel ?? null,
        connected: quotaResult.state?.connected ?? false,
        stale: quotaResult.state?.stale ?? false,
        error: quotaResult.state?.error ?? null,
        windows: calibrationWindows,
      },
      deepseekAccount: {
        ...dsAccount,
        monthLocalCny: deepseekMonthCny,
        budgetCny: config.budgets.deepseekMonthlyCny,
      },
      pricing: pricingCatalog(config, currentNow),
    }
  }

  async function updateConfig(patch) {
    const current = getConfig()
    const next = {
      ...current,
      models: { ...current.models },
      budgets: { ...current.budgets },
      extraHolidays: [...current.extraHolidays],
    }
    if (patch.rateUsdCny !== undefined) next.rateUsdCny = patch.rateUsdCny
    if (patch.fastMultiplier !== undefined) next.fastMultiplier = patch.fastMultiplier
    if (patch.deepseekMonthlyCny !== undefined) next.budgets.deepseekMonthlyCny = patch.deepseekMonthlyCny
    if (patch.extraHolidays !== undefined) next.extraHolidays = patch.extraHolidays
    if (patch.setModel) {
      const k = normalizeModelId(patch.setModel.key)
      if (!k) throw new Error('Invalid model key')
      next.models[k] = patch.setModel.override
    }
    if (patch.removeModel) {
      delete next.models[normalizeModelId(patch.removeModel)]
    }
    return saveConfig(next)
  }

  async function resetCalibration() {
    await quotaTable.put('chatgpt', [])
    return { ok: true }
  }

  function close() {
    lifetime.abort()
    balanceCache = null
  }

  return {
    getConfig,
    updateConfig,
    recordChatGptUsage,
    onQuotaSnapshot,
    scheduleAutoQuotaSample,
    sessionView,
    turnCostView,
    dashboardView,
    resetCalibration,
    close,
  }
}
