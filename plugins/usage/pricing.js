import openaiSnapshot from './openai-pricing.json' with { type: 'json' }

export const DEFAULT_RATE_USD_CNY = 7.2
export const DEFAULT_FAST_MULTIPLIER = 2
export const DS_V4_TOU_SINCE_MS = Date.parse('2026-08-17T00:00:00+08:00')
export const DS_V41_TOU_SINCE_MS = Date.parse('2026-09-10T12:00:00+08:00')

/** Official 2026 Chinese statutory holidays (Beijing time, YYYY-MM-DD). */
export const CHINA_HOLIDAYS_2026 = new Set([
  '2026-01-01', '2026-01-02', '2026-01-03',
  '2026-02-15', '2026-02-16', '2026-02-17', '2026-02-18', '2026-02-19', '2026-02-20', '2026-02-21', '2026-02-22', '2026-02-23',
  '2026-04-04', '2026-04-05', '2026-04-06',
  '2026-05-01', '2026-05-02', '2026-05-03', '2026-05-04', '2026-05-05',
  '2026-06-19', '2026-06-20', '2026-06-21',
  '2026-09-25', '2026-09-26', '2026-09-27',
  '2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04', '2026-10-05', '2026-10-06', '2026-10-07',
])

export const DEFAULT_CONFIG = Object.freeze({
  rateUsdCny: DEFAULT_RATE_USD_CNY,
  fastMultiplier: DEFAULT_FAST_MULTIPLIER,
  models: {},
  budgets: {
    deepseekMonthlyCny: null,
  },
  extraHolidays: [],
})

const deepseekRules = [
  {
    key: 'deepseek-flash',
    label: 'DeepSeek-V4.1-Flash',
    aliases: ['deepseek-v4.1-flash', 'deepseek-v4.1-flash-1017'],
    channel: 'deepseek',
    peakSchedule: 'weekday-cn',
    eras: [
      {
        sinceMs: null,
        peak: false,
        currency: 'CNY',
        input: 1,
        cacheRead: 0.02,
        cacheWrite: 1,
        output: 4,
        usdRef: { input: 0.15, cacheRead: 0.003, cacheWrite: 0.15, output: 0.6 },
        source: 'DeepSeek API Docs (deepseek-flash off-peak)',
      },
      {
        sinceMs: null,
        peak: true,
        currency: 'CNY',
        input: 2,
        cacheRead: 0.04,
        cacheWrite: 2,
        output: 8,
        usdRef: { input: 0.3, cacheRead: 0.006, cacheWrite: 0.3, output: 1.2 },
        source: 'DeepSeek API Docs (deepseek-flash peak)',
      },
    ],
  },
  {
    key: 'deepseek-v4-flash',
    label: 'DeepSeek-V4-Flash (Legacy)',
    aliases: ['deepseek-v4-flash-vision-exp'],
    channel: 'deepseek',
    peakSchedule: 'v4-to-v41',
    eras: [
      {
        sinceMs: null,
        peak: null,
        currency: 'CNY',
        input: 1,
        cacheRead: 0.02,
        cacheWrite: 1,
        output: 2,
        source: 'DeepSeek API Docs (pre-2026-08-17)',
      },
      {
        sinceMs: DS_V4_TOU_SINCE_MS,
        peak: false,
        currency: 'CNY',
        input: 1.5,
        cacheRead: 0.05,
        cacheWrite: 1.5,
        output: 4.5,
        source: 'DeepSeek API Docs (2026-08-17 off-peak)',
      },
      {
        sinceMs: DS_V4_TOU_SINCE_MS,
        peak: true,
        currency: 'CNY',
        input: 3,
        cacheRead: 0.1,
        cacheWrite: 3,
        output: 9,
        source: 'DeepSeek API Docs (2026-08-17 peak)',
      },
      {
        sinceMs: DS_V41_TOU_SINCE_MS,
        peak: false,
        currency: 'CNY',
        input: 1,
        cacheRead: 0.02,
        cacheWrite: 1,
        output: 4,
        source: 'DeepSeek API Docs (V4.1-Flash alias off-peak)',
      },
      {
        sinceMs: DS_V41_TOU_SINCE_MS,
        peak: true,
        currency: 'CNY',
        input: 2,
        cacheRead: 0.04,
        cacheWrite: 2,
        output: 8,
        source: 'DeepSeek API Docs (V4.1-Flash alias peak)',
      },
    ],
  },
  {
    key: 'deepseek-v4-pro',
    label: 'DeepSeek-V4-Pro',
    aliases: ['deepseek-v4-pro-0813'],
    channel: 'deepseek',
    peakSchedule: 'weekday-cn',
    eras: [
      {
        sinceMs: null,
        peak: null,
        currency: 'CNY',
        input: 3,
        cacheRead: 0.025,
        cacheWrite: 3,
        output: 6,
        source: 'DeepSeek API Docs (pre-2026-08-17)',
      },
      {
        sinceMs: DS_V4_TOU_SINCE_MS,
        peak: false,
        currency: 'CNY',
        input: 4.5,
        cacheRead: 0.15,
        cacheWrite: 4.5,
        output: 13.5,
        usdRef: { input: 0.66, cacheRead: 0.022, cacheWrite: 0.66, output: 1.98 },
        source: 'DeepSeek API Docs (deepseek-v4-pro off-peak)',
      },
      {
        sinceMs: DS_V4_TOU_SINCE_MS,
        peak: true,
        currency: 'CNY',
        input: 9,
        cacheRead: 0.3,
        cacheWrite: 9,
        output: 27,
        usdRef: { input: 1.32, cacheRead: 0.044, cacheWrite: 1.32, output: 3.96 },
        source: 'DeepSeek API Docs (deepseek-v4-pro peak)',
      },
    ],
  },
]

