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

test('liquid glass keeps a continuous canvas and clips content below the header', () => {
  const header = "[data-phase] > [data-slot='conversation.header'] > header:has(> [data-conversation-header-leading])"
  assert.match(client, new RegExp(`${header.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{[^}]*background: transparent;[^}]*border-bottom: 0;`))
  assert.match(client, /\[data-phase\] > \[data-conversation-content\],\s*body\[data-paidax-liquid-glass\] \[data-phase\] > \[data-slot-factory='conversation\.content'\] > \[data-conversation-content\] \{\s*overflow: clip;/)
  assert.doesNotMatch(client, /background: #d6e5ef;|background: #26384d;/)
})

test('liquid glass canvas and accessibility fallback target both host DOM shapes', () => {
  const selector = "[data-phase]:has(> [data-conversation-content], > [data-slot-factory='conversation.content'] > [data-conversation-content])"
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  assert.match(client, new RegExp(`${escaped}\\s*\\{\\s*background-color: #e9eff6;[^}]*animation: paidax-glass-drift`, 's'))
  assert.match(client, new RegExp(`\\[data-ds-dark-theme\\] ${escaped}\\s*\\{\\s*background-color: #151f30;`))
  assert.match(client, new RegExp(`@media \\(prefers-reduced-motion: reduce\\), \\(prefers-reduced-transparency: reduce\\), \\(forced-colors: active\\) \\{\\s*body\\[data-paidax-liquid-glass\\] ${escaped} \\{ animation: none;`))
})

test('liquid glass removes the opaque sticky composer strip without changing its geometry', () => {
  assert.match(client, /\[data-phase='active'\] \[data-conversation-scroll\] > \[data-composer-seat\] \{\s*background: transparent;\s*\}/)
  assert.ok(client.includes('body[data-paidax-liquid-glass] [data-composer-card]'))
})

test('liquid glass sidebar uses the caption fill without an artificial edge', () => {
  assert.match(client, /body\[data-paidax-liquid-glass\] div:has\(> div > \[data-sidebar-scrollport\]\) \{\s*background-image: none;\s*box-shadow: none;/)
  assert.doesNotMatch(client, /box-shadow: inset -1px 0 rgba\(255,255,255/)
})

test('tide palette is selectable, scoped and cleaned up with reduced-motion support', () => {
  for (const part of ['tide-purple-light', 'tide-purple-dark', '浅潮紫', '深潮紫',
    'prefers-reduced-motion: reduce', "removeAttribute('data-paidax-tide-purple')", 'style.remove()']) {
    assert.ok(client.includes(part), `missing ${part}`)
  }
})
