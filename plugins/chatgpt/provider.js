import {
  builtinModels,
  builtinProviders,
} from '@earendil-works/pi-ai/providers/all'
import { credentialKey } from '@deepseek-ai/dsh-credentials'
import {
  attributionHeaders,
  LlmError,
  resolveImageAttachmentAccess,
  resolveRetryPolicy,
} from '@deepseek-ai/dsh-llm'
import { PiAiAdapter } from '@deepseek-ai/dsh-llm-pi-ai'
import { randomUUID } from 'node:crypto'
import { AsyncLocalStorage } from 'node:async_hooks'

import { capabilities } from './capabilities.js'
export const route = 'paidax-chatgpt'
const endpoint = 'https://api.openai.com/v1'
const grantKey = credentialKey(route, 'subscription'),
  deviceKey = credentialKey(route, 'device')
const label = 'ChatGPT 订阅'
const overloadMessage =
  /^(?:(?:Error Code )?[\w-]+:\s*)?Our servers are currently overloaded\. Please try again later\.$/i

async function* classifySubscriptionErrors(stream) {
  for await (const chunk of stream) {
    const reason = chunk.type === 'finish' ? chunk.reason : undefined
    if (
      reason?.kind === 'error' &&
      reason.failure.code === 'PI_AI_ERROR' &&
      overloadMessage.test(reason.failure.message.trim())
    ) {
      // Keep the provider message; the Agent's retry policy handles SERVER.
      yield {
        ...chunk,
        reason: { ...reason, failure: { ...reason.failure, code: 'SERVER' } },
      }
    } else yield chunk
  }
}

class SubscriptionAdapter extends PiAiAdapter {
  constructor(config, requestContext, selectFast, onUsage) {
    super(config)
    this.requestContext = requestContext
    this.selectFast = selectFast
    this.onUsage = onUsage
  }

  async *scoped(options, source) {
    // Capture once, before adapter I/O. Concurrent streams never share Fast,
    // and changing a switch cannot alter an already admitted request.
    const enabled = await this.selectFast(options)
    const iterator = source(options)[Symbol.asyncIterator]()
    let latestUsage
    try {
      while (true) {
        const next = await this.requestContext.run(enabled, () => iterator.next())
        if (next.done) return
        if (next.value?.type === 'usage' && next.value.usage) latestUsage = next.value.usage
        yield next.value
      }
    } finally {
      await this.requestContext.run(enabled, () => iterator.return?.())
      if (latestUsage && this.onUsage) {
        try {
          this.onUsage({
            time: Date.now(),
            sessionId: options.sessionId ?? null,
            model: options.model,
            purpose: options.purpose ?? null,
            fast: enabled === true,
            usage: {
              inputTokens: latestUsage.inputTokens ?? 0,
              outputTokens: latestUsage.outputTokens ?? 0,
              cacheReadTokens: latestUsage.cacheReadTokens ?? 0,
              cacheWriteTokens: latestUsage.cacheWriteTokens ?? 0,
            },
          })
        } catch { /* telemetry listeners stay isolated */ }
      }
    }
  }

  stream(options) {
    return classifySubscriptionErrors(this.scoped(options, value => super.stream(value)))
  }

  async prepareCall(...args) {
    const call = await super.prepareCall(...args)
    return {
      ...call,
      stream: (options) => classifySubscriptionErrors(this.scoped(options, call.stream)),
    }
  }
}