const openaiModels = new Map(openaiSnapshot.models.map(m => [m.id.toLowerCase(), m]))
const openaiSortedIds = [...openaiModels.keys()].sort((a, b) => b.length - a.length)

/** Convert epoch ms to UTC+8 calendar fields without relying on host TZ. */
export function beijingTimeParts(tsMs) {
  const shifted = new Date(tsMs + 8 * 3_600_000)
  const year = shifted.getUTCFullYear()
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0')
  const day = String(shifted.getUTCDate()).padStart(2, '0')
  return {
    year,
    month,
    day,
    weekday: shifted.getUTCDay(), // 0 Sun .. 6 Sat
    hour: shifted.getUTCHours(),
    dateKey: `${year}-${month}-${day}`,
  }
}

export function isDeepSeekPeak(tsMs, { includeWeekends = false, extraHolidays = [] } = {}) {
  const { weekday, hour, dateKey } = beijingTimeParts(tsMs)
  const inHour = (hour >= 9 && hour < 12) || (hour >= 14 && hour < 18)
  if (!inHour) return false
  if (includeWeekends) return true
  if (weekday === 0 || weekday === 6) return false
  if (CHINA_HOLIDAYS_2026.has(dateKey)) return false
  if (extraHolidays.includes(dateKey)) return false
  return true
}

export function normalizeModelId(model) {
  return typeof model === 'string' ? model.trim().toLowerCase() : ''
}

export function classifyChannel(provider) {
  if (provider === 'deepseek-account') return 'deepseek-account'
  if (provider === 'deepseek-official') return 'deepseek-official'
  if (provider === 'paidax-chatgpt') return 'paidax-chatgpt'
  if (provider === 'openai' || provider === 'openai-codex') return 'openai'
  return typeof provider === 'string' && provider ? provider : 'other'
}

export function isChatGptChannel(provider) {
  return provider === 'paidax-chatgpt' || provider === 'openai' || provider === 'openai-codex'
}

function matchDeepSeekRule(normalized) {
  for (const rule of deepseekRules) {
    if (rule.key === normalized || rule.aliases.includes(normalized)) return rule
  }
  for (const rule of deepseekRules) {
    if (normalized.startsWith(`${rule.key}-`) || rule.aliases.some(a => normalized.startsWith(`${a}-`))) return rule
  }
  return null
}

function matchOpenAiEntry(normalized) {
  if (!normalized) return null
  if (openaiModels.has(normalized)) return openaiModels.get(normalized)
  const dateStripped = normalized.replace(/-\d{4}-\d{2}-\d{2}$/, '')
  if (openaiModels.has(dateStripped)) return openaiModels.get(dateStripped)
  for (const id of openaiSortedIds) {
    if (normalized.startsWith(`${id}-`)) return openaiModels.get(id)
  }
  return null
}

function selectEra(rule, tsMs, extraHolidays) {
  let latestSince = -Infinity
  for (const candidate of rule.eras) {
    const since = candidate.sinceMs ?? -Infinity
    if (tsMs >= since && since > latestSince) latestSince = since
  }
  const eraGroup = rule.eras.filter(e => (e.sinceMs ?? -Infinity) === latestSince)
  if (!eraGroup.length) return null
  if (eraGroup.some(e => e.peak === true)) {
    // Between 2026-08-17 and 2026-09-10, V4 included weekends; V4.1+ excludes weekends & holidays.
    const includeWeekends = rule.peakSchedule === 'v4-to-v41' && tsMs < DS_V41_TOU_SINCE_MS
    const peak = isDeepSeekPeak(tsMs, { includeWeekends, extraHolidays })
    return eraGroup.find(e => e.peak === peak) ?? eraGroup[0]
  }
  return eraGroup[0]
}

