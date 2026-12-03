import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import index from '../index.json' with { type: 'json' }

for (const plugin of index.plugins) {
  test(`${plugin.name}: discovered and installed metadata agree in each supported language`, () => {
    const path = plugin.versions[0].source.path
    const fromPackage = createRequire(new URL(`../${path}/package.json`, import.meta.url))
    for (const language of ['zh', 'en', 'ja']) {
      const { meta } = fromPackage(`${plugin.name}/locale/${language}.json`)
      for (const field of ['title', 'description']) {
        assert.ok(meta[field]?.trim(), `${language}: missing ${field}`)
        assert.equal(meta[field], plugin[field][language])
      }
    }
  })
}
