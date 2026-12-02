import { registerRead } from './read.js'
import { registerEdit } from './edit.js'

export const name = 'paidax-agent-files'
export const inject = ['tools', 'fs', 'workingDirectory', 'systemPrompt']
export function apply(ctx) {
  // Mask only the Desktop host capability, never other modes or dynamic MCP tools.
  // The host tool may be published after the preset tree was constructed.
  let masked = false
  const maskIfPresent = () => {
    if (!masked && ctx.tools.get('load_workspace_dependencies')) {
      ctx.tools.restrict({ deny: ['load_workspace_dependencies'] })
      masked = true
    }
  }
  maskIfPresent()
  ctx.on('agent/pre-step', (_event, next) => {
    maskIfPresent()
    return next()
  })
  registerRead(ctx)
  registerEdit(ctx)
}
