import z from '@deepseek-ai/schemastery'
import { defineTool } from '@deepseek-ai/dsh-tools'

export const name = 'paidax-appearance'
export const inject = ['settings']

const light = ['default', 'claude-paper', 'tide-purple-light', 'liquid-glass-light']
const dark = ['default', 'tokyo-night', 'tide-purple-dark', 'liquid-glass-dark']
export const Config = z.object({
  light: z.union(light).default('default').volatile(),
  dark: z.union(dark).default('default').volatile(),
})

export function apply(ctx) {
  ctx.effect(() => ctx.settings.configure({ auto: false }, ctx.fiber))
  ctx.inject(['tools'], (scope) => {
    scope.effect(() => scope.tools.register(defineTool({
      name: 'set_appearance_palette',
      description: 'Save DSH palettes for light or dark mode without changing the active appearance mode. Omit both to read the saved choices.',
      deferLoading: true,
      parameters: {
        light: { type: 'string', enum: light },
        dark: { type: 'string', enum: dark },
      },
      output: {
        schema: {
          type: 'object', additionalProperties: false,
          properties: {
            light: { type: 'string', required: true, enum: light },
            dark: { type: 'string', required: true, enum: dark },
          },
        },
        render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
      },
      async execute(args) {
        const ops = ['light', 'dark'].flatMap((field) => args[field] === undefined
          ? [] : [{ op: 'set', path: [field], value: args[field] }])
        if (ops.length) await scope.settings.mutate(name, ops)
        const saved = scope.settings.describe().find(({ ns }) => ns === name)
        if (!saved) throw new Error('DSH appearance palette settings are unavailable')
        return saved.value
      },
    })))
  })
}
