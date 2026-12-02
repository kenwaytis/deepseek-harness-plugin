// Regenerate model data without upgrading the OAuth/stream transport used by Harness.
// Usage: node scripts/snapshot-chatgpt-catalog.js /path/to/installed/@earendil-works/pi-ai
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const dir = resolve(process.argv[2])
const { name, version } = JSON.parse(
  readFileSync(join(dir, 'package.json'), 'utf8'),
)
if (name !== '@earendil-works/pi-ai')
  throw Error('Expected @earendil-works/pi-ai')
const { getBuiltinModels } = await import(
  pathToFileURL(join(dir, 'dist/providers/all.js'))
)
const models = getBuiltinModels('openai')
  .filter((x) => x.api === 'openai-responses')
  .map(
    ({
      id,
      contextWindow,
      maxTokens,
      reasoning,
      thinkingLevelMap,
      input,
      inputLimits,
      cost,
      compat,
    }) => ({
      id,
      contextWindow,
      maxTokens,
      reasoning,
      thinkingLevelMap,
      input,
      inputLimits,
      cost,
      compat,
    }),
  )
writeFileSync(
  new URL('../plugins/chatgpt/openai-catalog.json', import.meta.url),
  JSON.stringify({ source: `${name}@${version}`, models }, null, 2) + '\n',
)
