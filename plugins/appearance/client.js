window.__ModuleLoader__.load({
  id: '@paidax/dsh-appearance',
  factory(require) {
    const { createElement: h, useState, useSyncExternalStore } = require('react')
    const entry = 'paidax-appearance'
    const slot = 'settings.general.item'
    const dictionaries = {
      en: {
        light: 'Light theme', dark: 'Dark theme', default: 'DSH default', tideLight: 'Light Tide Purple', tideDark: 'Deep Tide Purple', glassLight: 'Liquid Glass Light', glassDark: 'Liquid Glass Dark',
        hint: 'Each palette applies whenever its appearance mode is active, including when following the system.',
        loading: 'Loading theme choices…', unavailable: 'Theme choices are unavailable.',
        readOnly: 'Theme choices are read-only.', saving: 'Saving…', failed: 'Could not save the theme choice. Try again.',
      },
      ja: {
        light: 'ライトテーマ', dark: 'ダークテーマ', default: 'DSH デフォルト', tideLight: '浅潮紫', tideDark: '深潮紫', glassLight: '液体ガラス・ライト', glassDark: '液体ガラス・ダーク',
        hint: '手動切り替え時もシステム設定に従う場合も、それぞれの配色を使用します。',
        loading: 'テーマ設定を読み込み中…', unavailable: 'テーマ設定を利用できません。',
        readOnly: 'テーマ設定は読み取り専用です。', saving: '保存中…', failed: 'テーマを保存できませんでした。再試行してください。',
      },
      zh: {
        light: '浅色主题', dark: '深色主题', default: 'DSH 默认', tideLight: '浅潮紫', tideDark: '深潮紫', glassLight: '液态玻璃 · 浅色', glassDark: '液态玻璃 · 深色',
        hint: '手动切换或跟随系统时，都会使用对应的主题配色。',
        loading: '正在读取主题设置…', unavailable: '主题设置不可用。',
        readOnly: '主题设置为只读。', saving: '正在保存…', failed: '未能保存主题选择，请重试。',
      },
    }

    // Tide Purple is independently composed from the Galaxy Nebula visual palette:
    // https://github.com/whyihaveyou/dsh-themes/tree/main/skins/style-galaxy
    // Semantic colors adapted from herdr-paidax's claude-paper and tokyo-night.
    // Muted ink and a few accents are adjusted for contrast on DSH's raised surfaces.
    const palettes = {
      'claude-paper': {
        base: '#FFFEFA', chrome: '#F0EEE6', surface: '#FFFEFA', popover: '#FFFEFA',
        raised: '#F4F2ED', hover: '#E8E5DD', selected: '#E3E0D7', border: '#E8E6DC', input: '#B5AFA3',
        ink: '#302D29', muted: '#625D55', dim: '#68635B', focus: '#79756E',
        solid: '#A64E35', solidHover: '#91412B', onSolid: '#FFFDF8',
        blue: '#365D82', green: '#3A6E50', yellow: '#855718', purple: '#754C98',
        red: '#A2373B', cyan: '#286A73', comment: '#6B665D',
      },
      'tokyo-night': {
        base: '#1A1B26', chrome: '#202334', surface: '#24283B', popover: '#292E42',
        raised: '#303650', hover: '#333950', selected: '#2E3C64', border: '#414868', input: '#545C7E',
        ink: '#C0CAF5', muted: '#A9B1D6', dim: '#A2AAD2', focus: '#7AA2F7',
        solid: '#7AA2F7', solidHover: '#93B5FF', onSolid: '#161721',
        blue: '#8DAFF8', green: '#9ECE6A', yellow: '#E0AF68', purple: '#BB9AF7',
        red: '#FF8DA3', cyan: '#7DCFFF', comment: '#A2AAD2',
      },
    }

    function tokens(p, scheme) {
      const tint = (color, percent) => `color-mix(in srgb, ${color} ${percent}%, transparent)`
      const aliases = {
        'bg-base': p.base, 'bg-layer-1': p.surface, 'bg-layer-2': p.popover, 'bg-layer-3': p.raised,
        'bg-module-platform': p.selected, 'bg-multi-select': p.raised, 'bg-overlay': p.raised,
        'bg-document-selection': tint(p.blue, 40),
        'border-l1': p.border, 'border-l2': p.border, 'border-l3': p.border,
        'border-l4': p.input, 'border-selected': p.focus,
        'label-primary': p.ink, 'label-primary-dimmed': p.ink, 'label-primary-bluish': p.ink,
        'label-secondary': p.muted, 'label-tertiary': p.dim, 'label-caption': p.dim, 'label-on-color': p.onSolid,
        'interactive-bg-active': p.selected, 'interactive-bg-hover': p.hover,
        'interactive-bg-hover-accent': p.selected, 'interactive-bg-hover-solid': p.hover,
        'button-info-fill': p.solid, 'button-info-hover': p.solidHover,
        'button-floating-fill': p.popover, 'button-floating-hover': p.hover,
        'button-ghost-active-fill': p.selected, 'button-ghost-active-hover': p.hover,
        'card-fill': p.raised, 'card-fill-hover': p.hover, 'card-tile-fill': p.surface,
        'state-business-primary': p.focus, 'state-business-tertiary': p.selected,
        'state-done-primary': p.green, 'state-success-primary': p.green,
        'state-warn-primary': p.yellow, 'state-warn-label': p.yellow,
        'state-error-primary': p.red, 'state-idle-primary': p.dim,
        'link': p.blue, 'menu-icon': p.muted, 'menu-group-header-fill': tint(p.popover, 94),
        'markdown-code-block': p.raised, 'markdown-code-block-banner': p.chrome, 'markdown-inline-code': p.raised,
        'markdown-code-segment-selected': p.surface, 'markdown-code-segment-unselected': p.raised,
        'markdown-citation': p.raised, 'markdown-tag': p.raised,
        'json-tree-hover': tint(p.focus, 10), 'json-tree-icon': p.muted, 'json-tree-keyword': p.purple,
        'json-tree-number': p.yellow, 'json-tree-property': p.blue, 'json-tree-punctuation': p.ink, 'json-tree-string': p.green,
        'scrollbar-bg-l1': p.border, 'scrollbar-bg-l2': p.input,
        'scrollbar-hover-l1': p.input, 'scrollbar-hover-l2': p.focus,
      }
      // Shiki's root declarations do not inherit body aliases; supply its base pair too.
      return {
        ...Object.fromEntries(Object.entries(aliases).map(([name, color]) => [`--dsw-alias-${name}`, color])),
        '--dsw-specific-sidebar-fill': p.chrome,
        '--dsw-specific-sidebar-nav-item-active': p.selected,
        '--dsw-specific-sidebar-nav-item-active-accent': p.selected,
        '--dsw-specific-input-major': p.surface,
        '--dsw-specific-bubble': p.raised,
        '--dsw-specific-bubble-highlight': p.selected,
        '--dsw-specific-selector': p.raised,
        '--dsw-specific-tip': p.raised,
        '--dsw-menu-surface-fill': tint(p.popover, scheme === 'dark' ? 64 : 70),
        // Keep floating surfaces readable even when native vibrancy supplies no backing.
        '--dsw-specific-menu': tint(p.popover, 94),
        '--shiki-foreground': p.ink,
        '--shiki-background': p.raised,
        '--shiki-token-constant': p.yellow,
        '--shiki-token-string': p.green,
        '--shiki-token-comment': p.comment,
        '--shiki-token-keyword': p.purple,
        '--shiki-token-parameter': p.red,
        '--shiki-token-function': p.blue,
        '--shiki-token-string-expression': p.cyan,
        '--shiki-token-punctuation': p.ink,
        '--shiki-token-link': p.blue,
      }
    }

    palettes['tide-purple-light'] = {
      base: '#F4F3FB', chrome: '#EAE8F6', surface: '#F9F8FE', popover: '#FAF9FE',
      raised: '#E6E2F5', hover: '#DCD7EE', selected: '#E0D6F8', border: '#C9C3E4', input: '#A99FCB',
      ink: '#241F3D', muted: '#565178', dim: '#625D82', focus: '#5B45B8',
      solid: '#5B45B8', solidHover: '#4A369F', onSolid: '#FFFFFF',
      blue: '#245DAB', green: '#167653', yellow: '#805B0B', purple: '#6244A8',
      red: '#AD3154', cyan: '#236C9F', comment: '#625D82',
    }
    palettes['tide-purple-dark'] = {
      base: '#080816', chrome: '#0F0F24', surface: '#151532', popover: '#1C1C40',
      raised: '#1C1C40', hover: '#25254A', selected: '#3A2D6E', border: '#3D396B', input: '#69639B',
      ink: '#EEF0FF', muted: '#B8BADD', dim: '#A5A8D0', focus: '#A58CFF',
      solid: '#A58CFF', solidHover: '#B8A5FF', onSolid: '#1B1440',
      blue: '#8ACDFF', green: '#6DDEB5', yellow: '#E8C76C', purple: '#C8ADFF',
      red: '#FF90A9', cyan: '#79D5EF', comment: '#A5A8D0',
    }
    // Opaque content colors keep prose, code and tool output readable.
    palettes['liquid-glass-light'] = {
      base: '#E9EFF6', chrome: '#DCE6F0', surface: '#F3F7FB', popover: '#F7FAFD',
      raised: '#E5EDF5', hover: '#D7E3F0', selected: '#CBDDEF', border: '#C4D2E1', input: '#9AAFC3',
      ink: '#202D41', muted: '#4D6075', dim: '#53667C', focus: '#3565B7',
      solid: '#456A9E', solidHover: '#365987', onSolid: '#FFFFFF',
      blue: '#285DA3', green: '#216D50', yellow: '#795817', purple: '#76509E',
      red: '#A43145', cyan: '#246C7C', comment: '#53667C',
    }
    palettes['liquid-glass-dark'] = {
      base: '#151F30', chrome: '#202D40', surface: '#202D40', popover: '#26354A',
      raised: '#29384C', hover: '#34455D', selected: '#3C5271', border: '#45566E', input: '#7589A1',
      ink: '#EEF3FF', muted: '#B8C6DA', dim: '#AABAD0', focus: '#ABC9FF',
      solid: '#ABC9FF', solidHover: '#C4D9FF', onSolid: '#182840',
      blue: '#9BC6FF', green: '#90DDB8', yellow: '#E6C584', purple: '#C8B8F4',
      red: '#FF9EAA', cyan: '#91D4DF', comment: '#AABAD0',
    }
    const darkPalettes = new Set(['tokyo-night', 'tide-purple-dark', 'liquid-glass-dark'])
    const paletteTokens = Object.fromEntries(Object.entries(palettes).map(([id, palette]) =>
      [id, tokens(palette, darkPalettes.has(id) ? 'dark' : 'light')]))

    function AppearancePalettes({ form, subscribe, getSnapshot, t }) {
      const snapshot = useSyncExternalStore(subscribe, getSnapshot)
      const [pending, setPending] = useState(false)
      const [failed, setFailed] = useState(false)
      const unavailable = snapshot.status !== 'ready' || !snapshot.writable
      async function save(scheme, value) {
        if (pending || unavailable) return
        setPending(true)
        setFailed(false)
        try {
          setFailed(!(await form.set(scheme, value)))
        } catch {
          setFailed(true)
        } finally {
          setPending(false)
        }
      }
      const status = pending ? 'saving' : failed ? 'failed' : snapshot.status === 'loading' ? 'loading'
        : snapshot.status === 'unavailable' ? 'unavailable' : !snapshot.writable ? 'readOnly' : undefined
      return h('div', { className: 'paidax-appearance' },
        h('style', null, `
          .paidax-appearance { display: grid; gap: 8px; padding: 16px 0; border-bottom: 0.5px solid var(--dsw-alias-border-l2); color: var(--dsw-alias-label-primary); }
          .paidax-appearance-row { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px 16px; font-size: 14px; line-height: 22px; }
          .paidax-appearance-select { box-sizing: border-box; width: min(100%, 180px); max-width: 100%; min-height: 32px; padding: 4px 8px; border: 1px solid var(--dsw-alias-border-l4); border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); font: inherit; }
          .paidax-appearance-note { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
          .paidax-appearance-error { color: var(--dsw-alias-state-error-primary); }
          @media (pointer: coarse) { .paidax-appearance-select { font-size: 16px; } }
        `),
        ...[['light', 'claude-paper', 'Claude Paper', 'tide-purple-light', 'tideLight', 'liquid-glass-light', 'glassLight'], ['dark', 'tokyo-night', 'Tokyo Night', 'tide-purple-dark', 'tideDark', 'liquid-glass-dark', 'glassDark']].map(([scheme, id, label, tideId, tideLabel, glassId, glassLabel]) =>
          h('label', { className: 'paidax-appearance-row', key: scheme },
            t(scheme),
            h('select', {
              className: 'paidax-appearance-select', value: snapshot.value?.[scheme] ?? 'default',
              disabled: unavailable, 'aria-disabled': pending || undefined,
              onChange: (event) => { void save(scheme, event.currentTarget.value) },
            }, h('option', { value: 'default' }, t('default')), h('option', { value: id }, label), h('option', { value: tideId }, t(tideLabel)), h('option', { value: glassId }, t(glassLabel))),
          ),
        ),
        h('div', null,
          h('p', { className: 'paidax-appearance-note' }, t('hint')),
          h('p', { className: `paidax-appearance-note${failed ? ' paidax-appearance-error' : ''}`, role: 'status' },
            status === undefined ? null : t(status)),
        ),
      )
    }

    return {
      inject: ['theme', 'slots', 'locale', 'configForms'],
      apply(ctx) {
        const form = ctx.configForms.get(entry)
        const appearance = { form, subscribe: form.subscribe.bind(form), getSnapshot: form.getSnapshot.bind(form) }
        ctx.effect(() => ctx.locale.register(entry, dictionaries))
        ctx.slots.inject(slot, () => ctx.slots.register({
          name: slot, id: entry, order: 10.5, locale: entry, inject: () => appearance,
        }, AppearancePalettes))

        ctx.effect(() => {
          let stop, lastLight, lastDark, queued = false, disposed = false
          const style = document.createElement('style')
          style.textContent = `
            body[data-paidax-tide-purple] { background-image: radial-gradient(ellipse at 18% 22%, rgba(116, 92, 214, .08), transparent 42%), radial-gradient(ellipse at 78% 75%, rgba(116, 103, 206, .07), transparent 48%); background-size: 130% 130%; animation: paidax-tide-drift 36s ease-in-out infinite alternate; }
            body[data-paidax-tide-purple]::before { content: ''; position: fixed; inset: 0; pointer-events: none; z-index: 0; opacity: .12; background-image: radial-gradient(circle, #9c8bea 1px, transparent 2px), radial-gradient(circle, #7bb9ed 1px, transparent 2px); background-size: 237px 251px, 381px 329px; background-position: 29px 53px, 97px 22px; animation: paidax-tide-twinkle 5s ease-in-out infinite alternate; }
            @keyframes paidax-tide-twinkle { from { opacity: .05; } to { opacity: .15; } }
            @keyframes paidax-tide-drift { from { background-position: 0% 0%; } to { background-position: 100% 100%; } }
            @media (prefers-reduced-motion: reduce) { body[data-paidax-tide-purple], body[data-paidax-tide-purple]::before { animation: none; } }

            /* The animated environment stays inside the conversation canvas. Text,
               code, menus and dialogs retain opaque palette tokens. No root-level
               backdrop-filter: fixed popovers must keep their viewport anchor. */
            /* rc.5 renders content directly; alpha.3 inserts the named Factory
               root (display: contents). Restrict both shapes to the main panel. */
            body[data-paidax-liquid-glass] [data-phase]:has(> [data-conversation-content], > [data-slot-factory='conversation.content'] > [data-conversation-content]) {
              background-color: #e9eff6;
              background-image: radial-gradient(ellipse at 18% 5%, #b8d1e1 0%, transparent 42%), radial-gradient(ellipse at 85% 75%, #d4c9db 0%, transparent 43%), linear-gradient(135deg, #dce8f1, #e9eff6 70%);
              background-size: 135% 135%;
              animation: paidax-glass-drift 42s ease-in-out infinite alternate;
            }
            body[data-paidax-liquid-glass][data-ds-dark-theme] [data-phase]:has(> [data-conversation-content], > [data-slot-factory='conversation.content'] > [data-conversation-content]) {
              background-color: #151f30;
              background-image: radial-gradient(ellipse at 18% 5%, #536c96 0%, transparent 40%), radial-gradient(ellipse at 85% 75%, #34536b 0%, transparent 43%), linear-gradient(135deg, #25364e, #151f30 70%);
            }
            body[data-paidax-liquid-glass] [data-composer-card] {
              background: linear-gradient(155deg, rgba(255,255,255,.28), rgba(255,255,255,.04) 48%), rgba(241,247,253,.85);
              box-shadow: inset 0 1px 0 rgba(255,255,255,.75), inset 0 0 0 1px rgba(255,255,255,.28), 0 10px 28px rgba(31,50,74,.13);
              border-radius: 20px;
            }
            body[data-paidax-liquid-glass][data-ds-dark-theme] [data-composer-card] {
              background: linear-gradient(155deg, rgba(255,255,255,.13), rgba(255,255,255,.02) 48%), rgba(27,39,58,.88);
              box-shadow: inset 0 1px 0 rgba(255,255,255,.32), inset 0 0 0 1px rgba(223,237,255,.13), 0 10px 28px rgba(4,10,20,.24);
            }
            /* One canvas across the header and content. Clip the conversation
               region at its own edge rather than hiding overflow with a second
               coloured header, so the animated background remains continuous. */
            body[data-paidax-liquid-glass] [data-phase] > [data-slot='conversation.header'] > header:has(> [data-conversation-header-leading]) {
              position: relative;
              z-index: 10;
              background: transparent;
              border-bottom: 0;
              box-shadow: none;
            }
            body[data-paidax-liquid-glass] [data-phase] > [data-conversation-content],
            body[data-paidax-liquid-glass] [data-phase] > [data-slot-factory='conversation.content'] > [data-conversation-content] {
              overflow: clip;
            }
            /* DSH's sticky composer has an opaque base-colour gradient intended
               for a flat canvas. On this animated canvas it makes a mismatched
               rectangular strip and exposes the scroller's right gutter. Keep
               the existing seat geometry and stacking, but let the shared
               background show through; the composer itself keeps its fill. */
            body[data-paidax-liquid-glass] [data-phase='active'] [data-conversation-scroll] > [data-composer-seat] {
              background: transparent;
            }
            /* The Windows caption and sidebar both use the sidebar token.
               Keep the sidebar root the same solid fill as that caption: the
               previous extra gradient and inset edge caused a seam at the top
               and a bright line beside the main panel's rounded corner. */
            body[data-paidax-liquid-glass] div:has(> div > [data-sidebar-scrollport]) {
              background-image: none;
              box-shadow: none;
            }
            body[data-paidax-liquid-glass] [role="dialog"]:not([data-shortcut-modal]) {
              box-shadow: inset 0 1px rgba(255,255,255,.45), 0 18px 50px rgba(7,17,31,.22);
            }
            /* Only the already-anchored composer receives blur; its pseudo has
               no descendants whose fixed positioning could be affected. */
            @supports (backdrop-filter: blur(1px)) {
              body[data-paidax-liquid-glass] [data-composer-card] { isolation: isolate; }
              body[data-paidax-liquid-glass] [data-composer-card]::before {
                content: ''; position: absolute; inset: 0; z-index: -1; border-radius: inherit;
                pointer-events: none; backdrop-filter: blur(20px) saturate(135%);
              }
            }
            @keyframes paidax-glass-drift { from { background-position: 0% 0%; } to { background-position: 100% 100%; } }
            @media (prefers-reduced-motion: reduce), (prefers-reduced-transparency: reduce), (forced-colors: active) {
              body[data-paidax-liquid-glass] [data-phase]:has(> [data-conversation-content], > [data-slot-factory='conversation.content'] > [data-conversation-content]) { animation: none; }
            }
            @media (prefers-reduced-transparency: reduce), (forced-colors: active) {
              body[data-paidax-liquid-glass] [data-composer-card]::before { backdrop-filter: none; }
              body[data-paidax-liquid-glass] [data-composer-card] { background: var(--dsw-alias-bg-layer-1); }
            }
          `
          document.head.appendChild(style)
          function sync() {
            const { colorScheme } = ctx.theme.getTheme().active
            const snapshot = form.getSnapshot()
            const choices = snapshot.status === 'ready' ? snapshot.value : undefined
            const light = ['claude-paper', 'tide-purple-light', 'liquid-glass-light'].includes(choices?.light) ? paletteTokens[choices.light] : undefined
            const dark = ['tokyo-night', 'tide-purple-dark', 'liquid-glass-dark'].includes(choices?.dark) ? paletteTokens[choices.dark] : undefined
            const active = colorScheme === 'dark' ? dark : light
            const tideActive = (colorScheme === 'dark' ? choices?.dark : choices?.light) === (colorScheme === 'dark' ? 'tide-purple-dark' : 'tide-purple-light')
            document.body.toggleAttribute('data-paidax-tide-purple', tideActive)
            const glassActive = (colorScheme === 'dark' ? choices?.dark : choices?.light) === `liquid-glass-${colorScheme}`
            document.body.toggleAttribute('data-paidax-liquid-glass', glassActive)
            // When both palettes are custom the native switch needs no layer update.
            // For a native choice, remove our layer entirely to expose the original tokens.
            const nextLight = active && (light ?? active)
            const nextDark = active && (dark ?? active)
            if (nextLight === lastLight && nextDark === lastDark) return
            lastLight = nextLight
            lastDark = nextDark
            if (nextLight === undefined) {
              const remove = stop
              stop = undefined
              remove?.()
            } else {
              stop = ctx.theme.overrideTokens('@paidax/dsh-appearance', Object.fromEntries(
                Object.keys(nextLight).map(name => [name, { light: nextLight[name], dark: nextDark[name] }]),
              ))
            }
          }
          function schedule() {
            if (queued || disposed) return
            queued = true
            // Do not emit a nested theme/change while the presenter is still
            // processing the native snapshot; it could otherwise apply stale tokens last.
            queueMicrotask(() => {
              queued = false
              if (!disposed) sync()
            })
          }
          const offTheme = ctx.on('theme/change', schedule)
          const offForm = form.subscribe(schedule)
          sync()
          return () => {
            disposed = true
            offForm()
            offTheme()
            stop?.()
            document.body.removeAttribute('data-paidax-tide-purple')
            document.body.removeAttribute('data-paidax-liquid-glass')
            style.remove()
          }
        })
      },
    }
  },
})
