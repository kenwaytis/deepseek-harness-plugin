window.__ModuleLoader__.load({
  id: '@paidax/dsh-chatgpt',
  factory(require) {
    const { createElement: h, useEffect, useState, useRef } = require('react')
    function Account() {
      const [state, set] = useState({ models: [] }),
        [value, setValue] = useState(''),
        [error, setError] = useState(''),
        [pending, setPending] = useState(false)
      const seq = useRef(0)
      async function act(action, extra = {}) {
        const n = ++seq.current
        setPending(true)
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
      const btn = (label, action) =>
        h(
          'button',
          { type: 'button', disabled: pending, onClick: action },
          label,
        )
      return h(
        'section',
        null,
        h('h3', null, 'ChatGPT 订阅'),
        h('p', null, '独立订阅路由 · 不使用 OpenAI API key'),
        state.busy
          ? h(
              'div',
              null,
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
                h(
                  'label',
                  null,
                  ' 或粘贴最终回调地址：',
                  h('input', {
                    type: 'password',
                    autoComplete: 'off',
                    value,
                    onChange: (e) => setValue(e.target.value),
                  }),
                  btn('提交', () => {
                    void act('callback', { value })
                    setValue('')
                  }),
                ),
              btn('取消', () => act('cancel')),
            )
          : state.connected
            ? h(
                'div',
                null,
                '已连接 ',
                btn('刷新模型', () => act('refresh')),
                btn('断开订阅', () => act('disconnect')),
              )
            : btn('使用 ChatGPT 登录', () => act('login')),
        (error || state.error) &&
          h('p', { role: 'alert' }, error || state.error),
        state.connected &&
          h(
            'ul',
            null,
            state.models.map((m) =>
              h(
                'li',
                { key: m.id },
                h(
                  'label',
                  null,
                  h('input', {
                    type: 'checkbox',
                    checked: m.fast,
                    disabled: pending,
                    onChange: (e) =>
                      act('fast', { model: m.id, enabled: e.target.checked }),
                  }),
                  m.name,
                  ' · Fast',
                ),
              ),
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
