import { credentialKey } from '@deepseek-ai/dsh-credentials'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { openaiCodexProvider } from '@earendil-works/pi-ai/providers/openai-codex'
import { QuotaError } from './quota.js'
import { createQuotaService } from './service.js'

export const name = 'paidax-subscription-quota'
export const inject = ['credentials', 'connection']
export const quotaKey = credentialKey(name, 'chatgpt-quota')
export const path = '/api/paidax-subscription-quota'
const browserActions = new Set(['state', 'open', 'refresh', 'authorize', 'cancel', 'disconnect'])

export function apply(ctx) {
  const quota = createQuotaService({
    credentials: ctx.credentials, key: quotaKey, oauth: openaiCodexProvider().auth.oauth,
    async channelState() {
      const channel = ctx.get('paidaxChatgpt')
      if (!channel) return 'missing'
      try { return (await channel.operate({ action: 'state' })).connected ? 'ready' : 'disconnected' }
      catch { return 'missing' }
    },
  })
  ctx.effect(() => quota.close)
  ctx.provide?.('paidaxSubscriptionQuota', {
    operate: action => quota.operate(action),
    subscribe: listener => quota.subscribe(listener),
  })
  ctx.connection.fetch.register({ path, methods: ['POST'], requestBody: 'buffered', async fetch(req) {
    const reply = (value, status = 200) => Response.json(value, { status, headers: { 'cache-control': 'no-store' } })
    if (req.headers.get('content-type')?.split(';')[0] !== 'application/json') return reply({ error: 'invalidAction' }, 415)
    let action
    try {
      const text = await req.text()
      if (text.length > 256) return reply({ error: 'invalidAction' }, 413)
      const input = JSON.parse(text)
      if (input && Object.keys(input).length === 1) action = input.action
    } catch { /* invalid request */ }
    if (!browserActions.has(action)) return reply({ error: 'invalidAction' }, 400)
    try { return reply(await quota.operate(action, { browser: true })) }
    catch (cause) { return reply({ error: cause instanceof QuotaError ? cause.code : 'unavailable' }, 400) }
  } })
  ctx.inject(['tools'], scope => {
    scope.effect(() => scope.tools.register(defineTool({
      name: 'subscription_quota', deferLoading: true,
      description: 'Read the ChatGPT plan quota last fetched by the subscription quota plugin, or refresh it. This reports account-wide plan windows, not the app-specific cap. Cannot authorize or disconnect an account.',
      parameters: { action: { type: 'string', enum: ['state', 'refresh'], required: true } },
      output: { schema: { type: 'string' }, render: (_, value) => [{ type: 'text', text: value }] },
      async execute({ action }) {
        if (!['state', 'refresh'].includes(action)) throw new Error('Expected state or refresh')
        return JSON.stringify(await quota.operate(action))
      },
    })))
  })
}
