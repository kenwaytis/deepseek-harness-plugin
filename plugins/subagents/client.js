window.__ModuleLoader__.load({
  id: '@paidax/dsh-subagents',
  factory(require) {
    const {
      createElement: h,
      useState,
      useEffect,
      useRef,
      useSyncExternalStore,
    } = require('react')
    const id = 'paidax-subagents'
    const dictionaries = {
      zh: {
        title: 'subagents',
        create: '新建 subagent',
        edit: '配置 subagent',
        id: '标识',
        name: '名称',
        description: '派工描述',
        prompt: '预设提示词',
        provider: '模型来源',
        model: '模型',
        effort: '思考强度',
        tools: '可使用的工具',
        inherit: '跟随主模型',
        def: '模型默认',
        save: '保存',
        cancel: '取消',
        loading: '加载中…',
        saving: '保存中…',
        retry: '重试',
        readonly: '只读',
        select: '请选择',
        hint: '仅小写字母、数字及连字符，以字母开头',
      },
      en: {
        title: 'subagents',
        create: 'New subagent',
        edit: 'Configure subagent',
        id: 'Identifier',
        name: 'Name',
        description: 'Delegation description',
        prompt: 'System prompt',
        provider: 'Model provider',
        model: 'Model',
        effort: 'Reasoning effort',
        tools: 'Allowed tools',
        inherit: 'Use parent model',
        def: 'Model default',
        save: 'Save',
        cancel: 'Cancel',
        loading: 'Loading…',
        saving: 'Saving…',
        retry: 'Retry',
        readonly: 'Read only',
        select: 'Select…',
        hint: 'Lowercase letters, digits and hyphens; start with a letter',
      },
      ja: {
        title: 'subagents',
        create: 'subagent を作成',
        edit: 'subagent を設定',
        id: '識別子',
        name: '名前',
        description: '委任の説明',
        prompt: 'システムプロンプト',
        provider: 'モデルの提供元',
        model: 'モデル',
        effort: '推論レベル',
        tools: '使用可能なツール',
        inherit: '親モデルに従う',
        def: 'モデルの既定値',
        save: '保存',
        cancel: 'キャンセル',
        loading: '読み込み中…',
        saving: '保存中…',
        retry: '再試行',
        readonly: '読み取り専用',
        select: '選択…',
        hint: '英小文字で始まる英小文字、数字、ハイフン',
      },
    }
    const styles = `
  .px-subagents,.px-editor,.px-roster{color:var(--dsw-alias-label-primary);font:inherit}.px-subagents{height:100%;overflow:auto;background:var(--dsw-alias-bg-base);padding-top:var(--dsh-frame-top-clearance,0px);box-sizing:border-box}.px-subagents header,.px-editor header,.px-editor footer{display:flex;align-items:center;gap:12px}.px-subagents header{border-bottom:1px solid var(--dsw-alias-border-l1);padding:11px 22px}.px-subagents header small,.px-card p,.px-card footer,.px-roster small{color:var(--dsw-alias-label-secondary)}.px-subagents header button,.px-editor footer{margin-inline-start:auto}.px-action,.px-field input,.px-field textarea,.px-field select{color:inherit;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l3);border-radius:7px;padding:6px 10px;font:inherit}.px-action{cursor:pointer}.px-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(178px,100%),1fr));gap:74px 22px;padding:74px clamp(14px,4%,48px) 32px;max-width:1350px}.px-card{position:relative;text-align:center;min-width:0;display:flex;align-items:center;flex-direction:column;gap:9px;background:var(--dsw-alias-bg-layer-1);color:inherit;border:1px solid var(--dsw-alias-border-l1);border-radius:16px;padding:22px 0 0;cursor:pointer;box-shadow:0 7px 18px color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent)}.px-card:hover,.px-card:focus-visible{border-color:var(--badge)}.px-card:before{content:'';position:absolute;top:-51px;width:12px;height:55px;background:linear-gradient(transparent,var(--badge) 54%,var(--badge) 72%,#b8b6be 73%,#dfdce0 83%,var(--badge) 84%);border-radius:0 0 3px 3px}.px-card:after{content:'';position:absolute;top:4px;width:28px;height:5px;border-radius:8px;background:linear-gradient(#8d8e93,#cfced0)}.px-card p{font-size:12px;line-height:1.55;margin:0 16px 3px;text-align:start;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.px-card footer{margin-top:auto;box-sizing:border-box;width:100%;border-top:3px solid var(--badge);border-radius:0 0 15px 15px;background:color-mix(in srgb,var(--badge) 13%,transparent);padding:6px;font-size:11px;overflow-wrap:anywhere}.px-card small{font-size:10px;font-weight:normal;background:var(--dsw-alias-bg-layer-3);padding:2px 5px;border-radius:12px;margin-inline-start:4px}.px-face{display:block;border-radius:12%;max-width:100%;flex-shrink:0}.px-roster{display:grid;align-content:start;overflow:auto;max-height:64vh;width:100%;padding:6px 8px;box-sizing:border-box}.px-roster>small{padding:7px}.px-roster button{display:flex;gap:9px;align-items:center;text-align:start;min-width:0;border:0;border-radius:7px;background:transparent;color:inherit;padding:7px;cursor:pointer}.px-roster button:hover{background:var(--dsw-alias-interactive-bg-hover)}.px-roster button span,.px-roster button small{display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.px-editor{width:min(540px,92vw);max-height:86vh;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l3);border-radius:16px;background:var(--dsw-alias-bg-layer-1);padding:20px;overflow:auto}.px-editor::backdrop{background:color-mix(in srgb,var(--dsw-alias-label-primary) 28%,transparent)}.px-editor form{display:grid;gap:12px}.px-field{display:grid;gap:4px;font-size:13px}.px-field textarea{resize:vertical;min-height:62px}.px-editor fieldset{display:flex;gap:8px 12px;flex-wrap:wrap;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;font-size:13px}.px-editor label input[type=checkbox]{margin-inline-end:4px}.px-error{color:var(--dsw-alias-state-error-primary);overflow-wrap:anywhere;padding:8px}.px-editor footer{gap:8px}.px-editor .px-save{background:var(--dsw-alias-button-info-fill);color:var(--dsw-alias-label-on-color)}
  `
    // The workspace seat is single-owner. Keep it mounted (including its scroll
    // state); substitute the public sidebar footer contribution only on our page.
    const sidebarStyles = `
      [data-slot="sidebar.workspaces"]{display:none!important}
      [data-slot="sidebar"] :has(>[data-sidebar-scrollport]){flex:none!important;container-type:normal!important}
      [data-sidebar-scrollport]{flex:none!important;overflow:visible!important}
      [data-slot="sidebar"] :has(>[data-slot="sidebar.footer.action"]) {width:100%;flex:1;min-height:0}
      [data-slot="sidebar"] :has(>div>[data-slot="sidebar.footer.action"]) {flex:1;min-height:0}
      .px-roster{max-height:100%}
    `
    async function api(action, params = {}) {
      const r = await fetch('/api/paidax-subagents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...params }),
      })
      if (!r.ok) {
        let e
        try {
          e = await r.json()
        } catch {}
        throw Error(e?.error || `HTTP ${r.status}`)
      }
      return r.json()
    }
    const tint = (r) =>
      r.id === 'scout'
        ? '#42a69c'
        : r.id === 'commit-log'
          ? '#9883c6'
          : ['#7b9fc4', '#d19b67', '#849d78'][r.id.length % 3]
    function Face({ r, size }) {
      const c = tint(r),
        scout = r.id === 'scout'
      return h(
        'svg',
        {
          className: 'px-face',
          width: size,
          height: size,
          viewBox: '0 0 96 96',
          'aria-hidden': true,
        },
        h('rect', { width: 96, height: 96, fill: c, opacity: 0.18 }),
        h('path', { d: 'M18 96V65C18 22 78 22 78 65V96', fill: c }),
        h('ellipse', { cx: 35, cy: 59, rx: 2.7, ry: 3.5, fill: '#292a38' }),
        h('ellipse', { cx: 61, cy: 59, rx: 2.7, ry: 3.5, fill: '#292a38' }),
        h('path', {
          d: 'M45 69Q48 72 51 69',
          fill: 'none',
          stroke: '#443b46',
          strokeWidth: 1.7,
        }),
        scout
          ? h('path', {
              d: 'M48 35V23Q35 25 32 13Q46 11 48 21Q53 7 66 10Q64 23 50 24',
              fill: '#75ae64',
            })
          : h('path', {
              d: 'M28 40Q31 20 52 23L72 30Q63 35 52 33Z',
              fill: '#585273',
            }),
      )
    }
    const blank = () => ({
      id: '',
      name: '',
      description: '',
      prompt: '',
      tools: [],
      route: null,
    })
    function Editor({ base, initial, creating, t, close, save }) {
      const [r, set] = useState(initial),
        [models, setModels] = useState([]),
        [efforts, setEfforts] = useState([]),
        [error, err] = useState(''),
        [busy, working] = useState(false),
        ref = useRef(null)
      const p = r.route?.provider || '',
        m = r.route?.model || ''
      const patch = (o) => set((v) => ({ ...v, ...o }))
      useEffect(() => {
        const el = ref.current
        el.showModal()
        return () => el.close()
      }, [])
      useEffect(() => {
        let live = true
        setModels([])
        if (p)
          api('models', { provider: p }).then(
            (v) => live && setModels(v),
            (e) => live && err(e.message),
          )
        return () => {
          live = false
        }
      }, [p])
      useEffect(() => {
        let live = true
        setEfforts([])
        if (p && m)
          api('efforts', { provider: p, model: m }).then(
            (v) => live && setEfforts(v),
            (e) => live && err(e.message),
          )
        return () => {
          live = false
        }
      }, [p, m])
      const field = (key, control) =>
        h('label', { className: 'px-field' }, t(key), control)
      const opts = (items, value) =>
        [...new Set([...(value ? [value] : []), ...items])].map((s) =>
          h('option', { key: s, value: s }, s),
        )
      const input = (key, max) =>
        field(
          key,
          h('input', {
            required: true,
            maxLength: max,
            value: r[key],
            disabled: key === 'id' && !creating,
            pattern: key === 'id' ? '[a-z][a-z0-9\\-]{0,39}' : undefined,
            title: key === 'id' ? t('hint') : undefined,
            onChange: (e) => patch({ [key]: e.target.value }),
          }),
        )
      return h(
        'dialog',
        {
          ref,
          className: 'px-editor',
          'data-window-drag-exclude': '',
          'aria-label': t(creating ? 'create' : 'edit'),
          onCancel: (e) => {
            e.preventDefault()
            if (!busy) close()
          },
        },
        h(
          'form',
          {
            onSubmit: async (e) => {
              e.preventDefault()
              working(true)
              err('')
              try {
                save(
                  await api(creating ? 'create' : 'update', {
                    revision: base.revision,
                    subagent: r,
                  }),
                )
                close()
              } catch (e) {
                err(e.message)
              } finally {
                working(false)
              }
            },
          },
          h('header', null, h('strong', null, t(creating ? 'create' : 'edit'))),
          input('name', 80),
          input('id', 40),
          ...['description', 'prompt'].map((k) =>
            h(
              'label',
              { key: k, className: 'px-field' },
              t(k),
              h('textarea', {
                required: true,
                rows: k === 'prompt' ? 7 : 2,
                maxLength: k === 'prompt' ? 65536 : 500,
                value: r[k],
                onChange: (e) => patch({ [k]: e.target.value }),
              }),
            ),
          ),
          field(
            'provider',
            h(
              'select',
              {
                value: p,
                onChange: (e) => {
                  err('')
                  patch({
                    route: e.target.value
                      ? { provider: e.target.value, model: '' }
                      : null,
                  })
                },
              },
              h('option', { value: '' }, t('inherit')),
              opts(
                base.providers.map((x) => x.id),
                p,
              ),
            ),
          ),
          p &&
            field(
              'model',
              h(
                'select',
                {
                  required: true,
                  value: m,
                  onChange: (e) =>
                    patch({ route: { provider: p, model: e.target.value } }),
                },
                h('option', { value: '' }, t('select')),
                opts(
                  models.map((x) => x.id),
                  m,
                ),
              ),
            ),
          m &&
            field(
              'effort',
              h(
                'select',
                {
                  value: r.route.reasoningEffort || '',
                  onChange: (e) =>
                    patch({
                      route: {
                        provider: p,
                        model: m,
                        ...(e.target.value
                          ? { reasoningEffort: e.target.value }
                          : {}),
                      },
                    }),
                },
                h('option', { value: '' }, t('def')),
                opts(efforts, r.route.reasoningEffort),
              ),
            ),
          h(
            'fieldset',
            null,
            h('legend', null, t('tools')),
            base.tools.map((tool) =>
              h(
                'label',
                { key: tool },
                h('input', {
                  type: 'checkbox',
                  checked: r.tools.includes(tool),
                  onChange: (e) =>
                    patch({
                      tools: e.target.checked
                        ? [...r.tools, tool]
                        : r.tools.filter((x) => x !== tool),
                    }),
                }),
                tool,
              ),
            ),
          ),
          error && h('div', { role: 'alert', className: 'px-error' }, error),
          h(
            'footer',
            null,
            h(
              'button',
              {
                className: 'px-action',
                type: 'button',
                disabled: busy,
                onClick: close,
              },
              t('cancel'),
            ),
            h(
              'button',
              { className: 'px-action px-save', disabled: busy },
              t(busy ? 'saving' : 'save'),
            ),
          ),
        ),
      )
    }
    return {
      inject: ['slots', 'locale', 'layout'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(id, dictionaries))
        const t = ctx.locale.bind(id)
        let state = null,
          editing = null
        const listeners = new Set(),
          sub = (cb) => {
            listeners.add(cb)
            return () => listeners.delete(cb)
          },
          notify = () => {
            for (const cb of listeners) cb()
          },
          setState = (v) => {
            state = v
            notify()
          },
          edit = (v) => {
            editing = v
            notify()
          }
        function Page() {
          const data = useSyncExternalStore(sub, () => state),
            editor = useSyncExternalStore(sub, () => editing),
            [error, err] = useState(''),
            [retry, setRetry] = useState(0)
          useEffect(() => {
            let live = true
            err('')
            api('state').then(
              (v) => live && setState(v),
              (e) => live && err(e.message),
            )
            return () => {
              live = false
              edit(null)
            }
          }, [retry])
          return h(
            'section',
            { className: 'px-subagents' },
            h('style', null, styles),
            h(
              'header',
              null,
              h('strong', null, t('title')),
              data && h('small', null, data.subagents.length),
              h(
                'button',
                {
                  className: 'px-action',
                  disabled: !data,
                  onClick: () =>
                    edit({ initial: blank(), base: data, creating: true }),
                },
                '+ ' + t('create'),
              ),
            ),
            error &&
              h(
                'p',
                { className: 'px-error', role: 'alert' },
                error,
                ' ',
                h(
                  'button',
                  {
                    className: 'px-action',
                    onClick: () => setRetry((v) => v + 1),
                  },
                  t('retry'),
                ),
              ),
            !data && !error && h('p', { role: 'status' }, t('loading')),
            data &&
              h(
                'div',
                { className: 'px-grid' },
                data.subagents.map((r) =>
                  h(
                    'button',
                    {
                      key: r.id,
                      className: 'px-card',
                      style: { '--badge': tint(r) },
                      onClick: () => edit({ initial: r, base: data }),
                    },
                    h(Face, { r, size: 112 }),
                    h(
                      'strong',
                      null,
                      r.name,
                      r.tools.length > 0 &&
                        r.tools.every((x) =>
                          ['read', 'read_image', 'glob', 'grep'].includes(x),
                        ) &&
                        h('small', null, t('readonly')),
                    ),
                    h('p', null, r.description),
                    h(
                      'footer',
                      null,
                      r.route
                        ? [
                            r.route.model,
                            r.route.reasoningEffort || t('def'),
                          ].join(' · ')
                        : t('inherit'),
                    ),
                  ),
                ),
              ),
            editor &&
              h(Editor, {
                ...editor,
                t,
                close: () => edit(null),
                save: setState,
              }),
          )
        }
        function Roster({ wide, usePanelInfo }) {
          const active = usePanelInfo((s) => s.activePanelId === id),
            data = useSyncExternalStore(sub, () => state)
          return !active || !wide
            ? null
            : h(
                'aside',
                { className: 'px-roster' },
                h('style', null, sidebarStyles),
                h('small', null, t('title')),
                data?.subagents.map((r) =>
                  h(
                    'button',
                    {
                      key: r.id,
                      onClick: () => edit({ initial: r, base: data }),
                    },
                    h(Face, { r, size: 30 }),
                    h('span', null, r.name, h('small', null, r.description)),
                  ),
                ),
              )
        }
        function Icon({ size }) {
          return h(
            'svg',
            {
              width: size,
              height: size,
              viewBox: '0 0 24 24',
              fill: 'none',
              stroke: 'currentColor',
              strokeWidth: 1.65,
              'aria-hidden': true,
            },
            h('circle', { cx: 12, cy: 8, r: 3.5 }),
            h('path', { d: 'M5 21v-2a7 7 0 0 1 14 0v2' }),
          )
        }
        for (const [slot, opts, component] of [
          ['main', { key: id }, Page],
          [
            'sidebar.panellist',
            { id, order: -10, label: () => t('title') },
            Icon,
          ],
          ['sidebar.footer.action', { id }, Roster],
        ])
          ctx.slots.inject(slot, () =>
            ctx.slots.register({ name: slot, locale: id, ...opts }, component),
          )
      },
    }
  },
})
