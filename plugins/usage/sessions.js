function num(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0
}

function str(value) {
  return typeof value === 'string' && value.length > 0 ? value : null
}

function usageFromEvent(event) {
  if (event.type === 'assistant/message') {
    if (event.data?.usage && typeof event.data.usage === 'object') return event.data.usage
  }
  if (event.type === 'assistant/message' || event.type === 'assistant/attempt') {
    const stream = event.data?.stream
    if (Array.isArray(stream)) {
      for (let i = stream.length - 1; i >= 0; i--) {
        const record = stream[i]
        if (record?.type === 'chunk' && record.chunk?.type === 'usage' && record.chunk.usage) {
          return record.chunk.usage
        }
        if (record?.type === 'usage' && record.usage) return record.usage
      }
    }
  }
  if (event.type === 'assistant/chunk' && event.data?.chunk?.type === 'usage' && event.data.chunk.usage) {
    return event.data.chunk.usage
  }
  return null
}

/**
 * Extract billed token usage records from one session log while:
 * 1) carrying active route state across `inheritedEventCount` without double-counting forked history,
 * 2) honoring `llm/retry-started` + last-wins per `(turn, step)` attempt.
 */
export function extractSessionUsageRecords({ header, inheritedEventCount = 0, events = [] }) {
  const cut = Number.isSafeInteger(inheritedEventCount) && inheritedEventCount > 0 ? inheritedEventCount : 0
  let provider = null
  let model = null
  const records = []
  let lastSlot = null

  for (let i = 0; i < events.length; i++) {
    const event = events[i]
    if (!event || typeof event !== 'object') continue

    if (event.type === 'request/header') {
      const cfg = event.data?.header?.config
      provider = str(cfg?.provider) ?? provider
      model = str(cfg?.model) ?? model
      continue
    }

    if (i < cut) continue

    if (event.type === 'llm/retry-started') {
      const turn = num(event.data?.turn)
      const step = num(event.data?.step)
      if (lastSlot && lastSlot.turn === turn && lastSlot.step === step) {
        lastSlot = null
      }
      continue
    }

    if (event.type !== 'assistant/message' && event.type !== 'assistant/attempt' && event.type !== 'assistant/chunk') {
      continue
    }

    const usage = usageFromEvent(event)
    if (!usage) continue
    const turn = num(event.data?.turn)
    const step = num(event.data?.step)
    const time = typeof event.time === 'number' && event.time > 0 ? event.time : (header?.createdAt ?? 0)
    const entry = {
      time,
      turn,
      step,
      provider,
      model,
      input: num(usage.inputTokens),
      cacheRead: num(usage.cacheReadTokens),
      cacheWrite: num(usage.cacheWriteTokens),
      output: num(usage.outputTokens),
      isAttempt: event.type === 'assistant/attempt',
    }
    if (entry.input + entry.cacheRead + entry.cacheWrite + entry.output === 0 && !entry.model) continue

    if (lastSlot && lastSlot.turn === turn && lastSlot.step === step) {
      records[lastSlot.index] = entry
    } else {
      lastSlot = { turn, step, index: records.length }
      records.push(entry)
    }
  }

  return records
}

/**
 * Match ChatGPT Fast telemetry records onto extracted session records by
 * model + token counts + nearest timestamp (within 60s), consuming each Fast record once.
 */
export function attachFastFlags(records, fastEvents = []) {
  if (!fastEvents.length || !records.length) return records.map(r => ({ ...r, fast: false }))
  const remaining = fastEvents
    .filter(e => !e.purpose)
    .map((e, idx) => ({ ...e, idx, used: false }))
  return records.map(r => {
    if (r.provider !== 'paidax-chatgpt') return { ...r, fast: false }
    let best = null
    let bestDelta = Infinity
    for (const candidate of remaining) {
      if (candidate.used) continue
      if (candidate.model !== r.model) continue
      if (
        (candidate.usage?.inputTokens ?? 0) !== r.input ||
        (candidate.usage?.outputTokens ?? 0) !== r.output ||
        (candidate.usage?.cacheReadTokens ?? 0) !== r.cacheRead ||
        (candidate.usage?.cacheWriteTokens ?? 0) !== r.cacheWrite
      ) continue
      const delta = Math.abs((candidate.time ?? 0) - (r.time ?? 0))
      if (delta <= 60_000 && delta < bestDelta) {
        best = candidate
        bestDelta = delta
      }
    }
    if (best) {
      best.used = true
      return { ...r, fast: Boolean(best.fast) }
    }
    return { ...r, fast: false }
  })
}

/** Collect root session id + all descendant `subagent` session ids (never forks). */
export function descendantSessionIds(rootId, headers) {
  const byParent = new Map()
  for (const h of headers) {
    if (!h || h.origin !== 'subagent' || !h.parentSession) continue
    const children = byParent.get(h.parentSession) ?? []
    children.push(h.id)
    byParent.set(h.parentSession, children)
  }
  const ids = new Set([rootId])
  for (const id of ids) {
    for (const child of byParent.get(id) ?? []) ids.add(child)
  }
  return [...ids]
}
