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

import { capabilities, catalogRow } from './capabilities.js'
// Catalog protocol compatibility, not a claim to be the Codex client.
export const catalogVersion = '0.177.3'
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
  constructor(config, requestContext, selectFast, onUsage, descriptors) {
    super(config)
    this.requestContext = requestContext
    this.selectFast = selectFast
    this.onUsage = onUsage
    this.descriptors = descriptors
  }

  describe(info, descriptor) {
    const effort = descriptor?.defaultReasoningLevel
    return {
      ...info,
      ...(info.reasoning && effort !== undefined ? { reasoning: { ...info.reasoning, defaultEffort: effort } } : {}),
    }
  }

  async resolveModel(...args) {
    return (await this.prepareCall(...args)).model
  }

  async *scoped(options, source) {
    // Capture once, before adapter I/O. Concurrent streams never share Fast,
    // and changing a switch cannot alter an already admitted request.
    const enabled = !options.purpose && options.supportsFast !== false && await this.selectFast(options)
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

  async *stream(options) {
    const call = await this.prepareCall(options.provider, options.model)
    yield* call.stream(options)
  }

  async prepareCall(...args) {
    const descriptor = this.descriptors().get(args[1])
    const call = await super.prepareCall(...args)
    return {
      ...call,
      model: this.describe(call.model, descriptor),
      stream: (options) => {
        const request = { ...options, supportsFast: descriptor?.supportsFast, reasoningEffort: options.reasoningEffort ?? descriptor?.defaultReasoningLevel }
        return classifySubscriptionErrors(this.scoped(request, call.stream))
      },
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
  let profiles, descriptors = new Map()
  const wireOptions = (model, options) => ({
    ...options,
    onPayload: async (body, m) => ({
      ...((await options?.onPayload?.(body, m)) ?? body),
      ...(model.supportsParallelToolCalls === undefined ? {} : { parallel_tool_calls: model.supportsParallelToolCalls }),
      ...(requestContext.getStore() === true && model.supportsFast ? { service_tier: 'priority' } : {}),
    }),
  })
  function build(rows) {
    const models = rows.map(({ id, name, metadata }) => ({
      ...capabilities(id, override(id), metadata).model,
      id,
      name,
      api: 'openai-responses',
      provider: route,
      baseUrl: endpoint,
    }))
    descriptors = new Map(models.map(model => [model.id, model]))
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
  }, requestContext, selectFast, event => ctx.emit?.('paidax-chatgpt/usage', event), () => descriptors)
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
      const r = await fetch(`${endpoint}/models?client_version=${catalogVersion}`, {
        headers: {
          ...attributionHeaders(),
          accept: 'application/json',
          authorization: `Bearer ${token}`,
        },
        redirect: 'error',
        cache: 'no-store',
        signal,
      })
      if (!r.ok) throw new Error(`ChatGPT 模型列表 HTTP ${r.status}`)
      const data = await r.json()
      if (!Array.isArray(data?.models))
        throw new Error('无效的 ChatGPT 模型列表')
      const rows = data.models
        .filter((x) => x?.visibility === 'list')
        .map(catalogRow)
      if (
        new Set(rows.map(x => x.id)).size !== rows.length ||
        rows.some(x => !x.id.trim() || !x.name.trim())
      )
        throw new Error('无效或重复的订阅模型')
      return rows
    },
  }
}
