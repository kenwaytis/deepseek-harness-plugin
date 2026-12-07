import * as tools from '@deepseek-ai/dsh-tools'
import * as pipeline from '@deepseek-ai/dsh-tools/pipeline'

export const inject = ['tools']
// Enforce the same allowlist for model schemas and direct dispatch, including
// sibling registrations that an inherited-tool restriction does not cover.
export function apply(ctx, config) {
  const allowed = new Set(config.tools)
  if (typeof ctx.tools.setRoot !== 'function') {
    // rc.5 selects a scoped executor instead of a root registry.
    const executor = new pipeline.ToolExecutionPipeline(ctx, {
      get: (name, scope, toolSet) => allowed.has(name)
        ? ctx.tools.executable(name, scope, toolSet)
        : undefined,
    })
    ctx.tools.setExecutor({
      describe: (definitions) => ({ schemas: definitions.filter(tool => allowed.has(tool.name)).map(tool => tools.projectToolSchema(tool, false)) }),
      execute: input => pipeline.executeToolBatch(input, executor, () => 10), // native rc.5 default
    })
    return
  }
  class SubagentTools extends pipeline.NativeToolRegistry {
    get(name, scope) {
      return allowed.has(name) ? super.get(name, scope) : undefined
    }
    getAll(scope) {
      return super.getAll(scope).filter(tool => allowed.has(tool.name))
    }
  }
  ctx.tools.setRoot(new SubagentTools())
}