function selectOpenAiRates(entry, promptTokens) {
  let rates = entry.cost
  let matchedThreshold = -1
  let longContext = false
  for (const tier of entry.cost.tiers ?? []) {
    if (promptTokens > tier.inputTokensAbove && tier.inputTokensAbove > matchedThreshold) {
      rates = tier
      matchedThreshold = tier.inputTokensAbove
      longContext = true
    }
  }
  return { rates, longContext }
}

/** Resolve rates and compute CNY + USD cost for one usage record. */
export function priceRecord(record, config = DEFAULT_CONFIG) {
  const rateUsdCny = Number.isFinite(config?.rateUsdCny) && config.rateUsdCny > 0 ? config.rateUsdCny : DEFAULT_RATE_USD_CNY
  const fastMultiplier = Number.isFinite(config?.fastMultiplier) && config.fastMultiplier > 0 ? config.fastMultiplier : DEFAULT_FAST_MULTIPLIER
  const extraHolidays = Array.isArray(config?.extraHolidays) ? config.extraHolidays : []
  const overrides = config?.models ?? {}

  const normalized = normalizeModelId(record.model)
  const channel = classifyChannel(record.provider)
  const input = Math.max(0, Number(record.input) || 0)
  const cacheRead = Math.max(0, Number(record.cacheRead) || 0)
  const cacheWrite = Math.max(0, Number(record.cacheWrite) || 0)
  const output = Math.max(0, Number(record.output) || 0)
  const promptTokens = input + cacheRead + cacheWrite

  const scopedKey = record.provider ? `${String(record.provider).trim().toLowerCase()}:${normalized}` : ''
  const override = (scopedKey && overrides[scopedKey]) || (normalized && overrides[normalized])

  let matched = false
  let ruleKey = null
  let label = record.model || '(unknown)'
  let currency = null
  let rates = null
  let peak = null
  let longContext = false
  let overridden = false
  let source = null

  if (override) {
    matched = true
    overridden = true
    ruleKey = scopedKey && overrides[scopedKey] ? scopedKey : normalized
    label = override.label || record.model || ruleKey
    currency = override.currency === 'CNY' ? 'CNY' : 'USD'
    const rawCacheWrite = override.cacheWrite ?? override.input
    const peakFactor = Number.isFinite(override.peakMultiplier) && override.peakMultiplier > 1 && isDeepSeekPeak(record.time, { extraHolidays })
      ? (peak = true, override.peakMultiplier)
      : (Number.isFinite(override.peakMultiplier) && override.peakMultiplier > 1 ? (peak = false, 1) : 1)
    rates = {
      input: override.input * peakFactor,
      cacheRead: override.cacheRead * peakFactor,
      cacheWrite: rawCacheWrite * peakFactor,
      output: override.output * peakFactor,
    }
    source = 'override'
  } else {
    const dsRule = matchDeepSeekRule(normalized)
    if (dsRule) {
      const era = selectEra(dsRule, record.time || Date.now(), extraHolidays)
      if (era) {
        matched = true
        ruleKey = dsRule.key
        label = dsRule.label
        currency = era.currency
        peak = era.peak
        rates = {
          input: era.input,
          cacheRead: era.cacheRead,
          cacheWrite: era.cacheWrite ?? era.input,
          output: era.output,
        }
        source = era.source
      }
    } else {
      const oai = matchOpenAiEntry(normalized)
      if (oai) {
        matched = true
        ruleKey = oai.id
        label = oai.id
        currency = 'USD'
        const selected = selectOpenAiRates(oai, promptTokens)
        longContext = selected.longContext
        rates = {
          input: selected.rates.input,
          cacheRead: selected.rates.cacheRead,
          cacheWrite: selected.rates.cacheWrite,
          output: selected.rates.output,
        }
        source = openaiSnapshot.source
      }
    }
  }

  if (!matched || !rates) {
    return {
      matched: false,
      overridden: false,
      ruleKey: null,
      label,
      channel,
      currency: null,
      peak: null,
      longContext: false,
      fastApplied: false,
      multiplier: 1,
      rates: null,
      source: null,
      nativeCost: 0,
      cny: 0,
      usd: 0,
    }
  }

  const fastApplied = Boolean(record.fast && isChatGptChannel(record.provider))
  const multiplier = fastApplied ? fastMultiplier : 1
  const rawNative =
    (input * rates.input +
      cacheRead * rates.cacheRead +
      cacheWrite * rates.cacheWrite +
      output * rates.output) /
    1_000_000
  const nativeCost = rawNative * multiplier
  const cny = currency === 'CNY' ? nativeCost : nativeCost * rateUsdCny
  const usd = currency === 'USD' ? nativeCost : nativeCost / rateUsdCny

  return {
    matched: true,
    overridden,
    ruleKey,
    label,
    channel,
    currency,
    peak,
    longContext,
    fastApplied,
    multiplier,
    rates,
    source,
    nativeCost,
    cny,
    usd,
  }
}

