// Compile pinned DSH window/approval/diff helpers; runtime Services stay Host-owned peers.
import { createRequire } from 'node:module'
import { copyFileSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const agent = fileURLToPath(
  new URL('../plugins/paidax-agent/', import.meta.url),
)
const root = resolve(
  process.env.DSH_SOURCE ??
    fileURLToPath(new URL('../../deepseek-harness/', import.meta.url)),
)
const fsTool = join(root, 'packages/fs/tool-fs')
const require = createRequire(import.meta.url)
if (
  require(join(fsTool, 'package.json')).version !==
  require(join(agent, 'package.json')).engines.dsh
)
  throw Error('DSH_SOURCE version mismatch')
const hostRequire = createRequire(join(root, 'package.json'))
const esbuild = createRequire(hostRequire.resolve('tsx/package.json'))(
  'esbuild',
)
const out = join(agent, 'lib')
mkdirSync(out, { recursive: true })
await esbuild.build({
  entryPoints: [join(agent, 'index.js')],
  outfile: join(out, 'index.js'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  alias: { 'dsh-fs-src': join(fsTool, 'src') },
  external: ['@deepseek-ai/*'],
  legalComments: 'eof',
})
copyFileSync(join(root, 'LICENSE'), join(out, 'DSH-LICENSE'))
copyFileSync(
  join(fsTool, 'node_modules/diff/LICENSE'),
  join(out, 'DIFF-LICENSE'),
)
