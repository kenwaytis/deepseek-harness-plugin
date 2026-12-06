import { credentialRef } from '@deepseek-ai/dsh-credentials'

// Only safe connection facts leave the Host. Keys stay in the credential store.
export function installChannels(ctx, invalidate) {
  const lifetime = new AbortController(), jobs = new Set()
  ctx.effect(() => async () => { lifetime.abort(); await Promise.allSettled([...jobs]) })
  const apiEntry = () => ctx.llm.listConfigurableProviders().find(p => p.provider === 'deepseek-official')
  function apiSettings() {
    const entry = apiEntry()
    if (!entry) return undefined
    const settings = ctx.settings.describe({ redactSecrets: true }).find(s => s.ns === entry.settingsNs)
    let value = settings?.value
    for (const segment of entry.settingsPath ?? []) value = value?.[segment]
    if (!value?.apiKeyEnv) return undefined
    return { ref: credentialRef(value.apiKeyEnv), baseURL: value.baseURL, revision: settings.revision }
  }
  async function state() {
    const api = apiSettings(), credentials = ctx.get('credentials'), chat = ctx.get('paidaxChatgpt')
    return {
      api: api && credentials ? { ...api, credential: await credentials.describe(api.ref) } : null,
      chatgpt: chat ? await chat.operate({ action: 'state' }) : null,
    }
  }
  ctx.connection.fetch.register({ path: '/api/paidax-model-center/channels', methods: ['POST'], requestBody: 'buffered', async fetch(req) {
    const reply = (data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } })
    if (req.headers.get('content-type')?.split(';')[0] !== 'application/json') return reply({ error: 'JSON required' }, 415)
    const job = (async () => {
    try {
      lifetime.signal.throwIfAborted()
      const input = await req.json()
      if (input.action === 'chatgpt') {
        const channel = ctx.get('paidaxChatgpt')
        if (!channel) throw Error('ChatGPT channel plugin is not installed or enabled')
        if (!['state', 'login', 'cancel', 'callback', 'refresh', 'disconnect'].includes(input.request?.action)) throw Error('Invalid channel operation')
        await channel.operate(input.request, AbortSignal.any([req.signal, lifetime.signal]))
        invalidate()
      } else if (input.action === 'api-key') {
        const api = apiSettings(), credentials = ctx.get('credentials')
        if (!api || !credentials) throw Error('DeepSeek API credentials are unavailable')
        if (api.ref !== input.ref || api.revision !== input.revision) throw Error('Connection settings changed; refresh before replacing the key')
        const description = await credentials.describe(api.ref)
        if (!description.writable) throw Error('Credential storage is read-only')
        if (input.remove === true) await credentials.unset(api.ref)
        else {
          const key = typeof input.value === 'string' ? input.value.trim() : ''
          if (!key || key.length > 8192 || !/^[\x21-\x7e]+$/.test(key) || /^(?:[A-Z_][A-Z0-9_]*=|["'])/.test(key)) throw Error('Enter an API key, not an environment assignment')
          await credentials.set(api.ref, key)
        }
        invalidate()
      } else if (input.action !== 'state') throw Error('Unknown channel operation')
      return reply(await state())
    } catch (e) { return reply({ error: e.message }, 400) }
    })()
    jobs.add(job)
    try { return await job } finally { jobs.delete(job) }
  } })
}
