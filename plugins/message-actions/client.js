window.__ModuleLoader__.load({
  id: '@paidax/dsh-message-actions',
  factory(require) {
    const {
      createElement: h,
      useEffect,
      useSyncExternalStore,
      useState,
      useRef,
    } = require('react')
    const kind = 'paidax-message-actions'
    const labels = {
      zh: {
        edit: '编辑',
        branch: '分支',
        delete: '删除',
        hint: '在新分支中移除最后一轮，原会话保留',
        editing: '编辑消息 · 发送后创建分支',
        cancel: '取消',
        send: '发送',
        add: '添加附件',
        remove: '移除',
        missing: '无法恢复，请补传或移除',
        busy: '正在处理…',
        failed: '操作失败',
        image: '图片',
        unknown: '不支持的内容',
      },
      en: {
        edit: 'Edit',
        branch: 'Branch',
        delete: 'Delete',
        hint: 'Remove the last exchange in a new branch; keep the original',
        editing: 'Edit message · sending creates a branch',
        cancel: 'Cancel',
        send: 'Send',
        add: 'Add attachment',
        remove: 'Remove',
        missing: 'Unavailable; replace or remove',
        busy: 'Working…',
        failed: 'Action failed',
        image: 'Image',
        unknown: 'Unsupported content',
      },
      ja: {
        edit: '編集',
        branch: '分岐',
        delete: '削除',
        hint: '新しい分岐で最後のやり取りを削除します。元の会話は残ります',
        editing: 'メッセージを編集 · 送信時に分岐',
        cancel: 'キャンセル',
        send: '送信',
        add: '添付',
        remove: '外す',
        missing: '復元できません。再添付または削除してください',
        busy: '処理中…',
        failed: '操作に失敗しました',
        image: '画像',
        unknown: '未対応の内容',
      },
    }
    const icons = {
      edit: 'M3 13.5V11l8-8 2.5 2.5-8 8zM9.5 4.5 12 7',
      branch:
        'M4 3v10m0-5c5 0 7-1 7-5M2.5 3a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0m7 0a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0',
      delete: 'M2.5 4h11M6 4V2h4v2m-6.5 0 .8 10h7.4l.8-10M6.5 6.5v5m3-5v5',
    }
    const css = `.pma-row{display:flex;align-items:center;gap:3px;color:var(--dsw-alias-label-secondary);min-width:0}.pma-row[data-user=true]{justify-content:flex-end}.pma-row button{display:inline-grid;place-items:center;background:none;border:0;color:inherit;border-radius:5px;width:26px;height:26px;cursor:pointer}.pma-row button:hover,.pma-row button:focus-visible{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}.pma-editor{box-sizing:border-box;width:100%;padding:12px;border:1px solid var(--dsw-alias-border-l2);border-radius:14px;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-base);box-shadow:0 2px 8px var(--dsw-alias-border-l1)}.pma-editor textarea{display:block;box-sizing:border-box;width:100%;font:inherit;color:inherit;background:transparent;border:0;padding:8px 0;resize:vertical;min-height:68px;max-height:35vh}.pma-editor footer,.pma-files{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.pma-editor button{font:inherit;border:1px solid var(--dsw-alias-border-l2);border-radius:7px;padding:4px 10px;color:inherit;background:var(--dsw-alias-bg-layer-1);cursor:pointer}.pma-editor button:disabled{opacity:.55}.pma-editor footer button:first-of-type{margin-inline-start:auto}.pma-editor small{color:var(--dsw-alias-label-secondary)}.pma-files{margin-block:5px}.pma-files span{overflow-wrap:anywhere}.pma-error{font-size:12px;color:var(--dsw-alias-label-primary)}`
    const asResult = (r) => {
      if (!r.ok) throw Error(r.error.message)
      return r.value
    }
    async function host(payload) {
      const res = await fetch('/api/paidax-message-actions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw Error(data.error ?? `HTTP ${res.status}`)
      return data
    }
    function match(event) {
      if (event.surfaceOp !== 'append') return null
      const d = event.data
      if (
        !(event.type === 'user/message'
          ? d.source.kind === 'user'
          : !d.interrupted &&
            d.message.content.some((p) => p.type === 'text' && p.text.trim()))
      )
        return null
      return { id: String(event.seq), role: 'start' }
    }
    const definition = {
      kind,
      target: 'chat',
      match: { 'user/message': match, 'assistant/message': match },
      start: (_, m) => m.event,
      update: (c) => c.state,
      buildViewNode(c) {
        const e = c.state,
          location = c.start?.location
        if (!e || !location) return null
        const user = e.type === 'user/message',
          tail = location.turn?.data.get('turn-tail')
        // A completed turn gains native actions. Never withdraw a materialized
        // key: the assembler expects a hidden upsert on live completion.
        const nativeBranch =
          !user &&
          tail?.closing?.finalNode.seq === e.seq &&
          !tail.branchUnavailable
        return {
          key: c.key,
          id: c.id,
          target: 'chat',
          kind,
          location,
          visibility: nativeBranch ? 'hidden' : 'visible',
          groupTree: 'turn',
          anchorSeq: e.seq + 0.01,
          data: { user, seq: e.seq, content: user ? e.data.content : null },
        }
      },
    }
    const latestCache = new WeakMap()
    function latestUser(snapshot) {
      if (!latestCache.has(snapshot)) {
        let seq = -1
        for (let i = snapshot.order.length - 1; i >= 0; i--) {
          const n = snapshot.nodes.get(snapshot.order[i])
          if (n?.kind === kind && n.data.user) {
            seq = n.data.seq
            break
          }
        }
        latestCache.set(snapshot, seq)
      }
      return latestCache.get(snapshot)
    }
    const imageTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
    function draftFor(content) {
      return {
        text: content
          .filter((p) => p.type === 'text')
          .map((p) => p.text)
          .join('\n'),
        files: content.flatMap((p, index) =>
          p.type === 'text'
            ? []
            : [
                {
                  index,
                  type: p.type,
                  name: p.attachment?.name,
                  ref: p.attachment,
                  unavailable:
                    !p.attachment || !['file', 'image'].includes(p.type),
                },
              ],
        ),
        busy: false,
        error: '',
      }
    }
    return {
      inject: [
        'slots',
        'locale',
        'sessions',
        'remote',
        'remote.session',
        'uiConversation',
        'uiWorkspace',
        'fileUpload',
      ],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(kind, labels))
        ctx.effect(() => {
          const tag = document.createElement('style')
          tag.textContent = css
          document.head.append(tag)
          return () => tag.remove()
        })
        ctx.uiConversation.events.register(definition)
        const drafts = new Map(),
          active = new Set()
        function close(id) {
          const state = drafts.get(id)
          drafts.delete(id)
          state?.dispose?.()
        }
        ctx.effect(() => () => {
          for (const id of drafts.keys()) close(id)
        })
        function begin(id, data) {
          if (drafts.get(id)?.value.busy) return
          close(id)
          const listeners = new Set()
          const state = {
            seq: data.seq,
            value: draftFor(data.content),
            subscribe: (fn) => {
              listeners.add(fn)
              return () => listeners.delete(fn)
            },
            read: () => state.value,
            patch: (delta) => {
              state.value = { ...state.value, ...delta }
              for (const l of listeners) l()
            },
          }
          drafts.set(id, state)
          state.dispose = ctx.slots.register(
            {
              name: 'conversation.composer',
              locale: kind,
              select: (owner) =>
                owner.sessionId === id && !owner.pendingInteraction
                  ? state
                  : null,
            },
            Editor,
          )
        }
        async function create(id, seq, op, onCreated) {
          const cut =
            op === 'branch'
              ? { atSeq: seq }
              : await host({ op, sessionId: id, seq })
          if (cut.blank) {
            const child = await ctx.sessions.create({
              cwd: cut.cwd,
              agentPreset: cut.agentPreset,
            })
            onCreated?.(child)
            return child
          }
          return ctx.uiWorkspace.forkSession(id, onCreated, {
            atSeq: cut.atSeq,
          })
        }
        async function submit(id, state, t) {
          const d = state.value
          if (
            d.busy ||
            d.files.some((f) => f.unavailable) ||
            (!d.text.trim() && !d.files.length)
          )
            return
          state.patch({ busy: true, error: '' })
          try {
            const parts = []
            for (const f of d.files) {
              if (!f.local && f.type === 'image' && !f.encoded) {
                try {
                  f.encoded = asResult(
                    await ctx.remote.session.attachment({
                      sessionId: id,
                      attachment: f.ref,
                    }),
                  ).data
                } catch (error) {
                  f.unavailable = true
                  throw error
                }
              }
            }
            if (!state.child)
              await create(id, state.seq, 'edit', (child) => {
                state.child = child
              })
            if (!state.child) throw Error('Branch was not created')
            if (d.text.trim()) parts.push({ type: 'text', text: d.text })
            for (const f of d.files) {
              if (f.encoded) {
                parts.push({
                  type: 'image',
                  mediaType: f.ref.mediaType,
                  data: f.encoded,
                  ...(f.name ? { name: f.name } : {}),
                })
                continue
              }
              if (!f.receipt) {
                if (f.local) {
                  const r = imageTypes.includes(f.local.type)
                    ? await ctx.fileUpload.uploadImage(
                        state.child,
                        f.local,
                        f.local.type,
                        f.name,
                      )
                    : await ctx.fileUpload.upload(state.child, f.local, f.name)
                  f.receipt = asResult(r).receiptId
                } else {
                  try {
                    f.receipt = (
                      await host({
                        op: 'stage',
                        sessionId: id,
                        seq: state.seq,
                        index: f.index,
                        childId: state.child,
                      })
                    ).receiptId
                  } catch (error) {
                    f.unavailable = true
                    throw error
                  }
                }
              }
              parts.push({ type: 'file', receiptId: f.receipt })
            }
            // A lost receipt can be retried against the identical child/request.
            state.requestId ??=
              globalThis.crypto.randomUUID?.() ??
              Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
                b.toString(16).padStart(2, '0'),
              ).join('')
            asResult(
              await ctx.remote.session.prompt({
                sessionId: state.child,
                mode: 'queue',
                requestId: state.requestId,
                content: parts,
                clientTimeZone:
                  Intl.DateTimeFormat().resolvedOptions().timeZone,
              }),
            )
            close(id)
            ctx.uiWorkspace.openSession(state.child)
          } catch (error) {
            state.patch({
              busy: false,
              error: `${t('failed')}: ${error.message}`,
            })
          }
        }
        function Editor({ sessionId: id, matched: s, t }) {
          const d = useSyncExternalStore(s.subscribe, s.read),
            input = useRef(null),
            area = useRef(null)
          useEffect(() => {
            area.current?.focus()
          }, [s])
          const files = (next) => s.patch({ files: next, error: '' })
          return h(
            'section',
            { className: 'pma-editor', 'aria-label': t('editing') },
            h('small', null, t('editing')),
            h('textarea', {
              ref: area,
              value: d.text,
              disabled: d.busy,
              'aria-label': t('edit'),
              onChange: (e) => s.patch({ text: e.target.value }),
              onKeyDown: (e) => {
                if (e.nativeEvent.isComposing || e.keyCode === 229) return
                if (e.key === 'Escape' && !s.value.busy) {
                  e.preventDefault()
                  close(id)
                } else if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  void submit(id, s, t)
                }
              },
            }),
            h(
              'div',
              { className: 'pma-files' },
              ...d.files.map((f, i) =>
                h(
                  'span',
                  { key: f.index ?? i },
                  f.name ?? t(f.type === 'image' ? 'image' : 'unknown'),
                  f.unavailable ? ' · ' + t('missing') : '',
                  ' ',
                  h(
                    'button',
                    {
                      type: 'button',
                      disabled: d.busy,
                      onClick: () => files(d.files.filter((_, n) => n !== i)),
                      'aria-label': `${t('remove')} ${f.name ?? ''}`,
                    },
                    '×',
                  ),
                ),
              ),
            ),
            d.error &&
              h('div', { role: 'alert', className: 'pma-error' }, d.error),
            h(
              'footer',
              null,
              h('input', {
                type: 'file',
                hidden: true,
                multiple: true,
                ref: input,
                onChange: (e) => {
                  files([
                    ...d.files,
                    ...Array.from(e.target.files, (f) => ({
                      type: 'local',
                      name: f.name,
                      local: f,
                    })),
                  ])
                  e.target.value = ''
                },
              }),
              h(
                'button',
                {
                  type: 'button',
                  disabled: d.busy,
                  onClick: () => input.current.click(),
                },
                t('add'),
              ),
              h(
                'button',
                { type: 'button', disabled: d.busy, onClick: () => close(id) },
                t('cancel'),
              ),
              h(
                'button',
                {
                  type: 'button',
                  disabled:
                    d.busy ||
                    d.files.some((f) => f.unavailable) ||
                    (!d.text.trim() && !d.files.length),
                  onClick: () => void submit(id, s, t),
                },
                t(d.busy ? 'busy' : 'send'),
              ),
            ),
          )
        }
        function Row({ sessionId: id, node, useChat, useAccess, t }) {
          const d = node.data,
            last = useChat((s) => d.user && latestUser(s) === d.seq),
            allowed = useAccess('session/fork'),
            prompt = useAccess('session/prompt')
          const [busy, setBusy] = useState(false),
            [error, setError] = useState('')
          if (!allowed) return null
          async function click(op) {
            if (active.has(id) || drafts.get(id)?.value.busy) return
            setError('')
            if (op === 'edit') {
              begin(id, d)
              return
            }
            active.add(id)
            setBusy(true)
            try {
              const child = await create(id, d.seq, op)
              ctx.uiWorkspace.openSession(child)
            } catch (e) {
              setError(e.message)
            } finally {
              active.delete(id)
              setBusy(false)
            }
          }
          const btn = (op) =>
            h(
              'button',
              {
                key: op,
                type: 'button',
                disabled: busy,
                'aria-label': t(op),
                title: t(op === 'delete' ? 'hint' : op),
                onClick: () => void click(op),
              },
              h(
                'svg',
                {
                  width: 16,
                  height: 16,
                  viewBox: '0 0 16 16',
                  fill: 'none',
                  stroke: 'currentColor',
                  strokeWidth: 1.3,
                  strokeLinecap: 'round',
                  strokeLinejoin: 'round',
                  'aria-hidden': true,
                },
                h('path', { d: icons[op] }),
              ),
            )
          return h(
            'div',
            { className: 'pma-row', 'data-user': d.user },
            busy && h('small', { role: 'status' }, t('busy')),
            error &&
              h('span', { role: 'alert', className: 'pma-error' }, error),
            ...(d.user
              ? [
                  ...(prompt ? [btn('edit')] : []),
                  ...(last ? [btn('delete')] : []),
                ]
              : [btn('branch')]),
          )
        }
        ctx.slots.inject('conversation.chat.node', () =>
          ctx.slots.register(
            { name: 'conversation.chat.node', key: kind, locale: kind },
            Row,
          ),
        )
      },
    }
  },
})
