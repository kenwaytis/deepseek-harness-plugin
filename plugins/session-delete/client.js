window.__ModuleLoader__.load({
  id: '@paidax/dsh-session-delete',
  factory(require) {
    const { createElement: h, useSyncExternalStore } = require('react')
    const ns = 'paidax-session-delete', slot = 'sidebar.workspaces.session.row.action'
    const words = {
      zh: {
        remove: '永久删除会话', busy: '正在检查并删除…', retry: '点击重试', confirm: '此会话或其子代理仍有任务。停止任务并永久删除它们的历史？此操作无法撤销。',
        resident: '未删除：当前宿主仍持有此会话。重启宿主后可再试；不会自动删除。', occupied: '未删除：任务或其他写入仍未释放，请稍后重试。', inProgress: '这个会话或其子会话正在处理另一次删除。', changed: '会话或存储位置已变化，已停止删除。请刷新后检查。',
        expired: '未能及时完成检查，已停止本次删除。', unknown: '未收到删除结果。请刷新会话列表核实后再试。', failed: '删除未完成。请刷新列表，检查剩余历史和宿主日志。', missing: '找不到此会话。请刷新会话列表。', unsupported: '此存储类型不支持删除。', deletedWithWarning: '历史已删除，但未能完全更新工作区。请刷新会话列表。',
      },
      en: {
        remove: 'Permanently delete session', busy: 'Checking and deleting…', retry: 'Click to retry', confirm: 'This session or a delegated session still has work. Stop the work and permanently delete their history? This cannot be undone.',
        resident: 'Not deleted: the host still holds this session. Restart the host and retry; deletion is not queued.', occupied: 'Not deleted: work or another writer is still active. Retry later.', inProgress: 'Deletion is already in progress for this session or a child.', changed: 'The session or storage location changed. Deletion stopped. Refresh and check.',
        expired: 'Checks timed out; this deletion attempt stopped.', unknown: 'No deletion result received. Refresh the session list to verify before retrying.', failed: 'Deletion did not finish. Refresh and check remaining history and the host log.', missing: 'Session not found. Refresh the session list.', unsupported: 'Deletion is not supported for this store.', deletedWithWarning: 'History was deleted, but the workspace did not fully update. Refresh the session list.',
      },
      ja: {
        remove: 'セッションを完全に削除', busy: '確認・削除中…', retry: 'クリックで再試行', confirm: 'このセッションまたは子セッションに実行中のタスクがあります。タスクを停止し、履歴を完全に削除しますか？元に戻せません。',
        resident: '未削除：ホストがセッションを保持しています。再起動後に再試行してください。自動削除はしません。', occupied: '未削除：タスクまたは他の書き込みが使用中です。後で再試行してください。', inProgress: 'このセッションまたは子セッションを削除処理中です。', changed: 'セッションまたは保存場所が変わったため削除を中止しました。更新して確認してください。',
        expired: '確認がタイムアウトし、削除を中止しました。', unknown: '削除結果を取得できませんでした。一覧を更新して確認してください。', failed: '削除は完了しませんでした。残りの履歴とホストログを確認してください。', missing: 'セッションが見つかりません。一覧を更新してください。', unsupported: 'このストレージは削除に対応していません。', deletedWithWarning: '履歴は削除されましたが、ワークスペースの更新は完了していません。一覧を更新してください。',
      },
    }
    function Button({ sessionId, displayTitle, t, actions }) {
      const status = useSyncExternalStore(actions.subscribe, () => actions.read(sessionId))
      if (!status) return null
      const busy = status === 'busy', failed = !busy && status !== 'remove'
      const label = t(status) + (failed ? ' · ' + t('retry') : '')
      return h('button', { type: 'button', className: 'paidax-delete-session', disabled: busy,
        title: label, 'aria-label': label, 'aria-busy': busy, onClick(e) { e.stopPropagation(); void actions.remove(sessionId, displayTitle, t) } },
      h('svg', { viewBox: '0 0 16 16', width: 16, height: 16, fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
        h('path', { d: failed ? 'M8 2 15 14H1ZM8 6v4m0 2h.01' : busy ? 'M4 2h8M4 14h8M5 2c0 3 1 4 3 6-2 2-3 3-3 6m6-12c0 3-1 4-3 6 2 2 3 3 3 6' : 'M2.5 4.5h11M6 4V2.5h4V4m-6.5.5.8 9h7.4l.8-9M6.5 7v4m3-4v4' })))
    }
    return { inject: ['slots', 'locale', 'sessions', 'uiWorkspace', 'workspaces'], apply(ctx) {
      ctx.effect(() => ctx.locale.register(ns, words))
      const url = '/api/paidax-session-delete', listeners = new Set(), rows = new Map(), lifetime = new AbortController()
      let enabled = false
      function publish() { for (const fn of listeners) fn() }
      function signal(ms) { return AbortSignal.any([lifetime.signal, AbortSignal.timeout(ms)]) }
      async function detect() {
        if (enabled) return
        try {
          const res = await fetch(url, { cache: 'no-store', signal: signal(5000) })
          if (res.ok && (await res.json()).enabled && !lifetime.signal.aborted) { enabled = true; publish() }
        } catch { /* Retry capability detection on focus, not a polling loop. */ }
      }
      function notify(text) {
        const menus = ctx.get?.('contextMenus')
        if (menus) menus.notify(text)
        else window.alert(text)
      }
      async function post(id, confirmedAt) {
        const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: signal(15000), body: JSON.stringify({ sessionId: id, confirmedAt }) })
        const data = await res.json()
        const valid = res.ok ? ['deleted', 'deletedWithWarning'] : ['confirm', 'resident', 'occupied', 'inProgress', 'changed', 'expired', 'failed', 'missing', 'unsupported']
        if (!valid.includes(data.status)) throw Error('unexpected response')
        return data
      }
      function navigate(targets, groupId) {
        if (!targets.some(id => ctx.sessions.retainInfo(id).getSnapshot().retainedBy.mainView)) return
        const list = ctx.sessions.list.getSnapshot(), ws = ctx.workspaces.list.getSnapshot()
        const group = ws.items.find(w => w.workspaceId === groupId), omit = new Set([...targets, ...ws.archivedSessionIds])
        const other = [...group?.sessionIds ?? [], ...list.ids].find(key => {
          const row = list.byId[key]
          return !omit.has(key) && rows.get(key) !== 'busy' && row && !row.blank && row.origin !== 'subagent' && row.origin !== 'side'
        })
        if (other) ctx.uiWorkspace.openSession(other)
        else ctx.uiWorkspace.startSession(group?.workspaceId)
      }
      const actions = { read: id => enabled && (rows.get(id) ?? 'remove'), subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) }, async remove(id, title, t) {
        if (!enabled || rows.get(id) === 'busy') return
        rows.set(id, 'busy'); publish()
        let outcome, deleted = false
        try {
          const group = ctx.workspaces.list.getSnapshot().items.find(w => w.sessionIds.includes(id))
          let result = await post(id)
          if (result.status === 'confirm' && Number.isFinite(result.at)) {
            if (lifetime.signal.aborted || !window.confirm([title, t('confirm')].filter(Boolean).join('\n\n'))) return
            result = await post(id, result.at)
          }
          if (lifetime.signal.aborted) return
          deleted = ['deleted', 'deletedWithWarning'].includes(result.status) && Array.isArray(result.targets)
          if (!deleted) { outcome = Object.hasOwn(words.en, result.status) && result.status !== 'confirm' ? result.status : 'unknown'; return }
          if (result.status === 'deletedWithWarning') outcome = result.status
          navigate(result.targets, group?.workspaceId)
        } catch { outcome = deleted ? 'deletedWithWarning' : 'unknown' }
        finally {
          if (outcome && !deleted) rows.set(id, outcome); else rows.delete(id)
          if (!lifetime.signal.aborted) {
            publish()
            if (deleted || outcome === 'unknown' || outcome === 'missing' || outcome === 'failed') {
              void Promise.resolve().then(() => ctx.sessions.refresh()).catch(() => {
                if (deleted && !lifetime.signal.aborted) notify(t('deletedWithWarning'))
              })
            }
            if (outcome) notify([title, t(outcome)].filter(Boolean).join('\n'))
          }
        }
      } }
      ctx.effect(() => {
        const style = document.createElement('style')
        style.textContent = '.paidax-delete-session{display:inline-grid;place-items:center;width:24px;height:24px;margin-inline:-2px;padding:0;border:0;border-radius:5px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}.paidax-delete-session:hover,.paidax-delete-session:focus-visible{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}.paidax-delete-session:disabled{opacity:.55;cursor:wait}'
        document.head.append(style); void detect(); window.addEventListener('focus', detect)
        return () => { lifetime.abort(); style.remove(); window.removeEventListener('focus', detect) }
      })
      ctx.slots.inject(slot, () => ctx.slots.register({ name: slot, id: ns, order: 50, locale: ns, inject: () => ({ actions }) }, Button))
    } }
  },
})
