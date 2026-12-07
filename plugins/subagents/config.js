import { readFileSync } from 'node:fs'
import { z } from 'zod'

export const toolNames = [
  'read',
  'read_image',
  'glob',
  'grep',
  'bash',
  'edit',
  'write',
  'apply_patch',
]
const text = (max) =>
  z
    .string()
    .min(1)
    .max(max)
    .refine((s) => s.trim().length > 0)
export const subagentSchema = z.strictObject({
  id: z.string().regex(/^[a-z][a-z0-9-]{0,39}$/),
  name: text(80),
  description: text(500),
  prompt: text(65536),
  tools: z
    .array(z.enum(toolNames))
    .refine((arr) => new Set(arr).size === arr.length),
  route: z
    .strictObject({
      provider: text(128),
      model: text(256),
      reasoningEffort: text(64).optional(),
    })
    .nullable(),
})
const profileSchema = z.object({
  revision: z.number().int().nonnegative(),
  subagents: z.array(subagentSchema),
})
// Decode v1 profiles on read; the next edit persists the new field name.
export const stateSchema = z.preprocess((record) => {
  if (record && typeof record === 'object' && !('subagents' in record) && 'roles' in record)
    return { revision: record.revision, subagents: record.roles }
  return record
}, profileSchema)

async function initialProvider(ctx) {
  const ids = new Set(ctx.llm.listProviders().map((p) => p.id))
  const grants = new Set(
    (await ctx.credentials.listRecords())
      .filter((r) => r.kind === 'grant')
      .map((r) => r.key),
  )
  for (const [id, key] of [
    ['paidax-chatgpt', 'paidax-chatgpt/subscription'],
    ['openai', 'llm-pi-ai/openai'],
  ]) {
    if (ids.has(id) && grants.has(key))
      return { provider: id, subscription: true }
  }
  const auth = ctx.get('deepseekAuth')
  for (const [provider, kind] of [
    ['deepseek-account', 'account'],
    ['deepseek-official', 'api-key'],
  ]) {
    if (!ids.has(provider) || auth?.routeKind(provider) !== kind) continue
    const candidates = auth.candidates({
      consumer: 'paidax-subagents',
      accepts: [kind],
      billing: kind,
      destination: { path: '/models' },
    })
    for (const c of candidates)
      if (!('unresolved' in c) && (await c.configured()))
        return { provider, subscription: false }
  }
}
export async function initialState(ctx) {
  const selected = await initialProvider(ctx)
  return {
    revision: 1,
    subagents: [
      [
        'commit-log',
        'commit log 专员',
        '仅在需要实际提交时委派：根据 Git 暂存区生成中文 Conventional Commit，提交后原样返回最终提交信息。只需文案草稿时不要委派。',
        ['bash'],
        'gpt-6.2-sol',
      ],
      [
        'scout',
        '快速侦查员',
        '只读定位文件、入口、符号、测试及调用关系，返回代码证据，不评价质量或提出方案。',
        ['glob', 'grep', 'read'],
        'gpt-6-luna',
      ],
    ].map(([id, name, description, tools, gpt]) => ({
      id,
      name,
      description,
      tools,
      prompt: readFileSync(
        new URL(`./prompts/${id}.md`, import.meta.url),
        'utf8',
      ).trimEnd(),
      route: selected
        ? {
            provider: selected.provider,
            model: selected.subscription ? gpt : 'deepseek-flash',
            reasoningEffort: selected.subscription ? 'high' : 'max',
          }
        : null,
    })),
  }
}
export function preset(subagent) {
  const has = (name) => subagent.tools.includes(name)
  const native = (id, config) => ({
    id,
    name: `@deepseek-ai/dsh-${id}`,
    config,
  })
  const plugins = [
    native('persona', { prefix: subagent.prompt }),
    {
      id: 'allowed-tools',
      name: '@paidax/dsh-subagents/registry',
      config: { tools: subagent.tools },
    },
  ]
  if (has('bash'))
    plugins.push(
      native('tool-bash', {
        enableRunInBackground: false,
        promoteOnTimeout: false,
      }),
    )
  if (has('glob') || has('grep'))
    plugins.push(native('tool-fs-search', { sampleOverCapGlobResults: false }))
  const fs = {
    read: has('read'),
    readImage: has('read_image'),
    write: has('write'),
    edit: has('edit'),
    applyPatch: has('apply_patch'),
  }
  if (Object.values(fs).some(Boolean)) plugins.push(native('tool-fs', fs))
  return {
    id: `paidax-subagent-${subagent.id}`,
    name: subagent.name,
    description: subagent.description,
    plugins,
  }
}
