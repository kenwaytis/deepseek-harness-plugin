import { getSupportedThinkingLevels } from '@earendil-works/pi-ai'
import { z } from 'zod'
import snapshot from './openai-catalog.json' with { type: 'json' }
import subscriptionSnapshot from './subscription-catalog.json' with { type: 'json' }

const catalog = new Map([...snapshot.models, ...subscriptionSnapshot.models].map((m) => [m.id, m]))
// The adapter's native levels, not a list inferred from model names. Harness
// modes (ultra/persistent) must never enter this ordinary-effort mapping.
export const levels = ['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max']
const positive = z.number().int().positive()
export const catalogRowSchema = z.object({
  id: z.string().min(1), name: z.string().min(1),
  metadata: z.object({
    context_window: positive.optional(),
    max_output_tokens: positive.optional(),
    max_context_window: positive.optional(),
    default_reasoning_level: z.string().optional(),
    supported_reasoning_levels: z.array(z.object({ effort: z.string() })).optional(),
    input_modalities: z.array(z.string()).optional(),
    supports_parallel_tool_calls: z.boolean().optional(),
    supports_reasoning_effort_updates: z.boolean().optional(),
    service_tiers: z.array(z.object({ id: z.string() })).optional(),
  }).optional(),
})

export function catalogRow(entry) {
  const metadata = {}
  // Nullable/malformed optional fields do not erase usable static capabilities.
  for (const [key, schema] of Object.entries(catalogRowSchema.shape.metadata.unwrap().shape)) {
    const parsed = schema.safeParse(entry[key])
    if (parsed.success && parsed.data !== undefined) metadata[key] = parsed.data
  }
  if (metadata.supported_reasoning_levels) {
    metadata.supported_reasoning_levels = metadata.supported_reasoning_levels
      .filter(x => levels.includes(x.effort) || x.effort === 'none')
  }
  return catalogRowSchema.parse({ id: entry.slug, name: entry.display_name,
    ...(Object.keys(metadata).length ? { metadata } : {}) })
}

const preset = {
  contextWindow: 272000, reasoning: true,
  thinkingLevelMap: { off: null, minimal: null, low: 'low', medium: 'medium', high: 'high', xhigh: 'xhigh', max: 'max' },
  input: ['text'], maxTokens: 4096,
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
}
const wireEffort = (level) => level === 'off' ? 'none' : level

// One descriptor drives settings, the native picker, compaction and transport.
// User overrides > account metadata > bundled subscription defaults > preset.
export function capabilities(id, override = {}, metadata = {}) {
  const known = catalog.get(id), base = known ?? preset
  const declared = metadata.supported_reasoning_levels?.map(x => x.effort)
  const defaults = declared === undefined
    ? (base.reasoning ? getSupportedThinkingLevels(base) : [])
    : levels.filter(x => declared.includes(x) || (x === 'off' && declared.includes('none')))
  const efforts = (override.efforts ?? defaults).filter(x => levels.includes(x))
  const contextWindow = metadata.context_window ?? base.contextWindow
  const model = {
    ...base,
    contextWindow: override.contextWindow ?? contextWindow,
    maxTokens: metadata.max_output_tokens ?? base.maxTokens,
    input: metadata.input_modalities?.filter(x => x === 'text' || x === 'image') ?? base.input,
    reasoning: efforts.some(x => x !== 'off'),
    thinkingLevelMap: Object.fromEntries(levels.map(x => [x, efforts.includes(x)
      ? (declared === undefined ? base.thinkingLevelMap?.[x] ?? wireEffort(x) : wireEffort(x)) : null])),
    compat: { ...base.compat,
      ...(metadata.supports_reasoning_effort_updates === undefined ? {} : { supportsMidConvoEffort: metadata.supports_reasoning_effort_updates }),
    },
  }
  const preferred = metadata.default_reasoning_level ?? base.defaultReasoningLevel
  const defaultEffort = preferred === 'none' ? 'off' : preferred
  // If an override removes the upstream default, use an actually offered level.
  const effectiveDefault = !levels.includes(defaultEffort) ? undefined
    : efforts.includes(defaultEffort) ? defaultEffort : efforts[0]
  const supportsFast = metadata.service_tiers === undefined ? true
    : metadata.service_tiers.some(x => x.id === 'priority')
  return {
    model: { ...model, defaultReasoningLevel: effectiveDefault,
      supportsParallelToolCalls: metadata.supports_parallel_tool_calls ?? base.supportsParallelToolCalls,
      supportsFast },
    view: {
      contextWindow: model.contextWindow, maxTokens: model.maxTokens, efforts,
      choices: levels.filter(x => defaults.includes(x) || efforts.includes(x)),
      source: Object.keys(metadata).length ? 'account' : known ? 'catalog' : 'preset',
      custom: Object.keys(override).length > 0,
      defaultEffort: effectiveDefault,
      maxContextWindow: metadata.max_context_window ?? base.maxContextWindow,
      supportsFast,
    },
    defaults: { contextWindow, efforts: defaults },
  }
}
