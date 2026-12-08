const RESET_JITTER_MS = 120_000
const MAX_SNAPSHOTS_PER_WINDOW = 250

/** Normalize and append one ChatGPT quota reading into persisted calibration history. */
export function recordQuotaSnapshots(existing, reading) {
  if (!reading?.windows?.length || !Number.isFinite(reading.observedAt)) return existing
  const base = Array.isArray(existing) ? existing : []
  const additions = []
  for (const win of reading.windows) {
    if (!Number.isSafeInteger(win.seconds) || win.seconds <= 0 || !Number.isFinite(win.remaining)) continue
    const usedPercent = Math.max(0, Math.min(100, 100 - win.remaining))
    const resetsAt = Number.isFinite(win.resetsAt) ? win.resetsAt : null
    const duplicate = base.some(s =>
      s.windowSeconds === win.seconds &&
      Math.abs(s.observedAt - reading.observedAt) < 1000 &&
      s.usedPercent === usedPercent &&
      s.resetsAt === resetsAt)
    if (duplicate) continue
    additions.push({
      windowSeconds: win.seconds,
      resetsAt,
      usedPercent,
      remaining: win.remaining,
      observedAt: reading.observedAt,
    })
  }
  if (!additions.length) return existing
  const next = [...base, ...additions].sort((a, b) => a.observedAt - b.observedAt)
  // Keep up to MAX_SNAPSHOTS_PER_WINDOW per distinct windowSeconds.
  const counts = new Map()
  const trimmed = []
  for (let i = next.length - 1; i >= 0; i--) {
    const item = next[i]
    const n = (counts.get(item.windowSeconds) ?? 0) + 1
    if (n <= MAX_SNAPSHOTS_PER_WINDOW) {
      counts.set(item.windowSeconds, n)
      trimmed.push(item)
    }
  }
  return trimmed.reverse()
}

function sameResetWindow(prev, curr) {
  if (curr.usedPercent < prev.usedPercent) return false
  if (prev.resetsAt != null && curr.resetsAt != null) {
    if (Math.abs(curr.resetsAt - prev.resetsAt) > RESET_JITTER_MS) return false
    return curr.observedAt <= curr.resetsAt + RESET_JITTER_MS
  }
  if (prev.resetsAt == null && curr.resetsAt == null) {
    return curr.observedAt - prev.observedAt <= curr.windowSeconds * 1000
  }
  return false
}

function sumChatGptEvents(events, startMs, endMs) {
  let usd = 0
  let tokens = 0
  let requests = 0
  let fastRequests = 0
  for (const e of events) {
    if (e.time <= startMs || e.time > endMs) continue
    usd += e.usd
    tokens += e.tokens
    requests += 1
    if (e.fast) fastRequests += 1
  }
  return { usd, tokens, requests, fastRequests }
}

function weightedMedian(items) {
  if (!items.length) return null
  const sorted = [...items].sort((a, b) => a.impliedUsd - b.impliedUsd)
  const totalWeight = sorted.reduce((s, x) => s + x.dPct, 0)
  let acc = 0
  for (const item of sorted) {
    acc += item.dPct
    if (acc >= totalWeight / 2) return item.impliedUsd
  }
  return sorted.at(-1).impliedUsd
}

function selectCleanIntervals(intervals) {
  const clean = intervals.filter(x => x.dPct > 0 && x.dUsd > 0)
  if (!clean.length) return []
  const real = clean.filter(x => !x.synthetic)
  const pool = real.length ? real : clean
  if (pool.length < 3) return pool
  // External usage on web/CLI only inflates dPct without local spend, pulling
  // impliedUsd downward. Anchor against the upper 60% weighted by dPct.
  const sorted = [...pool].sort((a, b) => a.impliedUsd - b.impliedUsd)
  const topSlice = sorted.slice(Math.floor(sorted.length * 0.4))
  const anchor = weightedMedian(topSlice)
  const filtered = pool.filter(x => x.impliedUsd >= anchor * 0.5 && x.impliedUsd <= anchor * 2.2)
  return filtered.length ? filtered : pool
}

function confidenceOf(inliers) {
  if (!inliers.length) return 'none'
  const real = inliers.filter(x => !x.synthetic)
  const totalPct = inliers.reduce((s, x) => s + x.dPct, 0)
  if (real.length >= 2 && totalPct >= 8) return 'high'
  if (real.length >= 1 && totalPct >= 2) return 'medium'
  return 'low'
}

/**
 * Infer effective ChatGPT plan USD & token capacities per quota window by
 * pairing observed `used_percent` deltas with locally tracked ChatGPT cost.
 */
