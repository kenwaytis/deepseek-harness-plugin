import { mkdirSync, readdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const out = new URL('../artifacts/', import.meta.url)
mkdirSync(out, { recursive: true })
await import('./build-agent.js')
for (const name of readdirSync(new URL('../plugins/', import.meta.url))) {
  execFileSync(
    'npm',
    ['pack', '--ignore-scripts', '--pack-destination', out.pathname],
    { cwd: new URL(`../plugins/${name}/`, import.meta.url), stdio: 'inherit' },
  )
}
