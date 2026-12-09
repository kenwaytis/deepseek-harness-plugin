// Composer glass for the Liquid Glass palette.
//
// The kit in this directory is vendored unmodified from
// https://github.com/bilalgursen/liquid-glass at commit 54339a3 (MIT, see LICENSE) and
// bundled into client.js by scripts/build-appearance-glass.js between the
// "liquid-glass vendor" markers. GlassLayer measures the element it is rendered into and
// draws behind that element's content, so this module mounts one React root on each host
// the palette owns: the composer card and its send action. Nothing is replaced: both hosts
// keep their own content, focus, shortcuts and submit handling.
//
// Glass draws nothing before its first frame, and nothing at all without WebGL2, so the
// palette's CSS look stays until [data-glass-ready] appears on the host.

import { createElement as h } from 'react'
import { createRoot } from 'react-dom/client'

import { GlassLayer } from './glass-layer'

// Copied from glass-card.tsx (CARD_OPTICS, DARK), where the kit's own card preset lives:
// a radial bend close to the rim, a frosted and slightly saturated backdrop under a heavy
// tint, and no line at the edge of light glass. The drop shadow is CSS in that preset, so
// this module draws none and the theme supplies one for [data-glass-ready].
const CARD_OPTICS = {
  bendMode: 'radial',
  borderColor: '#000000',
  borderAlpha: 0,
  borderWidth: 0.95,
  outlineColor: '#000000',
  outlineAlpha: 0,
  outlineWidth: 0.1,
  frostMix: 1,
  frostEdge: 1,
  saturation: 1.5,
  refraction: 1,
  bendDepth: 0.7,
  bendCurve: 12,
  dispersion: 0,
  magnify: 0,
  light: 0,
  cursorLight: false,
  shadow: 0,
}

// The card's tint and frost: heavy enough that a draft reads over whatever scrolls under it.
const CARD_TINT = 0.8
const CARD_BLUR = 7
// Dark glass takes its own tint colour. The palette's raised dark surface is a deep navy,
// so the tint keeps that hue instead of the kit's neutral grey, with a softer white rim.
const CARD_DARK = {
  tintColor: '#1b273a',
  tint: 0.72,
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
  optics: { ...CARD_OPTICS, dark: { ...CARD_DARK } },
}

// Clear glass on the send action: the kit's own button preset (layer defaults), still under
// the pointer, so the arrow keeps its place while the glass answers the press.
const SEND_PROPS = {
  material: 'clear',
  tint: 0.3,
  blur: 0,
  pull: false,
}

const CARD_MARK = 'data-paidax-glass-card'
const SEND_MARK = 'data-paidax-glass-send'

/** Ask a mounted glass to measure and repaint on its next frame. */
function measure(host) {
  host.dispatchEvent(new Event('glass-measure'))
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
  host.setAttribute('data-glass-host', '')
  host.setAttribute(isCard ? CARD_MARK : SEND_MARK, '')
  record.root = createRoot(host)
  record.root.render(h(GlassLayer, isCard ? CARD_PROPS : SEND_PROPS))
  // The composer grows with the draft, and the card moves as the window resizes.
  if (typeof ResizeObserver === 'function') {
    record.observer = new ResizeObserver(() => measure(host))
    record.observer.observe(host)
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
        measure(host)
      })
    }
    scroller.addEventListener('scroll', onScroll, { passive: true })
    record.cleanups.push(() => scroller.removeEventListener('scroll', onScroll))
  }
  // The palette's canvas drifts for the whole session: follow it slowly. Reduced motion stops
  // that drift, so there is nothing to follow.
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    record.timer = setInterval(() => {
      if (document.visibilityState === 'visible') measure(host)
    }, 900)
  }
}

/** Let go of one host: the kit's own cleanup runs on unmount and the marks come off. */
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
  record.root?.unmount()
  host.removeAttribute('data-glass-host')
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
        const record = { root: null, observer: null, cleanups: [], timer: undefined }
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
        const record = { root: null, observer: null, cleanups: [], timer: undefined }
        records.set(send, record)
        mount(send, 'send', record)
      }
    }
  }

  function ensure() {
    const card = document.querySelector('[data-composer-card]')
    if (state.card && !state.card.isConnected) attach(null, null)
    attach(card, card ? findSend(card) : null)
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
        for (const host of records.keys()) measure(host)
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
