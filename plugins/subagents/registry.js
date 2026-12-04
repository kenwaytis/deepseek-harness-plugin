import { projectToolSchema } from '@deepseek-ai/dsh-tools'
import { executeToolBatch, ToolExecutionPipeline } from '@deepseek-ai/dsh-tools/pipeline'

export const inject = ['tools']
// rc.5 selects an executor per preset. A restriction on inherited tools alone
// can't hide a sibling tool (e.g. glob when only grep was selected).
export function apply(ctx, config) {
  const allowed = new Set(config.tools)
  const pipeline = new ToolExecutionPipeline(ctx, {
    get: (name, scope, step) => allowed.has(name)
      ? ctx.tools.executable(name, scope, step)
      : undefined,
  })
  ctx.tools.setExecutor({
    describe: (tools) => ({ schemas: tools.filter(t => allowed.has(t.name)).map(t => projectToolSchema(t, false)) }),
    execute: input => executeToolBatch(input, pipeline, () => 10), // rc.5 native executor default
  })
}
