window.__ModuleLoader__.load({
  id: '@paidax/dsh-session-delete',
  factory(require) {
    const { createElement: h, useSyncExternalStore } = require('react')
    const ns = 'paidax-session-delete', slot = 'sidebar.workspaces.session.row.action'
    const words = {
      en: { remove: 'Permanently delete session', pending: 'Waiting to delete', failed: 'Deletion failed. Retry' },
      zh: { remove: '永久删除会话', pending: '等待删除', failed: '删除失败，点击重试' },
      ja: { remove: 'セッションを完全に削除', pending: '削除待ち', failed: '削除失敗。再試行' },
    }
    function Button({ sessionId, t, actions }) {
      const state = useSyncExternalStore(actions.subscribe, actions.read)
      if (!state.enabled) return null
      const failed = state.failed.includes(sessionId), busy = state.pending.includes(sessionId) && !failed
      const label = t(failed ? 'failed' : busy ? 'pending' : 'remove')
      return h('button', { type: 'button', className: 'paidax-delete-session', disabled: busy,
        title: label, 'aria-label': label, 'aria-busy': busy, onClick(e) { e.stopPropagation(); void actions.remove(sessionId) } },
      h('svg', { viewBox: '0 0 16 16', width: 16, height: 16, fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
        h('path', { d: failed ? 'M8 2 15 14H1ZM8 6v4m0 2h.01' : busy ? 'M4 2h8M4 14h8M5 2c0 3 1 4 3 6-2 2-3 3-3 6m6-12c0 3-1 4-3 6 2 2 3 3 3 6' : 'M2.5 4.5h11M6 4V2.5h4V4m-6.5.5.8 9h7.4l.8-9M6.5 7v4m3-4v4' })))
    }
    return { inject: ['slots', 'locale', 'sessions', 'uiWorkspace', 'workspaces'], apply(ctx) {
      ctx.effect(() => ctx.locale.register(ns, words))
      const url = '/api/paidax-session-delete', listeners = new Set(), active = new Set(), errors = new Set()
      let host = { enabled: false, pending: [], failed: [] }, state = host, timer, closed = false, rev = 0
      function publish() {
        state = { enabled: host.enabled, pending: [...host.pending, ...active], failed: [...host.failed, ...errors] }
        for (const fn of listeners) fn()
      }
      function later() {
        if (!closed && !timer && host.pending.some(id => !host.failed.includes(id))) timer = setTimeout(() => { timer = undefined; void sync() }, 2500)
      }
      async function sync() {
        const seq = ++rev
        try {
          const res = await fetch(url, { cache: 'no-store' })
          if (!res.ok) return
          const next = await res.json()
          if (closed || seq !== rev) return
          const removed = host.pending.some(id => !next.pending.includes(id))
          host = next; publish()
          if (removed) await ctx.sessions.refresh()
        } catch { /* Recheck on the next poll or window focus. */ } finally { later() }
      }
      const selected = ids => ids.some(id => ctx.sessions.retainInfo(id).getSnapshot().retainedBy.mainView)
      const actions = { read: () => state, subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) }, async remove(id) {
        if (active.has(id)) return
        active.add(id); errors.delete(id); publish()
        const sourceGroup = ctx.workspaces.list.getSnapshot().items.find(w => w.sessionIds.includes(id))
        try {
          const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessionId: id }) })
          if (!res.ok) throw Error('delete')
          const next = await res.json()
          if (closed) return
          ++rev; host = next
          const targets = next.targets
          if (selected(targets)) {
            const list = ctx.sessions.list.getSnapshot(), ws = ctx.workspaces.list.getSnapshot()
            const group = ws.items.find(w => w.workspaceId === sourceGroup?.workspaceId), omit = new Set([...targets, ...next.pending, ...ws.archivedSessionIds])
            const other = [...group?.sessionIds ?? [], ...list.ids].find(key => {
              const row = list.byId[key]
              return !omit.has(key) && row && !row.blank && row.origin !== 'subagent' && row.origin !== 'side'
            })
            if (other) ctx.uiWorkspace.openSession(other)
            else ctx.uiWorkspace.startSession(group?.workspaceId)
          }
          await ctx.sessions.refresh()
        } catch { errors.add(id) } finally { active.delete(id); publish(); later() }
      } }
      ctx.effect(() => {
        const style = document.createElement('style')
        style.textContent = '.paidax-delete-session{display:inline-grid;place-items:center;width:24px;height:24px;margin-inline:-2px;padding:0;border:0;border-radius:5px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}.paidax-delete-session:hover,.paidax-delete-session:focus-visible{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}.paidax-delete-session:disabled{opacity:.55;cursor:wait}'
        document.head.append(style); void sync(); window.addEventListener('focus', sync)
        return () => { closed = true; clearTimeout(timer); style.remove(); window.removeEventListener('focus', sync) }
      })
      ctx.slots.inject(slot, () => ctx.slots.register({ name: slot, id: ns, order: 50, locale: ns, inject: () => ({ actions }) }, Button))
    } }
  },
})