/** Build catalog view for UI price table and override editor. */
export function pricingCatalog(config = DEFAULT_CONFIG, now = Date.now()) {
  const overrides = config?.models ?? {}
  const extraHolidays = Array.isArray(config?.extraHolidays) ? config.extraHolidays : []
  const items = []

  for (const rule of deepseekRules) {
    if (rule.key === 'deepseek-v4-flash') continue // legacy alias folded into deepseek-flash
    const eraOff = rule.eras.find(e => e.sinceMs === DS_V4_TOU_SINCE_MS && e.peak === false) ?? rule.eras.find(e => e.peak === false) ?? rule.eras[0]
    const eraPeak = rule.eras.find(e => e.sinceMs === DS_V4_TOU_SINCE_MS && e.peak === true) ?? rule.eras.find(e => e.peak === true)
    const current = selectEra(rule, now, extraHolidays)
    const override = overrides[rule.key]
    items.push({
      key: rule.key,
      label: override?.label || rule.label,
      channel: 'deepseek',
      currency: override?.currency ?? 'CNY',
      overridden: Boolean(override),
      supportsPeak: true,
      currentPeak: isDeepSeekPeak(now, { extraHolidays }),
      offPeak: {
        input: override ? override.input : eraOff.input,
        cacheRead: override ? override.cacheRead : eraOff.cacheRead,
        cacheWrite: override ? (override.cacheWrite ?? override.input) : eraOff.cacheWrite,
        output: override ? override.output : eraOff.output,
      },
      peak: eraPeak ? {
        input: override ? override.input * (override.peakMultiplier ?? 1) : eraPeak.input,
        cacheRead: override ? override.cacheRead * (override.peakMultiplier ?? 1) : eraPeak.cacheRead,
        cacheWrite: override ? (override.cacheWrite ?? override.input) * (override.peakMultiplier ?? 1) : eraPeak.cacheWrite,
        output: override ? override.output * (override.peakMultiplier ?? 1) : eraPeak.output,
      } : null,
      active: override ? {
        input: override.input,
        cacheRead: override.cacheRead,
        cacheWrite: override.cacheWrite ?? override.input,
        output: override.output,
      } : {
        input: current.input,
        cacheRead: current.cacheRead,
        cacheWrite: current.cacheWrite,
        output: current.output,
      },
      tiers: null,
      source: override ? 'override' : current.source,
    })
  }

  for (const entry of openaiSnapshot.models) {
    const id = entry.id.toLowerCase()
    const override = overrides[id]
    items.push({
      key: id,
      label: override?.label || entry.id,
      channel: 'chatgpt',
      currency: override?.currency ?? 'USD',
      overridden: Boolean(override),
      supportsPeak: false,
      currentPeak: false,
      offPeak: null,
      peak: null,
      active: override ? {
        input: override.input,
        cacheRead: override.cacheRead,
        cacheWrite: override.cacheWrite ?? override.input,
        output: override.output,
      } : {
        input: entry.cost.input,
        cacheRead: entry.cost.cacheRead,
        cacheWrite: entry.cost.cacheWrite,
        output: entry.cost.output,
      },
      tiers: entry.cost.tiers ?? null,
      source: override ? 'override' : openaiSnapshot.source,
    })
  }

  const knownKeys = new Set(items.map(i => i.key))
  for (const [key, override] of Object.entries(overrides)) {
    if (knownKeys.has(key)) continue
    items.push({
      key,
      label: override.label || key,
      channel: 'custom',
      currency: override.currency === 'CNY' ? 'CNY' : 'USD',
      overridden: true,
      supportsPeak: Number.isFinite(override.peakMultiplier) && override.peakMultiplier > 1,
      currentPeak: false,
      offPeak: null,
      peak: null,
      active: {
        input: override.input,
        cacheRead: override.cacheRead,
        cacheWrite: override.cacheWrite ?? override.input,
        output: override.output,
      },
      tiers: null,
      source: 'override',
    })
  }

  return {
    rateUsdCny: Number.isFinite(config?.rateUsdCny) && config.rateUsdCny > 0 ? config.rateUsdCny : DEFAULT_RATE_USD_CNY,
    fastMultiplier: Number.isFinite(config?.fastMultiplier) && config.fastMultiplier > 0 ? config.fastMultiplier : DEFAULT_FAST_MULTIPLIER,
    openaiSource: openaiSnapshot.source,
    items,
  }
}
