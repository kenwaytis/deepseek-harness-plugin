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
  assert.deepEqual(unpack({ light: 'liquid-glass-light', dark: 'liquid-glass-dark' }), {
    light: 'liquid-glass-light', dark: 'liquid-glass-dark',
  })
})

test('liquid glass is selectable, scoped, and has motion and transparency fallbacks', () => {
  for (const part of ['liquid-glass-light', 'liquid-glass-dark', '液态玻璃 · 浅色', '液态玻璃 · 深色',
    'data-paidax-liquid-glass', "removeAttribute('data-paidax-liquid-glass')", 'paidax-glass-drift',
    'prefers-reduced-motion: reduce', 'prefers-reduced-transparency: reduce', 'forced-colors: active',
    '[data-composer-card]', '[data-conversation-header-leading]']) {
    assert.ok(client.includes(part), `missing ${part}`)
  }
})

test('liquid glass keeps the hero header transparent and the active header opaque above the scroller', () => {
  const hero = "[data-phase='hero'] > [data-slot='conversation.header'] > header:has(> [data-conversation-header-leading])"
  const active = "[data-phase]:not([data-phase='hero']) > [data-slot='conversation.header'] > header:has(> [data-conversation-header-leading])"
  assert.match(client, new RegExp(`${hero.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{[^}]*background: transparent`))
  assert.ok(client.includes(active))
  assert.match(client, /z-index: 10;\s*background: #d6e5ef;/)
  assert.match(client, /background: #26384d;/)
})

test('tide palette is selectable, scoped and cleaned up with reduced-motion support', () => {
  for (const part of ['tide-purple-light', 'tide-purple-dark', '浅潮紫', '深潮紫',
    'prefers-reduced-motion: reduce', "removeAttribute('data-paidax-tide-purple')", 'style.remove()']) {
    assert.ok(client.includes(part), `missing ${part}`)
  }
})
