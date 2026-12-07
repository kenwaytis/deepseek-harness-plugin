window.__ModuleLoader__.load({
  id: '@paidax/dsh-subscription-quota',
  factory(require) {
    const { createElement: h, useCallback, useEffect, useId, useRef, useState } = require('react')
    const ns = 'paidax-subscription-quota'
    const slot = 'conversation.composer.dock'
    const usageUrl = 'https://chatgpt.com/settings/usage'
    const path = '/api/paidax-subscription-quota'
    const dictionaries = {
      zh: {
        lang: 'zh-CN', chip: '订阅额度', title: 'ChatGPT 套餐额度',
        intro: '只显示套餐额度，不含 DSH 应用上限。',
        setup: '首次查看需单独授权。授权页会自动在浏览器中打开，请选择与 ChatGPT 渠道相同的账号和工作区；此授权只用于查询额度。',
        openHint: '授权页已在浏览器中打开；如果没有出现，请点击下面的链接。',
        missing: '请先安装并启用「ChatGPT 订阅」插件。', disconnected: '请先在「设置 → 模型」登录 ChatGPT 渠道。',
        authorize: '授权查看额度', waiting: '等待浏览器授权', openAuth: '打开 OpenAI 授权页', cancel: '取消授权',
        refresh: '刷新', refreshing: '正在读取额度…', disconnect: '断开额度授权',
        confirm: '断开只存于本机的额度授权？ChatGPT 模型登录不受影响。', usage: '在 ChatGPT 查看用量',
        close: '关闭', noReading: '暂无额度读数。', five: '5 小时', week: '每周', shortFive: '5h', shortWeek: '7d',
        minutes: '{count} 分钟窗口', remaining: '剩余 {percent}', resets: '重置于 {date}', noReset: '未返回重置时间',
        updated: '读取于 {date}', stale: '上次读数，可能已过期',
        authorizationFailed: '授权失败或已超时。请在运行 DSH 的设备上打开授权页，避免同时进行其他登录。',
        reauthorize: '额度授权无效或已过期，请重新授权。', unavailable: '无法读取额度，请重试或打开官方用量页。',
        throttled: '用量接口暂时限流，请稍后重试。', invalidAction: '额度操作不可用。', channelRequired: '请先连接 ChatGPT 渠道。',
        transportError: '无法连接额度插件，请重试。',
      },
      en: {
        lang: 'en', chip: 'Plan quota', title: 'ChatGPT plan quota',
        intro: 'Plan limits only; does not include a separate DSH app cap.',
        setup: 'Authorize once. The authorization page opens in your browser; choose the same account and workspace as the ChatGPT channel. This sign-in is used only to read quota.',
        openHint: 'The authorization page opens in your browser; use the link below if it does not appear.',
        missing: 'Install and enable the ChatGPT subscription plugin first.', disconnected: 'Sign in to the ChatGPT channel in Settings → Models first.',
        authorize: 'Authorize quota access', waiting: 'Waiting for browser authorization', openAuth: 'Open OpenAI authorization page', cancel: 'Cancel authorization',
        refresh: 'Refresh', refreshing: 'Reading quota…', disconnect: 'Disconnect quota access',
        confirm: 'Remove the locally stored quota authorization? Your ChatGPT model sign-in will not change.', usage: 'View usage in ChatGPT',
        close: 'Close', noReading: 'No quota reading yet.', five: '5 hours', week: 'Weekly', shortFive: '5h', shortWeek: '7d',
        minutes: '{count}-minute window', remaining: '{percent} remaining', resets: 'Resets {date}', noReset: 'Reset time not provided',
        updated: 'Read at {date}', stale: 'Last reading; may be out of date',
        authorizationFailed: 'Authorization failed or timed out. Open the page on the device running DSH and finish any other pending sign-ins first.',
        reauthorize: 'Quota authorization is invalid or expired. Authorize again.', unavailable: 'Could not read quota. Try again or open the ChatGPT usage page.',
        throttled: 'The usage endpoint is temporarily rate-limited. Try again later.', invalidAction: 'Quota action unavailable.', channelRequired: 'Connect the ChatGPT channel first.',
        transportError: 'Could not reach the quota plugin. Try again.',
      },
      ja: {
        lang: 'ja', chip: 'プランの残量', title: 'ChatGPT プランの残量',
        intro: 'プランの上限のみを表示します。DSH アプリ個別の上限は含まれません。',
        setup: '初回は個別の認証が必要です。認証ページはブラウザーで自動的に開きます。ChatGPT チャンネルと同じアカウント・ワークスペースを選んでください。認証は残量の確認にのみ使います。',
        openHint: '認証ページはブラウザーで自動的に開きます。開かない場合は下のリンクを使用してください。',
        missing: '先に ChatGPT サブスクリプションプラグインをインストールして有効にしてください。', disconnected: '先に「設定 → モデル」で ChatGPT チャンネルにログインしてください。',
        authorize: '残量の確認を許可', waiting: 'ブラウザーでの認証を待機中', openAuth: 'OpenAI の認証ページを開く', cancel: '認証をキャンセル',
        refresh: '更新', refreshing: '残量を取得中…', disconnect: '残量確認の認証を解除',
        confirm: 'ローカルに保存した残量確認の認証を解除しますか？ChatGPT モデルのログインには影響しません。', usage: 'ChatGPT で使用量を確認',
        close: '閉じる', noReading: '残量はまだ取得されていません。', five: '5 時間', week: '週ごと', shortFive: '5h', shortWeek: '7d',
        minutes: '{count} 分の期間', remaining: '残り {percent}', resets: '{date} にリセット', noReset: 'リセット時刻は取得できませんでした',
        updated: '取得時刻：{date}', stale: '前回の取得値です。最新でない可能性があります',
        authorizationFailed: '認証に失敗したか、時間切れです。DSH を実行している端末で認証ページを開き、他のログインを先に完了してください。',
        reauthorize: '認証が無効か期限切れです。もう一度認証してください。', unavailable: '残量を取得できませんでした。再試行するか、ChatGPT の使用量ページを開いてください。',
        throttled: '使用量の取得が一時的に制限されています。時間をおいて再試行してください。', invalidAction: '残量の操作を実行できません。', channelRequired: '先に ChatGPT チャンネルを接続してください。',
        transportError: '残量プラグインに接続できませんでした。再試行してください。',
      },
    }
    const errorKeys = new Set(['authorizationFailed', 'reauthorize', 'unavailable', 'throttled', 'invalidAction', 'channelRequired'])
    const styles = `
      .psq-chip,.psq-panel button{font:inherit;color:inherit;cursor:pointer}
      .psq-chip{display:inline-flex;align-items:center;gap:5px;max-inline-size:100%;min-inline-size:0;height:24px;padding:0 6px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);font-size:12px;white-space:nowrap}
      .psq-chip>span{overflow:hidden;text-overflow:ellipsis}
      .psq-chip:hover,.psq-chip[aria-expanded=true],.psq-panel button:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
      .psq-chip:focus-visible,.psq-panel :is(button,a):focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}
      .psq-panel{position:fixed;inset:auto;margin:0;box-sizing:border-box;overflow:auto;width:min(320px,calc(100vw - 16px));padding:14px;border:1px solid var(--dsw-alias-border-l3);border-radius:12px;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1);font-size:13px;line-height:1.45}
      .psq-panel header,.psq-row-label,.psq-actions{display:flex;align-items:center;gap:8px}
      .psq-panel header,.psq-row-label{justify-content:space-between}
      .psq-panel h2{font-size:14px;margin:0}
      .psq-panel p{margin:8px 0;color:var(--dsw-alias-label-secondary)}
      .psq-panel [role=alert],.psq-panel .psq-stale{color:var(--dsw-alias-state-warn-label)}
      .psq-panel small{display:block;color:var(--dsw-alias-label-secondary);font-size:12px}
      .psq-panel progress{width:100%;height:5px;accent-color:var(--dsw-alias-state-business-primary)}
      .psq-panel ul{margin:10px 0;padding:0;list-style:none}
      .psq-panel li+li{margin-top:10px}
      .psq-track{height:5px;border-radius:4px;overflow:hidden;background:var(--dsw-alias-bg-layer-2);margin:4px 0}
      .psq-track>span{display:block;height:100%;background:var(--dsw-alias-state-business-primary)}
      .psq-actions{flex-wrap:wrap;margin:10px 0 0}
      .psq-panel button{padding:4px 8px;border:1px solid var(--dsw-alias-border-l3);border-radius:6px;background:transparent}
      .psq-panel button:disabled{opacity:.55;cursor:default}
      .psq-panel .psq-close{font-size:17px;padding:0 6px;border:0}
      .psq-panel a{color:var(--dsw-alias-state-business-primary);overflow-wrap:anywhere}
    `

    // The authorization page belongs in a real browser: the loopback callback
    // must reach the device running DSH, so the page opens from this window
    // (the Desktop shell forwards it to the default browser). One attempt per
    // authorization URL; the panel keeps the link when the shell refuses.
    function openAuthorization(url, opened) {
      if (!url || opened === url) return opened
      try { window.open(url, '_blank', 'noopener,noreferrer') } catch { /* keep the manual link */ }
      return url
    }

    function Quota({ t }) {
      const [state, setState] = useState(null)
      const [pending, setPending] = useState('')
      const [failure, setFailure] = useState('')
      const [expanded, setExpanded] = useState(false)
      const [clock, setClock] = useState(Date.now)
      const life = useRef(null), operations = useRef(null), anchor = useRef(null), panel = useRef(null)
      const id = useId()
      const request = useCallback(async (action) => {
        if (!life.current) return
        const previous = operations.current
        if (previous && (previous.action !== 'state' || action === 'state')) return
        previous?.controller.abort()
        const owner = life.current
        const operation = { action, controller: new AbortController() }
        operations.current = operation
        if (action !== 'state') setPending(action)
        try {
          const fetchHost = globalThis.__DSH_TRANSPORT__?.fetch ?? globalThis.fetch
          const response = await fetchHost(new URL(path, document.baseURI).href, {
            method: 'POST', signal: AbortSignal.any([owner.signal, operation.controller.signal, AbortSignal.timeout(20_000)]),
            headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }),
          })
          if (owner.signal.aborted || operations.current !== operation) return
          if (response.status === 403) { setState({ forbidden: true }); return }
          const data = await response.json()
          if (!response.ok) throw new Error(errorKeys.has(data?.error) ? data.error : 'transportError')
          if (owner.signal.aborted || operations.current !== operation) return
          setState(data)
          setFailure('')
          setClock(Date.now())
          return data
        } catch (error) {
          if (!owner.signal.aborted && operations.current === operation) setFailure(errorKeys.has(error.message) ? error.message : 'transportError')
        } finally {
          if (operations.current === operation) {
            operations.current = null
            if (!owner.signal.aborted) setPending('')
          }
        }
      }, [])

      useEffect(() => {
        const owner = new AbortController()
        life.current = owner
        void (async () => {
          const current = await request('state')
          // Read once on load so the chip shows the plan quota without opening the panel.
          if (current?.connected && current.channel === 'ready' && (!current.reading || current.stale)) await request('open')
        })()
        return () => { owner.abort(); operations.current = null; life.current = null }
      }, [request])

      // Top layer avoids clipping by the composer and restores focus on Escape.
      const position = useCallback(() => {
        const target = panel.current, trigger = anchor.current
        if (!target || !trigger) return
        const box = trigger.getBoundingClientRect(), viewport = window.visualViewport
        const leftEdge = viewport?.offsetLeft ?? 0, topEdge = viewport?.offsetTop ?? 0
        const rightEdge = leftEdge + (viewport?.width ?? window.innerWidth)
        const bottomEdge = topEdge + (viewport?.height ?? window.innerHeight)
        const above = box.top - topEdge - 14, below = bottomEdge - box.bottom - 14
        const up = above >= 280 || above >= below
        const width = Math.min(320, Math.max(0, rightEdge - leftEdge - 16))
        Object.assign(target.style, {
          width: `${width}px`,
          left: `${Math.max(leftEdge + 8, Math.min(box.left, rightEdge - width - 8))}px`,
          top: up ? 'auto' : `${box.bottom + 6}px`,
          bottom: up ? `${window.innerHeight - box.top + 6}px` : 'auto',
          maxHeight: `${Math.max(0, up ? above : below)}px`,
        })
      }, [])
      useEffect(() => {
        if (!expanded) return
        position()
        window.addEventListener('resize', position)
        window.addEventListener('scroll', position, true)
        window.visualViewport?.addEventListener('resize', position)
        window.visualViewport?.addEventListener('scroll', position)
        return () => {
          window.removeEventListener('resize', position)
          window.removeEventListener('scroll', position, true)
          window.visualViewport?.removeEventListener('resize', position)
          window.visualViewport?.removeEventListener('scroll', position)
        }
      }, [expanded, position])
      useEffect(() => {
        if (!expanded) return
        void request('open')
      }, [expanded, request])
      const authorizing = Boolean(state?.authorizing)
      // Follow an authorization attempt even while the panel is closed, so the
      // reading appears on its own once the browser hands the code back.
      useEffect(() => {
        if (!authorizing) return
        let disposed = false
        const timer = setInterval(async () => {
          const current = await request('state')
          if (!disposed && current?.connected && !current.authorizing && !current.error) await request('open')
        }, 800)
        return () => { disposed = true; clearInterval(timer) }
      }, [authorizing, request])
      const openedAuth = useRef(null)
      useEffect(() => { openedAuth.current = openAuthorization(state?.authorizationUrl, openedAuth.current) },
        [state?.authorizationUrl])
      useEffect(() => {
        if (!state?.reading || state.stale) return
        const { observedAt, windows } = state.reading
        const staleAt = Math.min(observedAt + 300_000, ...windows.map(w => w.resetsAt ?? Infinity))
        if (clock >= staleAt) return
        const timeout = setTimeout(() => setClock(Date.now()), Math.max(1, staleAt - Date.now()))
        return () => clearTimeout(timeout)
      }, [state, clock])

      if (state?.forbidden) return null
      const lang = t('lang')
      const formatDate = stamp => new Intl.DateTimeFormat(lang, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(stamp)
      const formatPercent = value => new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 2 }).format(value / 100)
      const windowName = seconds => seconds === 18000 ? t('five') : seconds === 604800 ? t('week') : t('minutes', { count: Math.round(seconds / 60) })
      const reading = state?.reading
      const stale = reading && (state.stale || failure || clock - reading.observedAt >= 300_000 || reading.windows.some(w => w.resetsAt != null && clock >= w.resetsAt))
      const first = stale ? null : reading?.windows[0]
      const shortWindow = first?.seconds === 18000 ? t('shortFive') : first?.seconds === 604800 ? t('shortWeek') : ''
      const summary = first ? `${t('chip')} · ${[shortWindow, formatPercent(first.remaining)].filter(Boolean).join(' ')}` : t('chip')
      const button = (label, action) => h('button', { type: 'button', disabled: !!pending, onClick: () => {
        if (action !== 'disconnect' || window.confirm(t('confirm'))) void request(action)
      } }, t(label))
      const issue = failure || state?.error
      const waiting = pending === 'open' || pending === 'refresh' ? 'refreshing' : authorizing ? 'waiting' : null
      return h('div', { className: 'psq-seat' },
        h('style', null, styles),
        h('button', { type: 'button', className: 'psq-chip', ref: anchor, popoverTarget: id,
          'aria-controls': id, 'aria-expanded': expanded, 'aria-haspopup': 'dialog',
          title: t('title'), onClick: position },
        h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, 'aria-hidden': true },
          h('path', { d: 'M2.5 11.5a5.5 5.5 0 1 1 11 0M8 10l2.4-2.4M2.5 11.5h11', strokeLinecap: 'round' })),
        h('span', null, summary)),
        h('div', { id, className: 'psq-panel', ref: panel, popover: 'auto', role: 'dialog', 'aria-labelledby': `${id}-title`, 'data-window-drag-exclude': '',
          onToggle: event => setExpanded(event.currentTarget.matches(':popover-open')) },
        h('header', null, h('h2', { id: `${id}-title` }, t('title')),
          h('button', { type: 'button', className: 'psq-close', 'aria-label': t('close'), popoverTarget: id, popoverTargetAction: 'hide' }, '×')),
        h('p', null, t('intro')),
        state?.channel && state.channel !== 'ready' ? h('p', null, t(state.channel)) : null,
        state?.channel === 'ready' && state.needsAuthorization && !state.authorizing ? h('p', null, t('setup')) : null,
        waiting ? h('div', { role: 'status' }, h('p', null, t(waiting)), h('progress', { 'aria-label': t(waiting) })) : null,
        state?.authorizationUrl ? h('div', null, h('small', null, t('openHint')),
          h('p', null, h('a', { href: state.authorizationUrl, target: '_blank', rel: 'noopener noreferrer' }, t('openAuth')))) : null,
        issue ? h('p', { role: 'alert' }, t(issue)) : null,
        reading ? h('div', null,
          stale ? h('p', { className: 'psq-stale' }, t('stale')) : null,
          h('ul', null, reading.windows.map((row, i) => h('li', { key: `${row.seconds}-${i}` },
            h('div', { className: 'psq-row-label' }, h('span', null, windowName(row.seconds)), h('strong', null, t('remaining', { percent: formatPercent(row.remaining) }))),
            h('div', { className: 'psq-track', 'aria-hidden': true }, h('span', { style: { width: `${row.remaining}%` } })),
            h('small', null, row.resetsAt == null ? t('noReset') : t('resets', { date: formatDate(row.resetsAt) }))))),
          h('small', null, t('updated', { date: formatDate(reading.observedAt) })))
          : state?.connected && state.channel === 'ready' && !issue && !pending ? h('p', null, t('noReading')) : null,
        h('div', { className: 'psq-actions' },
          state?.authorizing ? button('cancel', 'cancel') : null,
          state?.channel === 'ready' && !state.authorizing && state.needsAuthorization ? button('authorize', 'authorize') : null,
          state?.connected && state.channel === 'ready' && !state.authorizing && !state.needsAuthorization ? button('refresh', 'refresh') : null,
          state?.connected && !state.authorizing ? button('disconnect', 'disconnect') : null,
          !state && failure ? button('refresh', 'open') : null,
          h('a', { href: usageUrl, target: '_blank', rel: 'noopener noreferrer' }, t('usage')))))
    }
    return { inject: ['slots', 'locale'], apply(ctx) {
      ctx.effect(() => ctx.locale.register(ns, dictionaries))
      ctx.slots.inject(slot, () => ctx.slots.register({ name: slot, id: ns, order: 2, locale: ns }, Quota))
    } }
  },
})
