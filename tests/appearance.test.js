import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Config } from '../plugins/appearance/index.js'

const client = readFileSync(new URL('../plugins/appearance/client.js', import.meta.url), 'utf8')

test('appearance configuration accepts the new palettes without changing defaults', () => {
  const unpack = value => Object.fromEntries(Object.entries(Config(value)).map(([key, item]) => [key, item.get()]))
  assert.deepEqual(unpack({}), { light: 'default', dark: 'default' })
  assert.deepEqual(unpack({ light: 'tide-purple-light', dark: 'tide-purple-dark' }), {
    light: 'tide-purple-light', dark: 'tide-purple-dark',
  })
  assert.deepEqual(unpack({ light: 'claude-paper', dark: 'tokyo-night' }), {
    light: 'claude-paper', dark: 'tokyo-night',
  })
})

test('tide palette is selectable, scoped and cleaned up with reduced-motion support', () => {
  for (const part of ['tide-purple-light', 'tide-purple-dark', '浅潮紫', '深潮紫',
    'prefers-reduced-motion: reduce', "removeAttribute('data-paidax-tide-purple')", 'style.remove()']) {
    assert.ok(client.includes(part), `missing ${part}`)
  }
})
