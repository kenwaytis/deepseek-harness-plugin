window.__ModuleLoader__.load({
  id: '@paidax/dsh-appearance',
  factory(require) {
    const { createElement: h, useState, useSyncExternalStore } = require('react')
    const entry = 'paidax-appearance'
    const slot = 'settings.general.item'
    const dictionaries = {
      en: {
        light: 'Light theme', dark: 'Dark theme', default: 'DSH default',
        hint: 'Each palette applies whenever its appearance mode is active, including when following the system.',
        loading: 'Loading theme choices…', unavailable: 'Theme choices are unavailable.',
        readOnly: 'Theme choices are read-only.', saving: 'Saving…', failed: 'Could not save the theme choice. Try again.',
      },
      zh: {
        light: '浅色主题', dark: '深色主题', default: 'DSH 默认',
        hint: '手动切换或跟随系统时，都会使用对应的主题配色。',
        loading: '正在读取主题设置…', unavailable: '主题设置不可用。',
        readOnly: '主题设置为只读。', saving: '正在保存…', failed: '未能保存主题选择，请重试。',
      },
    }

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

    const lightTokens = tokens(palettes['claude-paper'], 'light')
    const darkTokens = tokens(palettes['tokyo-night'], 'dark')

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
        ...[['light', 'claude-paper', 'Claude Paper'], ['dark', 'tokyo-night', 'Tokyo Night']].map(([scheme, id, label]) =>
          h('label', { className: 'paidax-appearance-row', key: scheme },
            t(scheme),
            h('select', {
              className: 'paidax-appearance-select', value: snapshot.value?.[scheme] ?? 'default',
              disabled: unavailable, 'aria-disabled': pending || undefined,
              onChange: (event) => { void save(scheme, event.currentTarget.value) },
            }, h('option', { value: 'default' }, t('default')), h('option', { value: id }, label)),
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
          function sync() {
            const { colorScheme } = ctx.theme.getTheme().active
            const snapshot = form.getSnapshot()
            const choices = snapshot.status === 'ready' ? snapshot.value : undefined
            const light = choices?.light === 'claude-paper' ? lightTokens : undefined
            const dark = choices?.dark === 'tokyo-night' ? darkTokens : undefined
            const active = colorScheme === 'dark' ? dark : light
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
          }
        })
      },
    }
  },
})
