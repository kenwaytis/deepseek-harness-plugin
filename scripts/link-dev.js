// Local development against an already built Harness checkout. No writes to that checkout.
import { mkdirSync, symlinkSync, existsSync, realpathSync } from 'node:fs'
import { resolve, dirname, join } from 'node:path'
const harness = resolve(process.argv[2] ?? '../deepseek-harness'),
  out = resolve('node_modules')
const deps = {
  '@deepseek-ai/dsh-tools': 'packages/core/tools',
  '@deepseek-ai/dsh-llm': 'packages/llm/llm',
  '@deepseek-ai/dsh-llm-pi-ai': 'packages/llm/llm-pi-ai',
  '@deepseek-ai/dsh-credentials': 'packages/credentials/credentials',
  '@deepseek-ai/dsh-web-fetch-http': 'packages/web/web-fetch-http',
  '@deepseek-ai/dsh-storage-domain': 'packages/storage/storage-domain',
  '@earendil-works/pi-ai':
    'packages/llm/llm-pi-ai/node_modules/@earendil-works/pi-ai',
  zod: 'packages/todo/tool-todo/node_modules/zod',
  'ipaddr.js': 'node_modules/.pnpm/ipaddr.js@2.5.0/node_modules/ipaddr.js',
}
for (const [name, rel] of Object.entries(deps)) {
  const target = realpathSync(join(harness, rel)),
    dest = join(out, name)
  mkdirSync(dirname(dest), { recursive: true })
  if (!existsSync(dest)) symlinkSync(target, dest, 'dir')
  else if (realpathSync(dest) !== target)
    throw Error(`Dependency ${name} already points elsewhere`)
}
