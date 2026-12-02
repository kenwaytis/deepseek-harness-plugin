window.__ModuleLoader__.load({
  id: '@paidax/dsh-chatgpt',
  factory(require) {
    const { createElement: h, useEffect, useState, useRef } = require('react')
    const {
      Button,
      Switch,
      Tag,
      Input,
    } = require('@deepseek-ai/dsh-client-ui-primitives')
    const line = '1px solid var(--dsw-alias-border-l3)',
      muted = 'var(--dsw-alias-label-secondary)',
      soft = 'var(--dsw-alias-bg-module-platform)'
    const flex = { display: 'flex', alignItems: 'center', gap: 8 },
      wrap = { ...flex, flexWrap: 'wrap' },
      space = { ...wrap, justifyContent: 'space-between' }
    const secondary = { fontSize: 12, color: muted },
      btn = (text, props) =>
        h(Button, { size: 'sm', variant: 'ghost', ...props }, text)
    function Model({ m, expanded, open, act, disabled }) {
      const [budget, setBudget] = useState(String(m.contextWindow)),
        [invalid, setInvalid] = useState(false)
      useEffect(() => {
        setBudget(String(m.contextWindow))
        setInvalid(false)
      }, [m.contextWindow, expanded])
      const save = (field, value) =>
        act('capability', { model: m.id, field, value })
      function commit() {
        const n = Number(budget)
        if (!Number.isSafeInteger(n) || n <= 0) {
          setInvalid(true)
          return
        }
        setInvalid(false)
        if (n !== m.contextWindow) void save('contextWindow', n)
      }
      return h(
        'div',
        { style: { borderTop: line } },
        h(
          'div',
          { style: { ...flex, padding: '8px 14px', minHeight: 48 } },
          h(
            Button,
            {
              variant: 'ghost',
              size: 'sm',
              'aria-expanded': expanded,
              onClick: open,
              style: {
                flex: '1 1 auto',
                minWidth: 0,
                justifyContent: 'flex-start',
                textAlign: 'left',
              },
            },
            h(
              'span',
              { 'aria-hidden': true, style: { color: muted } },
              expanded ? '▾' : '▸',
            ),
            m.name,
          ),
          m.source === 'preset' && h(Tag, { tone: 'quiet' }, '预设'),
          m.custom && h(Tag, { tone: 'info' }, '自定义'),
          h(
            'span',
            { style: { ...secondary, fontVariantNumeric: 'tabular-nums' } },
            m.contextWindow.toLocaleString('en-US'),
          ),
          h(
            'span',
            { style: { ...flex, ...secondary, marginLeft: 6 } },
            'Fast',
            h(Switch, {
              label: `${m.name} · Fast`,
              checked: m.fast,
              disabled,
              onChange: (enabled) => act('fast', { model: m.id, enabled }),
            }),
          ),
        ),
        expanded &&
          h(
            'div',
            {
              style: {
                margin: '0 14px 14px',
                padding: '14px 16px',
                borderRadius: 10,
                background: soft,
                display: 'grid',
                gap: 12,
              },
            },
            h(
              'label',
              { style: wrap },
              h(
                'span',
                { style: { ...secondary, minWidth: 72 } },
                '上下文预算',
              ),
              h(Input, {
                type: 'number',
                min: 1,
                step: 1,
                'aria-label': `${m.name} 上下文预算`,
                'aria-invalid': invalid,
                value: budget,
                style: { width: 132 },
                onChange: (e) => {
                  setBudget(e.target.value)
                  setInvalid(false)
                },
                onBlur: commit,
                onKeyDown: (e) => {
                  if (e.key === 'Enter') e.currentTarget.blur()
                },
              }),
              h(
                'span',
                { style: secondary },
                invalid ? '请输入正整数' : 'tokens',
              ),
            ),
            h(
              'div',
              { style: wrap },
              h('span', { style: { ...secondary, minWidth: 72 } }, '推理档位'),
              m.choices.length
                ? m.choices.map((l) => {
                    const on = m.efforts.includes(l)
                    return btn(l, {
                      key: l,
                      variant: on ? 'outline' : 'ghost',
                      'aria-pressed': on,
                      disabled: disabled || (on && m.efforts.length === 1),
                      style: on
                        ? {
                            background:
                              'var(--dsw-alias-state-business-tertiary)',
                            color: 'var(--dsw-alias-state-business-primary)',
                          }
                        : undefined,
                      onClick: () =>
                        save(
                          'efforts',
                          on
                            ? m.efforts.filter((x) => x !== l)
                            : [...m.efforts, l],
                        ),
                    })
                  })
                : h('span', { style: secondary }, '不支持'),
            ),
            h(
              'div',
              { style: { textAlign: 'right' } },
              btn('恢复默认', {
                disabled: disabled || !m.custom,
                onClick: () => {
                  setInvalid(false)
                  setBudget(String(m.contextWindow))
                  return save('reset')
                },
              }),
            ),
          ),
      )
    }
    function Account() {
      const [state, set] = useState({ models: [] }),
        [value, setValue] = useState(''),
        [error, setError] = useState(''),
        [pending, setPending] = useState(false),
        [expanded, setExpanded] = useState(null)
      const seq = useRef(0),
        queue = useRef(Promise.resolve())
      function act(action, extra = {}) {
        const n = ++seq.current
        setPending(true)
        const work = async () => {
          try {
            const r = await fetch('/api/paidax-chatgpt/account', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action, ...extra }),
            })
            const s = await r.json()
            if (!r.ok) throw Error(s.error)
            if (n === seq.current) {
              set(s)
              setError('')
            }
          } catch (e) {
            if (n === seq.current) setError(e.message)
          } finally {
            if (n === seq.current) setPending(false)
          }
        }
        return (queue.current = queue.current.then(work))
      }
      useEffect(() => {
        void act('state')
        return () => {
          seq.current++
        }
      }, [])
      useEffect(() => {
        if (!state.busy || pending) return
        const id = setTimeout(() => void act('state'), 800)
        return () => clearTimeout(id)
      }, [state, pending])
      return h(
        'section',
        {
          'aria-label': 'ChatGPT 订阅',
          style: {
            border: line,
            borderRadius: 14,
            overflow: 'hidden',
            color: 'var(--dsw-alias-label-primary)',
          },
        },
        h(
          'header',
          { style: { ...space, padding: '14px 16px' } },
          h(
            'div',
            { style: flex },
            h('strong', { style: { fontSize: 16 } }, 'ChatGPT 订阅'),
            h(
              Tag,
              { tone: state.connected ? 'success' : 'quiet' },
              state.connected ? '已连接' : state.busy ? '等待授权' : '未连接',
            ),
          ),
          h(
            'div',
            { style: flex },
            state.busy
              ? btn('取消', { disabled: pending, onClick: () => act('cancel') })
              : state.connected
                ? [
                    btn('刷新模型', {
                      key: 'refresh',
                      variant: 'outline',
                      disabled: pending,
                      onClick: () => act('refresh'),
                    }),
                    btn('断开订阅', {
                      key: 'out',
                      disabled: pending,
                      onClick: () => act('disconnect'),
                    }),
                  ]
                : btn('使用 ChatGPT 登录', {
                    variant: 'primary',
                    disabled: pending,
                    onClick: () => act('login'),
                  }),
          ),
        ),
        state.busy &&
          h(
            'div',
            { style: { ...wrap, padding: '0 16px 14px' } },
            state.url &&
              h(
                'a',
                {
                  href: state.url,
                  target: '_blank',
                  rel: 'noopener noreferrer',
                },
                '打开 ChatGPT 登录页',
              ),
            state.canPaste &&
              h(Input, {
                type: 'password',
                autoComplete: 'off',
                'aria-label': '最终回调地址',
                placeholder: '最终回调地址',
                value,
                onChange: (e) => setValue(e.target.value),
              }),
            state.canPaste &&
              btn('提交', {
                variant: 'outline',
                disabled: pending || !value,
                onClick: () => {
                  void act('callback', { value })
                  setValue('')
                },
              }),
          ),
        (error || state.error) &&
          h(
            'p',
            {
              role: 'alert',
              style: {
                padding: '0 16px',
                color: 'var(--dsw-alias-state-warn-label)',
              },
            },
            error || state.error,
          ),
        state.connected &&
          h(
            'div',
            null,
            h(
              'div',
              {
                style: {
                  ...space,
                  ...secondary,
                  background: soft,
                  padding: '5px 16px',
                  borderTop: line,
                },
              },
              h('span', null, '模型'),
              h('span', null, `${state.models.length} 个`),
            ),
            state.models.map((m) =>
              h(Model, {
                key: m.id,
                m,
                expanded: expanded === m.id,
                open: () => setExpanded((v) => (v === m.id ? null : m.id)),
                act,
                disabled: pending,
              }),
            ),
          ),
      )
    }
    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('settings.models.footer', () =>
          ctx.slots.register(
            { name: 'settings.models.footer', id: 'paidax-chatgpt' },
            Account,
          ),
        )
      },
    }
  },
})
