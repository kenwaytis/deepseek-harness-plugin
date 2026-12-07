import { NativeToolRegistry } from '@deepseek-ai/dsh-tools/pipeline'

export const inject = ['tools']
// Filter the root registry so inherited tools and sibling registrations obey
// the same allowlist in model schemas and direct dispatch.
export function apply(ctx, config) {
  const allowed = new Set(config.tools)
  class SubagentTools extends NativeToolRegistry {
    get(name, scope) {
      return allowed.has(name) ? super.get(name, scope) : undefined
    }
    getAll(scope) {
      return super.getAll(scope).filter(tool => allowed.has(tool.name))
    }
  }
  ctx.tools.setRoot(new SubagentTools())
}
