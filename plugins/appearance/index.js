import z from '@deepseek-ai/schemastery'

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
}
