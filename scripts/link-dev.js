// Local development against an already built Harness checkout. No writes to that checkout.
import { mkdirSync, symlinkSync, existsSync, realpathSync } from 'node:fs'
import { resolve, dirname, join } from 'node:path'
const harness = resolve(process.argv[2] ?? '../deepseek-harness'),
  out = resolve('node_modules')
const deps = {
  '@deepseek-ai/dsh': 'apps/cli',
  '@deepseek-ai/cordis': 'vendor/cordis',
  '@deepseek-ai/schemastery': 'vendor/schemastery',
  '@deepseek-ai/dsh-tools': 'packages/core/tools',
  '@deepseek-ai/dsh-scope': 'packages/core/scope',
  '@deepseek-ai/dsh-attachment': 'packages/attachment/attachment',
  '@deepseek-ai/dsh-brand': 'packages/util/brand',
  '@deepseek-ai/dsh-error': 'packages/util/error',
  '@deepseek-ai/dsh-util-values': 'packages/util/values',
  '@deepseek-ai/dsh-fs': 'packages/fs/fs',
  '@deepseek-ai/dsh-sandbox': 'packages/sandbox/sandbox',
  '@deepseek-ai/dsh-util-code-language': 'packages/util/code-language',
  '@deepseek-ai/dsh-attachment-local': 'packages/attachment/attachment-local',
  '@deepseek-ai/dsh-llm': 'packages/llm/llm',
  '@deepseek-ai/dsh-llm-pi-ai': 'packages/llm/llm-pi-ai',
  '@deepseek-ai/dsh-credentials': 'packages/credentials/credentials',
  '@deepseek-ai/dsh-web-fetch-http': 'packages/web/web-fetch-http',
  '@deepseek-ai/dsh-storage-domain': 'packages/storage/storage-domain',
  '@deepseek-ai/dsh-session-title': 'packages/session/session-title',
  '@deepseek-ai/dsh-session-title-llm': 'packages/session/session-title-llm',
  '@deepseek-ai/dsh-session-persistence-jsonl': 'packages/session/session-persistence-jsonl',
  '@earendil-works/pi-ai':
    'packages/llm/llm-pi-ai/node_modules/@earendil-works/pi-ai',
  zod: 'packages/todo/tool-todo/node_modules/zod',
  'ipaddr.js': 'node_modules/.pnpm/ipaddr.js@2.5.0/node_modules/ipaddr.js',
}
for (const [name, rel] of Object.entries(deps)) {
  const target = realpathSync(join(harness, rel)),
    dest = join(out, name)
  mkdirSync(dirname(dest), { recursive: true })
  // A directory symlink needs Developer Mode or elevation on Windows; a junction does not,
  // and Node resolves both the same way for module lookup.
  if (!existsSync(dest)) symlinkSync(target, dest, process.platform === 'win32' ? 'junction' : 'dir')
  else if (realpathSync(dest) !== target)
    throw Error(`Dependency ${name} already points elsewhere`)
}
