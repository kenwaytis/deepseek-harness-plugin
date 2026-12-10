// Composer glass for the Liquid Glass palette.
//
// The kit in this directory is vendored unmodified from
// https://github.com/bilalgursen/liquid-glass at commit 54339a3 (MIT, see LICENSE) and
// bundled into client.js by scripts/build-appearance-glass.js between the
// "liquid-glass vendor" markers.
//
// GlassLayer measures the element it renders into and draws behind that element's content,
// so every glass needs a host element of its own. It must NOT be the composer card or its
// send button: React 19 empties a container when a second root renders into it, which would
// remove the host's own children (the draft, the buttons) on mount. This module therefore
// inserts a surface element of its own into each host and renders the glass into that
// surface, leaving the host's children, focus, shortcuts and submit handling untouched.
//
// Glass draws nothing before its first frame, and nothing at all without WebGL2, so the
// palette's CSS look stays until [data-glass-ready] appears on the surface.

import { createElement as h } from 'react'
import { createRoot } from 'react-dom/client'

import { GlassLayer } from './glass-layer'

// The composer's glass: a radial lens that bends what lies behind it, lit at the rim and
// following the pointer, over a light tint so the draft stays readable. Chosen from a
// rendered comparison of the kit's two directions at three strengths ("water, strong").
const CARD_OPTICS = {
  bendMode: 'radial',
  bendDepth: 1,
  bendCurve: 6.5,
  refraction: 3,
  dispersion: 0.45,
  frostEdge: 1.5,
  saturation: 1.7,
  light: 1,
  cursorLight: true,
  // Over a plain stretch of the page there is little to bend, so the rim carries the look:
  // a hairline just inside it, a faint dark line on the edge, and more rim light, inner
  // shading, fresnel, top reflection, caustic and shadow than the kit's card preset.
  borderColor: '#ffffff',
  borderAlpha: 0.42,
  borderWidth: 1,
  outlineColor: '#000000',
  outlineAlpha: 0.1,
  outlineWidth: 1,
  // The kit's inner shading darkens a band just inside the rim (the left most of all) and its
  // top reflection dims the top; on a wide, short composer that reads as a dark frame around a
  // white box. The composer keeps only the light that is added to the glass (rim line, fresnel,
  // caustic) and a trace of top reflection, and the drop shadow outside it.
  inner: 0,
  reflection: 0.25,
  rim: 1.2,
  fresnel: 1.2,
  caustic: 0.8,
  shadow: 1.3,
  shadowSoftness: 1.2,
  mirror: 1.2,
}

// Tint and frost: light enough that the conversation shows through and bends at the rim.
const CARD_TINT = 0.44
const CARD_BLUR = 4
// Dark glass takes its own tint colour. The palette's raised dark surface is a deep navy,
// so the tint keeps that hue instead of the kit's neutral grey, with a soft white rim.
const CARD_DARK = {
  tintColor: '#1b273a',
  tint: 0.42,
  borderColor: '#ffffff',
  borderAlpha: 0.32,
  outlineColor: '#000000',
  outlineAlpha: 0.2,
}

const CARD_PROPS = {
  material: 'clear',
  tint: CARD_TINT,
  blur: CARD_BLUR,
  // The palette's canvas drifts; the glass is repainted on a slow tick instead of every
  // frame (see the interval below), which keeps the reflection current without a page
  // picture per frame.
  live: false,
  // A card holds content: it does not swell under the pointer and is not dragged.
  swell: false,
  pull: false,
  // The card paints itself; what it bends is what lies behind it, not its own content.
  except: '[data-paidax-glass-card]',
  optics: { ...CARD_OPTICS, dark: { ...CARD_DARK } },
}

// The send action is tinted glass in the button's own primary fill: the kit paints the
// glass in that colour and adds its light and shadow, so the action keeps its meaning.
const SEND_PROPS = {
  material: 'tinted',
  pull: false,
  // The action paints itself: the glass bends the card behind it.
  except: '[data-paidax-glass-send]',
}

const SURFACE_MARK = 'data-paidax-glass-surface'
const CARD_MARK = 'data-paidax-glass-card'
const SEND_MARK = 'data-paidax-glass-send'

/** The element the glass draws into, inside the host and never the host itself. */
function createSurface(isCard) {
  const surface = document.createElement('span')
  surface.setAttribute(SURFACE_MARK, '')
  surface.setAttribute('data-glass-host', '')
  // The kit's own host rule is `position: relative`; an absolutely positioned surface
  // covers the card or the round button and takes the host's corners.
  surface.style.cssText = [
    'position: absolute',
    'inset: 0',
    'display: block',
    'z-index: -1',
    'border-radius: inherit',
    // The draft keeps the pointer on the card; on the send action the glass takes the
    // press, and its events bubble to the button that owns submit.
    `pointer-events: ${isCard ? 'none' : 'auto'}`,
    // Tinted glass is painted in its host's own fill, so the action's glass carries the
    // semantic primary colour (the button itself lets its fill go once this has drawn).
    isCard ? '' : 'background: var(--dsw-alias-button-info-fill)',
  ].filter(Boolean).join('; ')
  return surface
}

