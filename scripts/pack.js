import { mkdirSync, readdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const out = fileURLToPath(new URL('../artifacts/', import.meta.url))
mkdirSync(out, { recursive: true })
// Pack the checked-in agent bundle, exactly as a pinned Git install would.
for (const name of readdirSync(new URL('../plugins/', import.meta.url))) {
  execFileSync(
    process.execPath,
    [process.env.npm_execpath, 'pack', '--ignore-scripts', '--pack-destination', out],
    { cwd: new URL(`../plugins/${name}/`, import.meta.url), stdio: 'inherit' },
  )
}
