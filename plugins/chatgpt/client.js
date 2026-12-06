window.__ModuleLoader__.load({
  id: '@paidax/dsh-chatgpt',
  factory(require) {
    const { createElement: h, useEffect, useState, useRef } = require('react')
    const dictionaries = {
      zh: { title: 'ChatGPT 订阅', login: '使用 ChatGPT 登录', connected: '已授权', disconnected: '未连接', waiting: '等待授权', cancel: '取消', refresh: '刷新模型', disconnect: '断开订阅', open: '打开授权页面', callback: '最终回调地址', submit: '提交', hint: '模型偏好、Fast 和上下文设置由「模型中心」管理。', confirm: '确定断开 ChatGPT 订阅？正在使用该渠道的会话可能无法继续请求。' },
      en: { title: 'ChatGPT subscription', login: 'Sign in with ChatGPT', connected: 'Authorized', disconnected: 'Not connected', waiting: 'Waiting for authorization', cancel: 'Cancel', refresh: 'Refresh models', disconnect: 'Disconnect', open: 'Open authorization page', callback: 'Final callback URL', submit: 'Submit', hint: 'Manage model preferences, Fast and context settings in Model center.', confirm: 'Disconnect ChatGPT? Sessions using this provider may no longer be able to send requests.' },
      ja: { title: 'ChatGPT サブスクリプション', login: 'ChatGPT でログイン', connected: '認証済み', disconnected: '未接続', waiting: '認証を待機中', cancel: 'キャンセル', refresh: 'モデルを更新', disconnect: '切断', open: '認証ページを開く', callback: '最終コールバック URL', submit: '送信', hint: 'モデル設定、Fast、コンテキスト設定はモデルセンターで管理します。', confirm: 'ChatGPT を切断しますか？この提供元を使うセッションはリクエストできなくなる場合があります。' },
    }
    function Account({ t }) {
      const [state, setState] = useState({}), [pending, setPending] = useState(false), [error, setError] = useState(''), [callback, setCallback] = useState('')
      const alive = useRef(true), busy = useRef(false), abort = useRef(null)
      async function act(action, extra = {}) {
        if (busy.current) return
        if (action === 'disconnect' && !window.confirm(t('confirm'))) return
        busy.current = true; setPending(true)
        try {
          const response = await fetch('/api/paidax-chatgpt/account', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...extra }), signal: abort.current?.signal })
          const value = await response.json()
          if (!response.ok) throw Error(value.error)
          if (alive.current) { setState(value); setError(''); if (action === 'callback') setCallback('') }
        } catch (e) { if (alive.current) setError(e.message) }
        finally { busy.current = false; if (alive.current) setPending(false) }
      }
      useEffect(() => { alive.current = true; abort.current = new AbortController(); void act('state'); return () => { alive.current = false; abort.current.abort() } }, [])
      useEffect(() => {
        if (!state.busy || pending) return
        const timer = setTimeout(() => void act('state'), 1200)
        return () => clearTimeout(timer)
      }, [state, pending])
      const button = (text, action, extra) => h('button', { type: 'button', disabled: pending, onClick: () => act(action, extra) }, text)
      return h('section', { className: 'pcg-account' },
        h('style', null, '.pcg-account{border:1px solid var(--dsw-alias-border-l3);border-radius:12px;padding:16px;color:var(--dsw-alias-label-primary)}.pcg-account header,.pcg-account nav{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.pcg-account header{justify-content:space-between}.pcg-account small,.pcg-account p{color:var(--dsw-alias-label-secondary);font-size:12px}.pcg-account button,.pcg-account input{font:inherit;color:inherit;border:1px solid var(--dsw-alias-border-l3);border-radius:7px;padding:5px 9px;background:var(--dsw-alias-bg-layer-1)}.pcg-account button{cursor:pointer}.pcg-account button:disabled{opacity:.5}.pcg-account [role=alert]{color:var(--dsw-alias-state-warn-label)}'),
        h('header', null, h('strong', null, t('title')), h('small', null, t(state.connected ? 'connected' : state.busy ? 'waiting' : 'disconnected'))),
        h('p', null, t('hint')),
        h('nav', null, state.busy ? button(t('cancel'), 'cancel') : state.connected ? h('span', null, button(t('refresh'), 'refresh'), ' ', button(t('disconnect'), 'disconnect')) : button(t('login'), 'login')),
        state.url && h('p', null, h('a', { href: state.url, target: '_blank', rel: 'noopener noreferrer' }, t('open'))),
        state.canPaste && h('label', null, t('callback'), h('input', { type: 'password', autoComplete: 'off', value: callback, onChange: e => setCallback(e.target.value) }), button(t('submit'), 'callback', { value: callback })),
        (error || state.error) && h('p', { role: 'alert' }, error || state.error))
    }
    return { inject: ['slots', 'locale'], apply(ctx) {
      ctx.effect(() => ctx.locale.register('paidax-chatgpt', dictionaries))
      ctx.slots.inject('settings.models.footer', () => ctx.slots.register({ name: 'settings.models.footer', id: 'paidax-chatgpt', locale: 'paidax-chatgpt' }, Account))
    } }
  },
})
