// Provider/model pairs are opaque identities; never split IDs on '/'.
export const modelKey = (provider, model) => JSON.stringify([provider, model])
export const sameRoute = (a, b) => a?.provider === b?.provider && a?.model === b?.model
export const channelEffort = (provider) =>
  ['deepseek-account', 'deepseek-official'].includes(provider) ? 'max'
    : provider === 'paidax-chatgpt' ? 'high' : undefined

export function defaultEffort(provider, info, preference = {}) {
  const supported = info.reasoning?.efforts ?? []
  if (!supported.length) return { source: 'unsupported' }
  const wanted = preference.effort || channelEffort(provider)
  if (wanted && supported.some(({ id }) => id === wanted))
    return { effort: wanted, source: preference.effort ? 'custom' : 'channel' }
  return {
    effort: info.reasoning.defaultEffort,
    source: 'model',
    ...(wanted ? { unavailable: wanted } : {}),
  }
}

export function titleEffort(info, requested = 'lowest') {
  const efforts = info.reasoning?.efforts ?? []
  if (!efforts.length) {
    if (!['lowest', 'default'].includes(requested)) throw Error('This title model does not support reasoning')
    return undefined
  }
  if (requested === 'lowest') return efforts.find(e => e.id === 'off')?.id ?? efforts[0].id
  if (requested === 'default') return info.reasoning.defaultEffort
  if (!efforts.some(e => e.id === requested)) throw Error('The title reasoning level is no longer available')
  return requested
}

export function orderedModels(models, preferences, { includeHidden = false, query = '' } = {}) {
  const q = query.trim().toLocaleLowerCase()
  return models.filter(m => (includeHidden || !preferences[m.key]?.hidden)
    && (!q || `${m.name} ${m.providerName} ${m.id}`.toLocaleLowerCase().includes(q)))
    .toSorted((a, b) => Number(!!preferences[b.key]?.favorite) - Number(!!preferences[a.key]?.favorite)
      || (preferences[a.key]?.order ?? 0) - (preferences[b.key]?.order ?? 0))
}

export function fastForRequest(options, readSession, readDefault) {
  // Auxiliary titles/compaction never inherit a conversation's Fast selection.
  if (options.purpose) return false
  const saved = options.sessionId ? readSession(options.sessionId) : undefined
  return sameRoute(saved, options) ? saved.enabled : readDefault(options.provider, options.model)
}
