import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import index from '../index.json' with { type: 'json' }

test('all plugin directories are indexed exactly once', () => {
  const latestPaths = index.plugins.map(plugin => plugin.versions[0].source.path).sort()
  const directories = readdirSync(new URL('../plugins/', import.meta.url), { withFileTypes: true })
    .filter(entry => entry.isDirectory()).map(entry => `plugins/${entry.name}`).sort()
  assert.deepEqual(latestPaths, directories)
  assert.equal(new Set(index.plugins.map(plugin => plugin.name)).size, index.plugins.length)
})

for (const plugin of index.plugins) {
  test(`${plugin.name}: latest index record matches the rc.5 / alpha.3 package`, () => {
    const latest = plugin.versions[0]
    const manifest = createRequire(new URL(`../${latest.source.path}/package.json`, import.meta.url))('./package.json')
    assert.equal(manifest.name, plugin.name)
    assert.equal(manifest.version, latest.version)
    assert.ok(['0.2.2-rc.5', '0.2.2-rc.5 || 0.2.3-alpha.3'].includes(manifest.engines.dsh))
    assert.equal(latest.engines.dsh, manifest.engines.dsh)
    assert.equal(latest.source.type, 'git')
    assert.match(latest.source.commit, /^[a-f0-9]{40}$/)
    assert.ok(Number.isSafeInteger(latest.publishTimestamp) && latest.publishTimestamp > 0)
    assert.equal(new Set(plugin.versions.map(v => v.version)).size, plugin.versions.length)
  })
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
