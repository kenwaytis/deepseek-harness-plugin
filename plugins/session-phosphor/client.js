window.__ModuleLoader__.load({
  id: '@paidax/dsh-session-phosphor',
  factory() {
    // The workspace already resolves approvals, descendant activity and unread
    // precedence. Style its primary StateDot; don't open or subscribe to sessions.
    const row = '[role="treeitem"][data-row-key^="session:"]'
    const slot = '> span:first-child'
    const primary = (state, tag) => `${row}:has(${slot} > ${tag}[data-state="${state}"][aria-hidden="true"]:first-child + span)`
    const run = primary('ongoing', 'svg'), wait = primary('warning', 'span')
    const unread = primary('done', 'span'), failed = primary('error', 'span')
    const active = `:is(${run}, ${wait})`, tinted = `:is(${active}, ${unread}, ${failed})`

    // A periodic ribbon under a stationary dot mask. Two opposite control
    // points at the tile seam keep position AND slope continuous on every lap.
    function ribbon(warm) {
      const [low, high] = warm ? ['#ff965b', '#ffda86'] : ['#7186ff', '#57e3ef']
      const path = warm
        ? 'M-224 16q56 -14 112 0t112 0t112 0t112 0t112 0t112 0'
        : 'M-224 16c36 -17 66 -8 104 1s82 16 120 -1c36 -17 66 -8 104 1s82 16 120 -1c36 -17 66 -8 104 1s82 16 120 -1'
      const strokes = (warm ? [[34,.10],[25,.16],[17,.30],[10,.52],[4,.92]] : [[25,.10],[17,.20],[10,.38],[5,.70],[2,.96]])
        .map(([w,a]) => `<path d="${path}" stroke-width="${w}" opacity="${a}"/>`).join('')
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 224 32" preserveAspectRatio="none"><defs><linearGradient id="c" gradientUnits="userSpaceOnUse" x2="224" y2="0"><stop stop-color="${low}"/><stop offset=".5" stop-color="${high}"/><stop offset="1" stop-color="${low}"/></linearGradient></defs><rect width="224" height="32" fill="url(#c)" opacity=".16"/><g fill="none" stroke="url(#c)">${strokes}</g></svg>`
      return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
    }

    const css = `
      ${run} { --px-phosphor-tint: light-dark(#e0e7fa, #202d50); }
      ${wait} { --px-phosphor-tint: light-dark(#f7e7d3, #4b3425); }
      ${unread} { --px-phosphor-tint: light-dark(#dbeee5, #23473c); }
      ${failed} { --px-phosphor-tint: light-dark(#f4dfe3, #52303a); }
      ${tinted} {
        background-color: var(--px-phosphor-tint);
        transition: background-color 400ms ease;
      }
      ${tinted}[aria-selected="true"] {
        box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dsw-alias-label-primary) 46%, transparent);
      }
      @media (hover: hover) {
        ${tinted}:hover { background-color: color-mix(in srgb, var(--px-phosphor-tint) 90%, var(--dsw-alias-label-primary)); }
      }
      ${active} { position: relative; isolation: isolate; }
      /* Leave the row's own pseudo-elements to DSH's drag insertion markers.
         The leading seat stays in flow; its decoration neither takes up space
         nor intercepts clicks. No clipping of outlines, menus or drop bars. */
      ${active} ${slot}::before, ${active} ${slot}::after {
        content: ''; position: absolute; inset: 0; z-index: -1; pointer-events: none;
        border-radius: var(--dsw-radius-md); opacity: 0;
        background-size: 224px 100%; background-repeat: repeat-x;
        mask-image: radial-gradient(circle at center, black 0 .94px, transparent 1.42px),
          linear-gradient(90deg, #0007, #0008 42%, black 78%, #0009);
        mask-size: 3.4px 3.4px, 100% 100%; mask-composite: intersect;
        transition: opacity 560ms ease;
      }
      ${active} ${slot}::before {
        background-image: ${ribbon(false)};
        animation: px-phosphor-tide 4.8s linear infinite;
      }
      ${active} ${slot}::after {
        background-image: ${ribbon(true)};
        animation: px-phosphor-tide 8.8s linear -2.7s infinite;
      }
      ${run} ${slot}::before, ${wait} ${slot}::after { opacity: 1; }
      @keyframes px-phosphor-tide { from { background-position-x: 0; } to { background-position-x: 224px; } }
      @media (prefers-reduced-motion: reduce) {
        ${active} ${slot}::before, ${active} ${slot}::after { animation: none; transition: none; }
        ${tinted} { transition: none; }
      }`

    return { apply(ctx) {
      ctx.effect(() => {
        const style = document.createElement('style')
        style.textContent = css
        document.head.append(style)
        return () => style.remove()
      })
    } }
  },
})
