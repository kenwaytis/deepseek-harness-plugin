import { NativeToolRegistry } from '@deepseek-ai/dsh-tools/pipeline'

export const inject = ['tools']
// Filter the actual root, including inherited Host tools and later registrations.
// A prompt instruction or just omitting a preset row would not restrict those.
export function apply(ctx, config) {
  const allowed = new Set(config.tools)
  class SubagentTools extends NativeToolRegistry {
    get(name, scope) {
      return allowed.has(name) ? super.get(name, scope) : undefined
    }
    getAll(scope) {
      return super.getAll(scope).filter((tool) => allowed.has(tool.name))
    }
  }
  ctx.tools.setRoot(new SubagentTools())
}
