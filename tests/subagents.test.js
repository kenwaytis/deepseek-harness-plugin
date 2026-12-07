import test from 'node:test'
import assert from 'node:assert/strict'
import { initialState, stateSchema } from '../plugins/subagents/config.js'

function host({ grant = false, account = false, key = false } = {}) {
  return {
    llm: {
      listProviders: () =>
        ['paidax-chatgpt', 'deepseek-account', 'deepseek-official'].map(
          (id) => ({ id }),
        ),
    },
    credentials: {
      listRecords: async () =>
        grant ? [{ key: 'paidax-chatgpt/subscription', kind: 'grant' }] : [],
    },
    get: () => ({
      routeKind: (id) => (id === 'deepseek-account' ? 'account' : 'api-key'),
      candidates: ({ billing }) => [
        { configured: async () => (billing === 'account' ? account : key) },
      ],
    }),
  }
}
test('decode saved v1 subagents without reseeding or losing custom settings', () => {
  const custom = { id: 'review', name: 'Review', description: 'Review changes',
    prompt: 'Review only', tools: ['read'], route: { provider: 'custom', model: 'reviewer' } }
  const current = { revision: 7, subagents: [custom] }
  assert.deepEqual(stateSchema.parse({ revision: 7, roles: [custom] }), current)
  assert.deepEqual(stateSchema.parse(current), current)
})

test('seed both subagents from subscribed ChatGPT, then authenticated DeepSeek, else inherit', async () => {
  for (const [settings, provider, models, effort] of [
    [
      { grant: true, account: true, key: true },
      'paidax-chatgpt',
      ['gpt-6.2-sol', 'gpt-6-luna'],
      'high',
    ],
    [
      { account: true, key: true },
      'deepseek-account',
      ['deepseek-flash', 'deepseek-flash'],
      'max',
    ],
    [
      { key: true },
      'deepseek-official',
      ['deepseek-flash', 'deepseek-flash'],
      'max',
    ],
    [{}, null, [], null],
  ]) {
    const { subagents } = await initialState(host(settings))
    assert.deepEqual(
      subagents.map((r) => r.id),
      ['commit-log', 'scout'],
    )
    assert.deepEqual(
      subagents.map((r) => r.route),
      subagents.map((_, i) =>
        provider
          ? { provider, model: models[i], reasoningEffort: effort }
          : null,
      ),
    )
  }
})