export function subscription(ctx, fast, override = () => undefined,
  selectFast = (options) => !options.purpose && fast(options.model)) {
  const requestContext = new AsyncLocalStorage()
  const base = builtinProviders().find((p) => p.id === 'openai')
  if (!base?.auth.oauth) throw new Error('pi-ai does not provide ChatGPT OAuth')
  const credentials = {
    async read(id) {
      if (id !== route) return
      const r = await ctx.credentials.readRecord(grantKey)
      return r?.kind === 'grant' && r.payload?.type === 'oauth'
        ? r.payload
        : undefined
    },
    async list() {
      return (await this.read(route))
        ? [{ providerId: route, type: 'oauth' }]
        : []
    },
    async modify(id, fn) {
      if (id !== route) throw new Error('Unexpected credential owner')
      const r = await ctx.credentials.modifyRecord(
        grantKey,
        async (current) => {
          const next = await fn(
            current?.kind === 'grant' ? current.payload : undefined,
          )
          if (next === undefined) return undefined
          if (next.type !== 'oauth')
            throw new Error('Only OAuth grants are accepted')
          return { kind: 'grant', payload: JSON.parse(JSON.stringify(next)) }
        },
      )
      return r?.payload
    },
    async delete(id) {
      if (id === route) await ctx.credentials.deleteRecord(grantKey)
    },
  }
  const auth = {
    credentials,
    authContext: { env: async () => undefined, fileExists: async () => false },
  }
  let profiles
  const wireOptions = (model, options) =>
    requestContext.getStore() === true
      ? {
          ...options,
          onPayload: async (body, m) => ({
            ...((await options?.onPayload?.(body, m)) ?? body),
            service_tier: 'priority',
          }),
        }
      : options
  function build(rows) {
    const models = rows.map(({ id, name }) => ({
      ...capabilities(id, override(id)).model,
      id,
      name,
      api: 'openai-responses',
      provider: route,
      baseUrl: endpoint,
    }))
    const piProvider = {
      id: route,
      name: label,
      baseUrl: endpoint,
      auth: { oauth: base.auth.oauth },
      getModels: () => models,
      stream: (m, c, o) =>
        base.stream({ ...m, provider: 'openai' }, c, wireOptions(m, o)),
      streamSimple: (m, c, o) =>
        base.streamSimple({ ...m, provider: 'openai' }, c, wireOptions(m, o)),
    }
    profiles = new Map([
      [
        route,
        {
          provider: route,
          displayName: label,
          piProvider,
          modelErrors: new Map(),
          configuredMaxTokens: new Map(),
          streamIdleTimeoutMs: 300000,
          maxRequestImageBytes: 20 * 1024 * 1024,
          maxRequestImages: 50,
          imageOffloadCountQuantum: 10,
          requestImageBudgetCount: 20,
          maxImageBytes: 1024 * 1024,
          requestImagePixelBudget: 2048 ** 2,
          requestImageMaxBytes: 786432,
          retryPolicy: resolveRetryPolicy(undefined, `${route} retryPolicy`),
        },
      ],
    ])
    return piProvider
  }
  const collection = builtinModels(auth)
  collection.clearProviders()
  collection.setProvider(build([]))
  const adapter = new SubscriptionAdapter({
    profiles: () => profiles,
    auth,
    async resolveApiKey() {
      if (!(await credentials.read(route)))
        throw new LlmError('请先登录 ChatGPT 订阅。', 'MISSING_CREDENTIAL')
      return undefined
    },
    resolveAttachments: () => ctx.get('attachments'),
    resolveImageAccess: (attachments, ref) =>
      resolveImageAttachmentAccess(
        attachments,
        (p) => ctx.get('fs')?.processPathFromHostPath(p),
        ref,
      ),
  }, requestContext, selectFast, event => ctx.emit?.('paidax-chatgpt/usage', event))
  return {
    adapter,
    build,
    connected: async () => Boolean(await credentials.read(route)),
    disconnect: () => credentials.delete(route),
    async login(interaction) {
      const device = await ctx.credentials.modifyRecord(
        deviceKey,
        async (existing) =>
          existing ?? { kind: 'grant', payload: { id: randomUUID() } },
      )
      await collection.login(route, 'oauth', interaction, {
        agentName: 'DeepSeek Harness',
        getDeviceId: () => device.payload.id,
      })
    },
    async discover(signal) {
      const token = (await collection.getAuth(route, { signal }))?.auth.apiKey
      if (!token) throw new Error('请先登录 ChatGPT 订阅。')
      const r = await fetch(`${endpoint}/models`, {
        headers: {
          ...attributionHeaders(),
          accept: 'application/json',
          authorization: `Bearer ${token}`,
        },
        redirect: 'error',
        signal,
      })
      if (!r.ok) throw new Error(`ChatGPT 模型列表 HTTP ${r.status}`)
      const data = await r.json()
      if (!Array.isArray(data?.models))
        throw new Error('无效的 ChatGPT 模型列表')
      const rows = data.models
        .filter((x) => x.visibility === 'list')
        .map((x) => ({ id: x.slug, name: x.display_name }))
      if (
        !rows.length ||
        rows.some(
          (x) =>
            typeof x.id !== 'string' ||
            !x.id ||
            typeof x.name !== 'string' ||
            !x.name,
        )
      )
        throw new Error('没有可用的订阅模型')
      return rows
    },
  }
}
