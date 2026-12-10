import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'

const root = new URL('../plugins/hero-openai/', import.meta.url)

test('hero uses the logo slot and hides the host title and badge', async () => {
  let spec
  const source = await readFile(new URL('client.js', root), 'utf8')
  vm.runInNewContext(source, { window: { __ModuleLoader__: { load(value) { spec = value } } } })
  const h = (type, props, ...children) => ({ type, props: props || {}, children })
  const plugin = spec.factory(name => { assert.equal(name, 'react'); return { createElement: h, Fragment: 'fragment' } })
  let component, options, dictionary, cleaned = false, unregistered = false
  const ctx = {
    effect(fn) { const dispose = fn(); this.disposeLocale = dispose },
    locale: { register(ns, values) { assert.equal(ns, 'paidax-hero-openai'); dictionary = values; return () => { cleaned = true } } },
    slots: {
      inject(name, callback) { assert.equal(name, 'conversation.hero.brand.mark'); this.disposeSlot = callback() },
      register(value, fn) { options = value; component = fn; return () => { unregistered = true } },
    },
  }
  plugin.apply(ctx)
  assert.equal(options.priority, -100)
  assert.equal(options.locale, 'paidax-hero-openai')
  assert.equal(dictionary.zh.headline, 'Understand the Universe')
  const tree = component({ size: 34, t: key => dictionary.en[key] })
  const css = tree.children[0].children[0]
  // A slot renderer may insert wrappers inside fishHitbox: do not require
  // the plugin marker to be its direct child, or the host title stays visible.
  assert.match(css, /:has\(\[data-paidax-openai-hero\]\)/)
  assert.doesNotMatch(css, /_fishHitbox"\] > \[data-paidax-openai-hero\]/)
  assert.match(css, /\[data-paidax-openai-hero\] \{[^}]*gap: 10px/)
  assert.match(css, /\[data-paidax-openai-title\] \{[^}]*font-weight: 600; letter-spacing: -0\.01em/)
  assert.match(css, /\[data-composer-seat\] \[class\*="_headline"\]:has\(\[data-paidax-openai-hero\]\) > \[class\*="_titleGroup"\] \{ display: none; \}/)
  const logo = tree.children[1].children[0]
  assert.equal(logo.type, 'svg')
  assert.equal(logo.props.fill, 'currentColor')
  assert.match(logo.children[0].props.d, /^M9\.27 15\.29/)
  assert.equal(tree.children[1].children[1].children[0], 'Understand the Universe')
  ctx.disposeLocale(); ctx.slots.disposeSlot()
  assert.ok(cleaned && unregistered)
})
