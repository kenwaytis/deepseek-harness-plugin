import { getSupportedThinkingLevels } from '@earendil-works/pi-ai'
import snapshot from './openai-catalog.json' with { type: 'json' }

const catalog = new Map(snapshot.models.map((m) => [m.id, m]))
export const levels = [
  'off',
  'minimal',
  'low',
  'medium',
  'high',
  'xhigh',
  'max',
]
const preset = {
  contextWindow: 272000,
  reasoning: true,
  thinkingLevelMap: {
    off: null,
    minimal: null,
    low: 'low',
    medium: 'medium',
    high: 'high',
    xhigh: 'xhigh',
    max: 'max',
  },
  input: ['text'],
  maxTokens: 4096,
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
}

// One resolved descriptor drives the settings card, native picker, token meter and transport.
export function capabilities(id, override = {}) {
  const known = catalog.get(id),
    base = known ?? preset
  const defaults = base.reasoning ? getSupportedThinkingLevels(base) : []
  const efforts = override.efforts ?? defaults
  const model = {
    ...base,
    contextWindow: override.contextWindow ?? base.contextWindow,
  }
  if (override.efforts) {
    model.reasoning = efforts.some((x) => x !== 'off')
    model.thinkingLevelMap = Object.fromEntries(
      levels.map((x) => [
        x,
        efforts.includes(x)
          ? (base.thinkingLevelMap?.[x] ?? (x === 'off' ? 'none' : x))
          : null,
      ]),
    )
  }
  return {
    model,
    view: {
      contextWindow: model.contextWindow,
      efforts,
      choices: levels.filter(
        (x) => defaults.includes(x) || efforts.includes(x),
      ),
      source: known ? 'catalog' : 'preset',
      custom: Object.keys(override).length > 0,
    },
    defaults: { contextWindow: base.contextWindow, efforts: defaults },
  }
}
