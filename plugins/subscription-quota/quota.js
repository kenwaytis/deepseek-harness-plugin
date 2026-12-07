const usageUrl = 'https://chatgpt.com/backend-api/wham/usage'
const maxEpochSeconds = 4_102_444_800 // 2100-01-01; reject mixed timestamp units.

export class QuotaError extends Error {
  constructor(code) {
    super(code)
    this.code = code
  }
}

function parseWindow(row) {
  if (row == null) return null
  const { used_percent, limit_window_seconds, reset_at } = row
  if (!Number.isFinite(used_percent) || used_percent < 0 || used_percent > 100 ||
      !Number.isSafeInteger(limit_window_seconds) || limit_window_seconds <= 0 ||
      (reset_at != null && (!Number.isSafeInteger(reset_at) || reset_at <= 0 || reset_at >= maxEpochSeconds))) {
    throw new QuotaError('unavailable')
  }
  return {
    seconds: limit_window_seconds,
    remaining: 100 - used_percent,
    resetsAt: reset_at == null ? null : reset_at * 1000,
  }
}

export function parseQuota(body, observedAt = Date.now()) {
  const main = body?.rate_limit
  if (!main || typeof main !== 'object' || Array.isArray(main)) throw new QuotaError('unavailable')
  // Do not merge app limits, credits, spend controls or additional model buckets.
  const windows = [parseWindow(main.primary_window), parseWindow(main.secondary_window)]
    .filter(Boolean).sort((a, b) => a.seconds - b.seconds)
  if (!windows.length) throw new QuotaError('unavailable')
  return { observedAt, windows }
}

export async function readQuota(grant, signal, fetchUsage = fetch, now = Date.now) {
  const response = await fetchUsage(usageUrl, {
    method: 'GET', redirect: 'error', signal,
    headers: {
      accept: 'application/json', 'cache-control': 'no-store',
      authorization: `Bearer ${grant.access}`, 'chatgpt-account-id': grant.accountId,
    },
  })
  if (!response.ok) {
    await response.body?.cancel().catch(() => {})
    throw new QuotaError(response.status === 401 ? 'reauthorize' : response.status === 429 ? 'throttled' : 'unavailable')
  }
  return parseQuota(await response.json(), now())
}
