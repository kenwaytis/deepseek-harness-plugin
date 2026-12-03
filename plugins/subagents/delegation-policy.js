import { scopeChainOf, scopeOf } from '@deepseek-ai/dsh-scope'

// Identify DSH's dispatchers by their owning plugin, not by one preset's
// spelling of `toolName`. Keep the activation service and control tools intact.
const dispatchers = new Map([
  ['tool-subagent', 'subagent'],
  ['tool-workflow', 'workflow'],
  ['tool-ralph', 'ralph'],
])

export function restrictDelegation(ctx) {
  const policies = new Map()
  function refresh(agent) {
    if (agent.session.header.delegationDepth > 0) return
    const scopes = new Set([undefined, ...scopeChainOf(agent)])
    const deny = new Set(), standaloneGuidance = new Set()
    for (const runtime of ctx.registry.values()) {
      const fallback = dispatchers.get(runtime.name)
      if (!fallback) continue
      for (const fiber of runtime.fibers) {
        if (fiber.uid === null || !scopes.has(scopeOf(fiber.ctx))) continue
        const config = fiber.effectiveConfig ?? fiber.config
        const name = config?.toolName ?? fallback
        deny.add(name)
        if (runtime.name !== 'tool-subagent') standaloneGuidance.add(`tool:${name}`)
        else if (config?.modelDiscovery) deny.add('list_subagent_models')
      }
    }
    const signature = JSON.stringify([[...deny].sort(), [...standaloneGuidance].sort()])
    const previous = policies.get(agent)
    if (previous?.signature === signature) return
    const dispose = agent.ctx.effect(function* () {
      if (deny.size) yield agent.ctx.tools.restrict({ deny: [...deny] })
      // Workflow and Ralph publish unconditional prompt sections separately
      // from their tools. Do not advertise an entry the model cannot call.
      for (const name of standaloneGuidance)
        yield agent.ctx.systemPrompt.section({ name, order: 0, text: '' })
    })
    policies.set(agent, { signature, dispose })
    previous?.dispose()
  }
  function refreshAll() { for (const agent of ctx.agents.list()) refresh(agent) }
  ctx.effect(() => () => {
    for (const { dispose } of policies.values()) dispose()
    policies.clear()
  })
  ctx.on('agent/created', ({ agent }) => refresh(agent))
  ctx.on('agent/disposed', ({ agent }) => {
    policies.get(agent)?.dispose()
    policies.delete(agent)
  })
  ctx.on('agent-preset/selected', (id) => {
    const agent = ctx.agents.get(id)
    if (agent) refresh(agent)
  })
  // A preset revision or Host dispatcher may load/unload after an Agent.
  ctx.on('internal/status', (fiber) => {
    if (dispatchers.has(fiber.runtime?.name)) refreshAll()
  })
  refreshAll()
}