/** Ask a mounted glass to measure and repaint on its next frame. */
function measure(record) {
  record.surface?.dispatchEvent(new Event('glass-measure'))
}

/**
 * The send action is the composer's one button that carries aria-busy (React writes it on
 * every render, as "false" when idle). Round, and no wider than a row's icon button, so a
 * differently shaped control that happens to be busy is left alone.
 */
function findSend(card) {
  for (const el of card.querySelectorAll('button[aria-busy], button[data-sending]')) {
    const box = el.getBoundingClientRect()
    if (box.width <= 0 || box.width > 44 || Math.abs(box.width - box.height) > 1) continue
    if (Number.parseFloat(getComputedStyle(el).borderRadius) < box.width / 2 - 1) continue
    return el
  }
  return null
}

/** Mount the kit's glass on one host and keep it measuring while the host changes. */
function mount(host, kind, record) {
  const isCard = kind === 'card'
  const surface = createSurface(isCard)
  host.setAttribute(isCard ? CARD_MARK : SEND_MARK, '')
  host.insertBefore(surface, host.firstChild)
  record.surface = surface
  try {
    record.root = createRoot(surface)
    record.root.render(h(GlassLayer, isCard ? CARD_PROPS : SEND_PROPS))
  } catch {
    // A host that cannot take the glass keeps its own look: nothing stays behind.
    surface.remove()
    host.removeAttribute(isCard ? CARD_MARK : SEND_MARK)
    return
  }
  // The composer grows with the draft, and the card moves as the window resizes.
  if (typeof ResizeObserver === 'function') {
    record.observer = new ResizeObserver(() => measure(record))
    record.observer.observe(surface)
  }
  // What the card bends scrolls under it, and the send action bends the card: repaint both
  // once per frame while the conversation scrolls.
  const scroller = host.closest('[data-conversation-scroll]')
  if (scroller) {
    let queued = false
    const onScroll = () => {
      if (queued) return
      queued = true
      requestAnimationFrame(() => {
        queued = false
        measure(record)
      })
    }
    scroller.addEventListener('scroll', onScroll, { passive: true })
    record.cleanups.push(() => scroller.removeEventListener('scroll', onScroll))
  }
  // The palette's canvas drifts for the whole session: follow it slowly. Reduced motion stops
  // that drift, so there is nothing to follow.
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    record.timer = setInterval(() => {
      if (document.visibilityState === 'visible') measure(record)
    }, 900)
  }
}

/** Let go of one host: the kit's own cleanup runs on unmount and our surface comes off. */
function release(host, record) {
  record.observer?.disconnect()
  if (record.timer !== undefined) clearInterval(record.timer)
  for (const stop of record.cleanups) {
    try {
      stop()
    } catch {
      // A host torn down under us must not stop the rest of the cleanup.
    }
  }
  try {
    record.root?.unmount()
  } catch {
    // A root whose first frame failed can refuse to unmount; the surface still comes off.
  }
  record.surface?.remove()
  host.removeAttribute(CARD_MARK)
  host.removeAttribute(SEND_MARK)
}

let session = null

/**
 * Mount the composer glass and keep it attached across session switches and composer
 * remounts. The returned handle repaints every glass and lets go of all of them.
 */
export function activateGlass() {
  if (session) return session.handle
  const records = new Map()
  const state = { card: null, send: null, timer: 0, observer: null, queued: false }

  function attach(card, send) {
    if (state.card !== card) {
      if (state.card && records.has(state.card)) {
        release(state.card, records.get(state.card))
        records.delete(state.card)
      }
      state.card = card
      if (card) {
        const record = { root: null, surface: null, observer: null, cleanups: [], timer: undefined }
        records.set(card, record)
        mount(card, 'card', record)
      }
    }
    if (state.send !== send) {
      if (state.send && records.has(state.send)) {
        release(state.send, records.get(state.send))
        records.delete(state.send)
      }
      state.send = send
      if (send) {
        const record = { root: null, surface: null, observer: null, cleanups: [], timer: undefined }
        records.set(send, record)
        mount(send, 'send', record)
      }
    }
  }

  function ensure() {
    try {
      const card = document.querySelector('[data-composer-card]')
      if (state.card && !state.card.isConnected) attach(null, null)
      attach(card, card ? findSend(card) : null)
    } catch {
      // The composer is the Host's: a failed enhancement never propagates into it.
    }
  }

  function releaseAll() {
    for (const [host, record] of records) release(host, record)
    records.clear()
    state.card = null
    state.send = null
  }

  ensure()
  // Streaming and switching sessions change the composer's neighbourhood constantly; a
  // cheap check after the mutation settles keeps the glass on the composer that is there.
  if (typeof MutationObserver === 'function') {
    state.observer = new MutationObserver(() => {
      if (state.queued) return
      state.queued = true
      setTimeout(() => {
        state.queued = false
        ensure()
      }, 200)
    })
    state.observer.observe(document.body, { childList: true, subtree: true })
  }
  state.timer = setInterval(ensure, 1500)

  session = {
    handle: {
      refresh() {
        for (const record of records.values()) measure(record)
      },
      release() {
        if (state.observer) state.observer.disconnect()
        clearInterval(state.timer)
        releaseAll()
        session = null
      },
    },
  }
  return session.handle
}