export function analyzeQuotaCalibration({ snapshots = [], chatgptEvents = [], currentQuota = null, now = Date.now() }) {
  const sortedEvents = [...chatgptEvents].sort((a, b) => a.time - b.time)
  const byWindow = new Map()
  for (const s of snapshots) {
    const list = byWindow.get(s.windowSeconds) ?? []
    list.push(s)
    byWindow.set(s.windowSeconds, list)
  }

  const liveWindows = new Map((currentQuota?.reading?.windows ?? []).map(w => [w.seconds, w]))
  for (const seconds of liveWindows.keys()) {
    if (!byWindow.has(seconds)) byWindow.set(seconds, [])
  }

  const results = []
  for (const [seconds, rows] of [...byWindow.entries()].sort((a, b) => a[0] - b[0])) {
    const sorted = [...rows].sort((a, b) => a.observedAt - b.observedAt)
    const intervals = []
    let ignoredExternal = 0

    for (let i = 0; i < sorted.length; i++) {
      const curr = sorted[i]
      const prev = i > 0 ? sorted[i - 1] : null
      if (!prev || !sameResetWindow(prev, curr)) {
        if (curr.usedPercent > 0 && curr.resetsAt != null) {
          const windowStart = curr.resetsAt - seconds * 1000
          if (curr.observedAt > windowStart && curr.observedAt <= curr.resetsAt + RESET_JITTER_MS) {
            const spend = sumChatGptEvents(sortedEvents, windowStart, curr.observedAt)
            if (spend.usd > 0) {
              intervals.push({
                startAt: windowStart,
                endAt: curr.observedAt,
                dPct: curr.usedPercent,
                dUsd: spend.usd,
                dTokens: spend.tokens,
                impliedUsd: (spend.usd / curr.usedPercent) * 100,
                impliedTokens: (spend.tokens / curr.usedPercent) * 100,
                synthetic: true,
              })
            } else {
              ignoredExternal += 1
            }
          }
        }
        continue
      }
      const dPct = curr.usedPercent - prev.usedPercent
      if (dPct <= 0) continue
      const spend = sumChatGptEvents(sortedEvents, prev.observedAt, curr.observedAt)
      if (spend.usd <= 0) {
        ignoredExternal += 1
        continue
      }
      intervals.push({
        startAt: prev.observedAt,
        endAt: curr.observedAt,
        dPct,
        dUsd: spend.usd,
        dTokens: spend.tokens,
        impliedUsd: (spend.usd / dPct) * 100,
        impliedTokens: (spend.tokens / dPct) * 100,
        synthetic: false,
      })
    }

    const inliers = selectCleanIntervals(intervals)
    const totalPct = inliers.reduce((s, x) => s + x.dPct, 0)
    const totalUsd = inliers.reduce((s, x) => s + x.dUsd, 0)
    const totalTokens = inliers.reduce((s, x) => s + x.dTokens, 0)
    const estimatedCapacityUsd = totalPct > 0 ? (totalUsd / totalPct) * 100 : null
    const estimatedCapacityTokens = totalPct > 0 ? (totalTokens / totalPct) * 100 : null

    const live = liveWindows.get(seconds) ?? sorted.at(-1) ?? null
    const activeRemaining = live ? live.remaining : null
    const activeUsedPercent = live ? (100 - live.remaining) : null
    const activeResetsAt = live?.resetsAt ?? null
    const windowStart = activeResetsAt != null
      ? activeResetsAt - seconds * 1000
      : now - seconds * 1000
    const windowLocal = sumChatGptEvents(sortedEvents, windowStart, now)

    results.push({
      seconds,
      remainingPercent: activeRemaining,
      usedPercent: activeUsedPercent,
      resetsAt: activeResetsAt,
      observedAt: live?.observedAt ?? currentQuota?.reading?.observedAt ?? null,
      windowLocalUsd: windowLocal.usd,
      windowLocalTokens: windowLocal.tokens,
      windowLocalRequests: windowLocal.requests,
      windowFastRequests: windowLocal.fastRequests,
      estimatedCapacityUsd,
      estimatedCapacityTokens,
      estimatedRemainingUsd: estimatedCapacityUsd != null && activeRemaining != null
        ? estimatedCapacityUsd * (activeRemaining / 100)
        : null,
      estimatedUsedUsd: estimatedCapacityUsd != null && activeUsedPercent != null
        ? estimatedCapacityUsd * (activeUsedPercent / 100)
        : null,
      sampleCount: inliers.length,
      totalObservedPercent: totalPct,
      ignoredExternalIntervals: ignoredExternal,
      confidence: confidenceOf(inliers),
    })
  }

  return results
}
