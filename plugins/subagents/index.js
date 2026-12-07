import { restrictDelegation } from './delegation-policy.js'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { defineDomain, domainTable } from '@deepseek-ai/dsh-storage-domain'
import {
  initialState,
  preset,
  subagentSchema,
  stateSchema,
  toolNames,
} from './config.js'

export const name = 'paidax-subagents'
export const inject = [
  'tools',
  'agents',
  'systemPrompt',
  'agentPresets',
  'subagents',
  'llm',
  'credentials',
  'storageDomain',
  'connection',
]
const domain = defineDomain({
  name: 'paidax_subagents',
  version: 2,
  compatibleVersions: [1],
  tables: { config: domainTable(stateSchema) },
})
const textOutput = {
  schema: { type: 'string' },
  render: (_, text) => [{ type: 'text', text }],
}
export async function apply(ctx) {
  const db = await ctx.storageDomain.open(domain),
    table = db.table('config')
  const mounts = new Map()
  let state = table.get('profile'),
    queue = Promise.resolve(),
    closing = false
  // Serialize revisions, profile writes and activation admission, not child execution.
  function serial(fn) {
    const result = queue.then(() => {
      if (closing) throw Error('Subagents unloaded')
      return fn()
    })
    queue = result.catch(() => {})
    return result
  }
  ctx.effect(() => async () => {
    closing = true
    await queue
    for (const dispose of mounts.values()) await dispose()
    await db.close()
  })
  async function mount(subagent) {
    const definition = preset(subagent)
    mounts.set(subagent.id, await ctx.agentPresets.register(definition))
  }
  async function unmount(id) {
    const dispose = mounts.get(id)
    mounts.delete(id)
    await dispose?.()
  }
  // Restore declarations at boot for native child-session restoration. On a new
  // profile defer account detection until first use, after provider registration.
  for (const subagent of state?.subagents ?? []) await mount(subagent)
  async function ready() {
    if (state) return state
    const seeded = await initialState(ctx)
    try {
      for (const r of seeded.subagents) await mount(r)
      await table.put('profile', seeded)
    } catch (e) {
      for (const r of seeded.subagents) await unmount(r.id)
      throw e
    }
    return (state = seeded)
  }
  restrictDelegation(ctx)
  ctx.tools.register(
    defineTool({
      name: 'list_subagent_presets',
      description:
        'List configured native subagents and their responsibilities before delegating. No task is started.',
      parameters: {},
      output: textOutput,
      execute: () =>
        serial(async () =>
          (await ready()).subagents
            .map((r) => `${r.id}: ${r.description}`)
            .join('\n'),
        ),
    }),
  )
  ctx.tools.register(
    defineTool({
      name: 'delegate_subagent',
      description:
        'Delegate a self-contained task to one configured native subagent. Choose an id from list_subagent_presets. It receives no parent transcript. Completion is delivered to you; do not poll.',
      parameters: {
        subagent: { type: 'string', required: true },
        task: { type: 'string', required: true },
      },
      output: {
        schema: {
          type: 'object',
          additionalProperties: false,
          properties: {
            kind: { type: 'string', const: 'activation', required: true },
            name: { type: 'string', required: true },
          },
        },
        render: (_, v) => [
          { type: 'text', text: `Started subagent ${v.name}` },
        ],
        presentationMeta: (_, v) => v,
      },
      isConcurrencySafe: () => true,
      execute: (args, { agent, signal }) =>
        serial(async () => {
          if (
            Object.keys(args).some(
              (key) => key !== 'subagent' && key !== 'task',
            )
          )
            throw Error('Only subagent and task may be supplied.')
          const { subagent: id, task } = args
          const subagent = (await ready()).subagents.find((r) => r.id === id)
          if (!subagent || !task.trim() || !agent)
            throw Error(
              'A configured subagent, calling agent and non-empty task are required.',
            )
          signal.throwIfAborted()
          const { name } = await ctx.subagents.startActivation({
            provider: 'spawn',
            agentPreset: preset(subagent).id,
            parent: agent,
            signal,
            delivery: 'parent',
            maxDepth: ctx.subagents.resolveMaxDepth(),
            label: subagent.name,
            ...(subagent.route ? { agentOptions: subagent.route } : {}),
            prompt: [{ type: 'text', text: task }],
          })
          return { kind: 'activation', name }
        }),
    }),
  )
  async function save(input, signal) {
    await ready()
    if (input.revision !== state.revision)
      throw Error('Configuration changed. Reopen the page and try again.')
    const subagent = subagentSchema.parse(input.subagent),
      previous = state.subagents.find((r) => r.id === subagent.id)
    if (Boolean(previous) !== (input.action === 'update'))
      throw Error('Subagent id not available')
    if (
      subagent.route &&
      JSON.stringify(subagent.route) !== JSON.stringify(previous?.route)
    )
      await ctx.llm.resolveCallConfig(subagent.route, signal)
    const next = {
      revision: state.revision + 1,
      subagents: previous
        ? state.subagents.map((r) => (r.id === subagent.id ? subagent : r))
        : [...state.subagents, subagent],
    }
    await unmount(subagent.id)
    try {
      await mount(subagent)
      const resolved = await ctx.agentPresets.resolve(preset(subagent).id)
      if (resolved.broken) throw Error(resolved.broken)
      await table.put('profile', next)
    } catch (e) {
      await unmount(subagent.id)
      if (previous) await mount(previous)
      throw e
    }
    state = next
    return view()
  }
  const view = () => ({
    ...state,
    tools: toolNames,
    providers: ctx.llm.listProviders().map(({ id, name }) => ({ id, name })),
  })
  ctx.connection.fetch.register({
    path: '/api/paidax-subagents',
    methods: ['POST'],
    requestBody: 'buffered',
    async fetch(req) {
      const reply = (body, status = 200) =>
        Response.json(body, {
          status,
          headers: { 'cache-control': 'no-store' },
        })
      if (req.headers.get('content-type')?.split(';')[0] !== 'application/json')
        return reply({ error: 'JSON required' }, 415)
      try {
        const input = await req.json()
        if (input.action === 'state')
          return reply(
            await serial(async () => {
              await ready()
              return view()
            }),
          )
        if (input.action === 'models')
          return reply(
            (await ctx.llm.listModels(input.provider)).map(({ id, name }) => ({
              id,
              name,
            })),
          )
        if (input.action === 'efforts')
          return reply(
            (
              await ctx.llm.resolveModelInfo(
                input.provider,
                input.model,
                req.signal,
              )
            ).reasoning?.efforts.map(({ id }) => id) ?? [],
          )
        if (input.action === 'create' || input.action === 'update')
          return reply(await serial(() => save(input, req.signal)))
        return reply({ error: 'Unknown action' }, 400)
      } catch (e) {
        return reply({ error: e.message }, 400)
      }
    },
  })
}
