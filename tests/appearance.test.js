import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { apply, Config } from '../plugins/appearance/index.js'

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

test('appearance only configures the settings namespace and registers no agent tools', () => {
  const configured = []
  const ctx = {
    fiber: {},
    settings: { configure(value) { configured.push(value) } },
    effect(fn) { fn() },
    inject: () => assert.fail('appearance must not inject a tool scope'),
    tools: { register: () => assert.fail('appearance must not register agent tools') },
  }
  apply(ctx)
  assert.deepEqual(configured, [{ auto: false }])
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

test('liquid glass mounts the kit on the composer hosts without taking over submit', () => {
  for (const part of [
    '// >>> liquid-glass vendor', '// <<< liquid-glass vendor',
    'const liquidGlass = (function (module, exports, require)',
    'bilalgursen/liquid-glass', 'activateGlass()', 'glass?.release()', 'glass?.refresh()',
    'data-paidax-glass-card', 'data-paidax-glass-send', 'data-paidax-glass-surface', 'button[aria-busy]',
    "matchMedia('(prefers-reduced-transparency: reduce)')", "matchMedia('(forced-colors: active)')",
    "glass-measure",
  ]) {
    assert.ok(client.includes(part), `missing ${part}`)
  }
  // The host keeps its own submit action: the glass only measures and repaints.
  assert.doesNotMatch(client, /addEventListener\(["'`]click/)
  assert.doesNotMatch(client, /\.click\(\)/)
})

test('the composer glass clears the host fill once its surface has painted', () => {
  assert.match(client, /\[data-paidax-glass-card\]:has\(\[data-paidax-glass-surface\]\[data-glass-ready\]\) \{\s*background: transparent !important;/)
  assert.match(client, /\[data-paidax-glass-card\]:has\(\[data-paidax-glass-surface\]\[data-glass-ready\]\) \{\s*[^}]*box-shadow: none !important;/)
  assert.match(client, /\[data-paidax-glass-card\]:has\(\[data-paidax-glass-surface\]\[data-glass-ready\]\)::before \{ backdrop-filter: none; \}/)
  // The send action keeps its own fill: the glass blends its edge into that same blue.
  assert.doesNotMatch(client, /\[data-paidax-glass-send\]:has\(\[data-paidax-glass-surface\]\[data-glass-ready\]\) \{\s*background: transparent/)
  assert.match(client, /\[data-paidax-glass-card\] \{ position: relative; \}/)
  assert.match(client, /\[data-paidax-glass-send\]:disabled \[data-paidax-glass-surface\] \{ pointer-events: none; \}/)
})

test('the composer glass is the "water" lens and the send action a tinted blue one', () => {
  const source = readFileSync(new URL('../plugins/appearance/liquid-glass/enhance.js', import.meta.url), 'utf8')
  // The chosen look: a radial lens that shows the conversation bending at the rim.
  assert.match(source, /bendMode: 'radial'/)
  assert.match(source, /refraction: 3/)
  assert.match(source, /bendDepth: 1/)
  assert.match(source, /light: 1/)
  assert.match(source, /cursorLight: true/)
  // The kit's inner shading and top reflection darken the glass; with them amplified a wide,
  // short composer reads as a dark frame around a white box.
  assert.match(source, /inner: 0/)
  assert.match(source, /reflection: 0\.25/)
  // No line on the rim at all, light or dark.
  assert.match(source, /borderAlpha: 0,\s*\n  outlineAlpha: 0,/)
  assert.doesNotMatch(source, /borderAlpha: 0\.42/)
  // The send action carries no static rim light, so no ring shows around the disc.
  assert.match(source, /rim: 0, inner: 0, fresnel: 0, caustic: 0, reflection: 0, mirror: 0, shadow: 1\.2/)
  assert.match(source, /const CARD_TINT = 0\.44/)
  assert.match(source, /const CARD_BLUR = 4/)
  assert.match(source, /tint: 0\.42/)
  // The action keeps the semantic primary fill: tinted glass, painted in that blue.
  assert.match(source, /material: 'tinted'/)
  assert.match(source, /background: var\(--dsw-alias-button-info-fill\)/)
  // The liquid-glass palettes hand the primary action DSH's own blue, not the muted solid.
  assert.match(client, /primary: '#4176E6', primaryHover: '#7AAaff'/)
  assert.match(client, /primary: '#7AAaff', primaryHover: '#4176E6'/)
  assert.match(client, /'button-info-fill': p\.primary \?\? p\.solid, 'button-info-hover': p\.primaryHover \?\? p\.solidHover,/)
})

test('the glass gets a surface of its own and never a root on the host element', () => {
  // React 19 empties a container when a second root renders into it: the composer card's
  // own children would go with it. The enhancement must mount into a surface it inserts.
  const source = readFileSync(new URL('../plugins/appearance/liquid-glass/enhance.js', import.meta.url), 'utf8')
  assert.match(source, /createRoot\(surface\)/)
  assert.doesNotMatch(source, /createRoot\(host\)/, 'the host element must never be a root container')
  assert.match(source, /host\.insertBefore\(surface, host\.firstChild\)/)
  assert.match(source, /record\.surface\?\.remove\(\)/)
  assert.match(source, /except: '\[data-paidax-glass-card\]'/)
  assert.match(source, /except: '\[data-paidax-glass-send\]'/)
  // The generated bundle carries that surface (minified names, so match the markers).
  assert.ok(client.includes('data-paidax-glass-surface'))
  assert.ok(client.includes('insertBefore'))
})

test('the vendored glass kit ships with its upstream license', () => {
  const license = readFileSync(new URL('../plugins/appearance/liquid-glass/LICENSE', import.meta.url), 'utf8')
  assert.match(license, /MIT License/)
  const manifest = JSON.parse(readFileSync(new URL('../plugins/appearance/package.json', import.meta.url), 'utf8'))
  assert.ok(manifest.files.includes('liquid-glass/LICENSE'), 'the package must publish the kit license')
  for (const source of ['engine.ts', 'dom-snapshot.ts', 'glass-layer.tsx']) {
    const text = readFileSync(new URL(`../plugins/appearance/liquid-glass/${source}`, import.meta.url), 'utf8')
    assert.match(text, /MIT — https:\/\/github\.com\/bilalgursen\/liquid-glass|COPY (THIS FILE|VERBATIM)/, `${source} lost its upstream notice`)
  }
})

test('the embedded glass bundle uses the shell module table instead of a global React', () => {
  assert.ok(client.includes('require("react/jsx-runtime")'), 'JSX must compile against react/jsx-runtime')
  assert.ok(client.includes('require("react-dom/client")'))
  assert.ok(client.includes('require("react")'))
  assert.doesNotMatch(client, /\bReact\.createElement/)
})
