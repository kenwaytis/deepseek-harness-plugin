import test from 'node:test'
import assert from 'node:assert/strict'
import { initialState } from '../plugins/subagents/config.js'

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
    const { roles } = await initialState(host(settings))
    assert.deepEqual(
      roles.map((r) => r.id),
      ['commit-log', 'scout'],
    )
    assert.deepEqual(
      roles.map((r) => r.route),
      roles.map((_, i) =>
        provider
          ? { provider, model: models[i], reasoningEffort: effort }
          : null,
      ),
    )
  }
})
