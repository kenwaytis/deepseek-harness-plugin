window.__ModuleLoader__.load({
  id: '@paidax/dsh-source-control',
  factory(require) {
    const {
      createElement: h,
      useEffect,
      useState,
      useRef,
      useMemo,
    } = require('react')
    const id = '@paidax/dsh-source-control',
      ns = 'paidax-source-control',
      slot = 'sidebar.right.pane.tab'
    const labels = {
      zh: [
        '源代码管理',
        '审查文件差异、暂存并提交',
        '存储库',
        '刷新',
        '未设置上游',
        '更改',
        '已暂存',
        '工作树干净',
        '提交消息',
        '提交',
        '确认暂存全部并提交',
        '取消',
        '暂存',
        '取消暂存',
        '提交图',
        '加载更多',
        '返回',
        '上一个文件',
        '下一个文件',
        '没有可显示的文本差异',
        '差异过大，仅显示末尾',
        '正在加载…',
        '尚无提交',
        '工作树状态已改变，请刷新后重试。',
        '有操作正在进行，请稍后重试。',
        '将暂存并提交的文件数：',
        '重试',
        '正在执行 Git 操作…',
        '不在 Git 工作树中',
        '提交成功',
        '差异行数过多，已限制预览',
        '暂存所有更改',
        '取消暂存所有更改',
        '请先逐个处理冲突文件',
      ],
      en: [
        'Source control',
        'Review, stage and commit file changes',
        'Repository',
        'Refresh',
        'No upstream',
        'Changes',
        'Staged',
        'Working tree clean',
        'Commit message',
        'Commit',
        'Stage all and commit',
        'Cancel',
        'Stage',
        'Unstage',
        'Commit graph',
        'Load more',
        'Back',
        'Previous file',
        'Next file',
        'No text diff available',
        'Large diff: showing the end only',
        'Loading…',
        'No commits yet',
        'Changes have moved. Refresh and try again.',
        'Another operation is running. Try again shortly.',
        'Files to stage and commit:',
        'Retry',
        'Running Git…',
        'Not a Git worktree',
        'Committed',
        'Line limit reached; preview shortened',
        'Stage all changes',
        'Unstage all changes',
        'Resolve conflicted files individually first',
      ],
      ja: [
        'ソース管理',
        'ファイルの差分を確認し、ステージしてコミット',
        'リポジトリ',
        '更新',
        '上流未設定',
        '変更',
        'ステージ済み',
        '変更はありません',
        'コミットメッセージ',
        'コミット',
        'すべてステージしてコミット',
        'キャンセル',
        'ステージ',
        'ステージ解除',
        'コミットグラフ',
        'さらに表示',
        '戻る',
        '前のファイル',
        '次のファイル',
        '表示できるテキスト差分はありません',
        '大きな差分のため末尾のみ表示',
        '読み込み中…',
        'コミットはありません',
        '変更されています。更新して再試行してください。',
        '別の操作が進行中です。',
        'ステージしてコミットするファイル数：',
        '再試行',
        'Git を実行中…',
        'Git 作業ツリーではありません',
        'コミットしました',
        '行数が多いため一部のみ表示',
        'すべての変更をステージ',
        'すべての変更をステージ解除',
        '先に競合ファイルを個別に解決してください',
      ],
    }
    const keys =
      'title guide repo refresh upstream changes staged clean message commit confirm cancel stage unstage graph more back prev next emptyDiff truncated loading noHistory changed busy count retry running noRepo success lineCap stageAll unstageAll conflicts'.split(
        ' ',
      )
    const words = Object.fromEntries(
      Object.entries(labels).map(([lang, row]) => [
        lang,
        Object.fromEntries(keys.map((k, i) => [k, row[i]])),
      ]),
    )
    const css = `.psc{height:100%;min-height:0;display:flex;flex-direction:column;overflow:hidden;color:var(--dsw-alias-label-primary);line-height:1.45;font-family:inherit;font-size:13px}.psc *{box-sizing:border-box}.psc button,.psc textarea{font:inherit;color:inherit}.psc button{border:0;background:transparent;border-radius:4px;cursor:pointer;text-align:start}.psc button:where(:not(.primary)):enabled:hover{background:var(--dsw-alias-bg-layer-2)}.psc .primary:enabled:hover{outline:1px solid var(--dsw-alias-label-secondary);outline-offset:1px}.psc button:disabled{opacity:.45;cursor:default}.psc .bar,.psc .file,.psc .hist{display:flex;align-items:center;min-width:0;gap:5px}.psc .bar{padding:4px 8px;min-height:28px;border-bottom:1px solid var(--dsw-alias-border-l1)}.psc .bar b{flex:1}.psc .meta,.psc small{color:var(--dsw-alias-label-secondary)}.psc .clip{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}.psc .repo{padding:5px 10px;display:flex;align-items:center;gap:8px;background:var(--dsw-alias-bg-layer-2)}.psc .compose{padding:8px}.psc textarea{resize:vertical;width:100%;min-height:36px;max-height:140px;padding:6px;border:1px solid var(--dsw-alias-border-l1);border-radius:5px;background:var(--dsw-alias-bg-layer-2)}.psc .primary{width:100%;padding:4px 8px;text-align:center;background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-base);font-weight:600}.psc .files{overflow:auto;flex:1;min-height:38px;padding:0 5px}.psc .file{height:25px}.psc .group-head{display:flex;align-items:center;gap:4px;min-height:25px}.psc .group-toggle{flex:1;min-width:0}.psc .group-action{width:24px;height:24px;padding:0;text-align:center;font-size:16px}.psc .group-count{min-width:20px;padding:0 5px;border-radius:10px;text-align:center;font-size:11px;font-variant-numeric:tabular-nums;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l1)}.psc .openfile{flex:1;min-width:0;display:flex;align-items:baseline;gap:6px;padding:2px 4px}.psc .openfile small{flex:1}.psc .code{font:600 11px monospace;color:var(--dsw-alias-label-secondary)}.psc .code[data-code=A],.psc .code[data-code='?'],.psc .add{color:var(--dsw-alias-state-success-primary)}.psc .del,.psc .err{color:var(--dsw-alias-state-error-primary)}.psc .msg{padding:6px 9px;overflow-wrap:anywhere}.psc .err{max-height:100px;overflow:auto}.psc .graphs{height:34%;min-height:48px;overflow:auto;padding:2px 6px}.psc .hist{height:22px;gap:4px}.psc .hist svg{flex:none;color:var(--dsw-alias-label-secondary)}.psc .ref{max-width:40%;background:var(--dsw-alias-bg-layer-2);border-radius:8px;padding:0 5px;font-size:11px}.psc .diff{flex:1;min-height:0;overflow:auto;white-space:pre;font:12px/1.55 monospace;padding:8px;margin:0;tab-size:4}.psc .diff span{display:block}.psc progress{width:100%;height:3px}.psc [hidden]{display:none!important}.psc .list{display:flex;flex:1;min-height:0;flex-direction:column}`
    async function api(sessionId, action, params = {}, signal) {
      const res = await fetch('/api/paidax-source-control', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sessionId, action, ...params }),
        signal,
      })
      const out = await res.json()
      if (!res.ok) throw Error(out.error || `HTTP ${res.status}`)
      return out
    }
    function errorText(e, t) {
      return e.message === 'STATUS_CHANGED'
        ? t('changed')
        : e.message === 'BUSY'
          ? t('busy')
          : /not a git repository|must be run in a work tree/i.test(e.message)
            ? t('noRepo')
            : e.message
    }
    function btn(text, label, onClick, disabled = false, extra = {}) {
      return h(
        'button',
        {
          type: 'button',
          title: label,
          'aria-label': label,
          onClick,
          disabled,
          ...extra,
        },
        text,
      )
    }
    function GuideIcon() {
      return h(
        'svg',
        {
          width: 24,
          height: 24,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          'aria-hidden': true,
        },
        h('path', { d: 'M7 6v12m0-5c6 0 10-1 10-6' }),
        ...[
          [7, 4],
          [7, 20],
          [17, 5],
        ].map(([cx, cy]) => h('circle', { key: cy, cx, cy, r: 2 })),
      )
    }
    // Carry pending parents across page boundaries. Merges fan out and shared parents converge.
    function drawGraph(rows) {
      let lanes = []
      return rows.map((row) => {
        let at = lanes.indexOf(row.hash)
        if (at < 0) {
          at = lanes.length
          lanes.push(row.hash)
        }
        const before = lanes,
          after = before.slice()
        after.splice(at, 1, ...row.parents.filter((p) => !before.includes(p)))
        const x = (i) => 5 + i * 9,
          lines = []
        before.forEach((hash, i) => {
          if (i !== at) lines.push(`M${x(i)} 0L${x(after.indexOf(hash))} 22`)
        })
        lines.push(`M${x(at)} 0v11`)
        row.parents.forEach((p) =>
          lines.push(`M${x(at)} 11L${x(after.indexOf(p))} 22`),
        )
        lanes = after
        return h(
          'div',
          {
            className: 'hist',
            key: row.hash,
            title: [row.hash, row.subject, row.refs].filter(Boolean).join('\n'),
          },
          h(
            'svg',
            {
              width: Math.min(
                72,
                9 * Math.max(before.length, after.length) + 2,
              ),
              height: 22,
              'aria-hidden': true,
            },
            h('path', {
              d: lines.join(' '),
              stroke: 'currentColor',
              fill: 'none',
            }),
            h('circle', { cx: x(at), cy: 11, r: 3, fill: 'currentColor' }),
          ),
          h('span', { className: 'clip' }, row.subject || row.hash.slice(0, 9)),
          row.refs && h('span', { className: 'ref clip' }, row.refs),
        )
      })
    }
    function Graph({ sessionId, t }) {
      const [page, setPage] = useState(0),
        [rows, setRows] = useState([]),
        [more, setMore] = useState(false),
        [pending, setPending] = useState(true),
        [error, setError] = useState(''),
        [retry, setRetry] = useState(0)
      useEffect(() => {
        const ac = new AbortController()
        setPending(true)
        setError('')
        api(sessionId, 'history', { offset: page }, ac.signal)
          .then((out) => {
            if (!ac.signal.aborted) {
              setRows((prev) => (page ? [...prev, ...out.rows] : out.rows))
              setMore(out.more)
            }
          })
          .catch((e) => {
            if (!ac.signal.aborted) setError(errorText(e, t))
          })
          .finally(() => {
            if (!ac.signal.aborted) setPending(false)
          })
        return () => ac.abort()
      }, [sessionId, page, retry])
      const content = useMemo(() => drawGraph(rows), [rows])
      return h(
        'div',
        { className: 'graphs' },
        content,
        pending
          ? h('progress', { 'aria-label': t('loading') })
          : error
            ? h(
                'div',
                { className: 'msg err' },
                error,
                ' ',
                btn(t('retry'), t('retry'), () => setRetry((v) => v + 1)),
              )
            : more
              ? btn(t('more'), t('more'), () => {
                  setPending(true)
                  setPage(rows.length)
                })
              : !rows.length && h('small', null, t('noHistory')),
      )
    }
    function Files({ s, group, t, open, write, locked }) {
      const [limit, setLimit] = useState(120),
        [expanded, setExpanded] = useState(true),
        rows = s[group],
        staged = group === 'staged'
      if (!rows.length) return null
      const action = staged ? 'unstageAll' : 'stageAll'
      const conflicted = !staged && rows.some((row) => row.code === 'U')
      return h(
        'section',
        null,
        h('div', { className: 'group-head' },
          btn(`${expanded ? '▾' : '▸'} ${t(group)}`, `${t(group)} · ${rows.length}`,
            () => setExpanded(!expanded), false,
            { className: 'group-toggle', 'aria-expanded': expanded }),
          btn(staged ? '−' : '+', t(action), () => write(action), locked || conflicted,
            { className: 'group-action', title: conflicted ? t('conflicts') : t(action) }),
          h('span', { className: 'group-count' }, rows.length),
        ),
        expanded &&
          rows.slice(0, limit).map(({ path, code }) => {
            const i = path.lastIndexOf('/')
            return h(
              'div',
              { key: path, className: 'file' },
              btn(
                [
                  h(
                    'span',
                    { key: 'f', className: 'clip' },
                    path.slice(i + 1) || path,
                  ),
                  h(
                    'small',
                    { key: 'd', className: 'clip' },
                    path.slice(0, i < 0 ? 0 : i),
                  ),
                ],
                path,
                () => open({ path, group }),
                false,
                { className: 'openfile' },
              ),
              h('span', { className: 'code', 'data-code': code }, code),
              btn(
                staged ? '−' : '+',
                t(staged ? 'unstage' : 'stage') + ' · ' + path,
                () => write(staged ? 'unstage' : 'stage', path),
                locked,
              ),
            )
          }),
        expanded &&
          rows.length > limit &&
          btn(t('more'), t('more'), () => setLimit((n) => n + 120)),
      )
    }
    function Patch({ sessionId, s, sel, refresh, t }) {
      const [out, setOut] = useState(null),
        [err, setErr] = useState('')
      useEffect(() => {
        const ac = new AbortController()
        setOut(null)
        setErr('')
        api(sessionId, 'diff', { ...sel, token: s.token }, ac.signal)
          .then((v) => {
            if (!ac.signal.aborted) setOut(v)
          })
          .catch((e) => {
            if (!ac.signal.aborted) setErr(errorText(e, t))
          })
        return () => ac.abort()
      }, [sessionId, s.token, sel.group, sel.path, refresh])
      if (err) return h('div', { className: 'msg err', role: 'alert' }, err)
      if (!out) return h('progress', { 'aria-label': t('loading') })
      const lines = out.text.split('\n', 2001)
      return h(
        'pre',
        { className: 'diff' },
        lines.length > 2000 && h('small', null, t('lineCap'), '\n'),
        out.truncated && h('small', null, t('truncated'), '\n'),
        out.text
          ? lines
              .slice(0, 2000)
              .map((line, i) =>
                h(
                  'span',
                  {
                    key: i,
                    className: line.startsWith('+')
                      ? 'add'
                      : line.startsWith('-')
                        ? 'del'
                        : '',
                  },
                  line || ' ',
                ),
              )
          : t('emptyDiff'),
      )
    }
    function Panel({ sessionId, visible, t }) {
      const [s, setStatus] = useState(null),
        [err, setErr] = useState(''),
        [writeErr, setWriteErr] = useState(''),
        [success, setSuccess] = useState(false),
        [busy, setBusy] = useState(false),
        lock = useRef(false)
      const [message, setMessage] = useState(''),
        [confirm, setConfirm] = useState(null),
        [sel, open] = useState(null),
        [graph, setGraph] = useState(true),
        [refresh, reload] = useState(0),
        [doc, setDoc] = useState(!document.hidden)
      const active = visible && doc
      useEffect(() => {
        const f = () => setDoc(!document.hidden)
        document.addEventListener('visibilitychange', f)
        return () => document.removeEventListener('visibilitychange', f)
      }, [])
      useEffect(() => {
        if (!active || busy) return
        const ac = new AbortController()
        let timer,
          pending = false
        const load = async () => {
          if (pending || ac.signal.aborted) return
          pending = true
          clearTimeout(timer)
          try {
            const v = await api(sessionId, 'status', {}, ac.signal)
            if (!ac.signal.aborted) {
              setErr('')
              setStatus((old) => (old?.token === v.token ? old : v))
            }
          } catch (e) {
            if (!ac.signal.aborted) {
              setErr(errorText(e, t))
              setStatus(null)
            }
          } finally {
            pending = false
            if (!ac.signal.aborted) timer = setTimeout(load, 6000)
          }
        }
        void load()
        window.addEventListener('focus', load)
        return () => {
          ac.abort()
          clearTimeout(timer)
          window.removeEventListener('focus', load)
        }
      }, [sessionId, active, busy, refresh])
      const selected =
        s && sel && s[sel.group].some((r) => r.path === sel.path) ? sel : null
      async function write(action, path) {
        if (lock.current || !s) return
        lock.current = true
        setBusy(true)
        setWriteErr('')
        setSuccess(false)
        setConfirm(null)
        try {
          await api(sessionId, action, { path, token: s.token, message })
          if (action.startsWith('commit')) {
            setMessage('')
            setSuccess(true)
          }
          if (selected && path === selected.path) open(null)
        } catch (e) {
          setWriteErr(errorText(e, t))
        } finally {
          lock.current = false
          setBusy(false)
          reload((n) => n + 1)
        }
      }
      const canCommit =
        !busy &&
        message.trim() &&
        s &&
        (s.staged.length || s.changes.length) &&
        !s.changes.some((x) => x.code === 'U')
      const commit = () => {
        if (canCommit) {
          if (s.staged.length) void write('commit')
          else setConfirm(s.token)
        }
      }
      const bar = (...nodes) => h('div', { className: 'bar' }, ...nodes),
        again = () => {
          setWriteErr('')
          reload((n) => n + 1)
        }
      const seq = selected ? s[selected.group] : [],
        i = seq.findIndex((r) => r.path === selected?.path),
        step = (d) => open({ ...selected, path: seq[i + d].path })
      return h(
        'section',
        { className: 'psc', 'aria-label': t('title') },
        h('style', null, css),
        bar(h('b', null, t('repo')), btn('↻', t('refresh'), again, busy)),
        s &&
          h(
            'div',
            {
              className: 'repo',
              title: [s.repo, s.branch, s.upstream].filter(Boolean).join(' · '),
            },
            h('b', { className: 'clip' }, s.repo),
            h('span', { className: 'clip' }, '⑂ ', s.branch),
            h(
              'small',
              { className: 'clip' },
              s.upstream ? `↓${s.behind} ↑${s.ahead}` : t('upstream'),
            ),
          ),
        success &&
          !err &&
          !writeErr &&
          h('small', { className: 'msg', role: 'status' }, t('success')),
        (err || writeErr) &&
          h('div', { className: 'msg err', role: 'alert' }, err || writeErr),
        busy && h('progress', { 'aria-label': t('running') }),
        !s && !err && h('progress', { 'aria-label': t('loading') }),
        s &&
          h(
            'div',
            { className: 'list', hidden: !!selected },
            h(
              'div',
              { className: 'compose' },
              h('textarea', {
                rows: 2,
                value: message,
                disabled: busy,
                'aria-label': t('message'),
                placeholder: t('message'),
                onChange: (e) => {
                  setMessage(e.target.value)
                  setSuccess(false)
                },
                onKeyDown: (e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault()
                    commit()
                  }
                },
              }),
              btn('✓ ' + t('commit'), t('commit'), commit, !canCommit, {
                className: 'primary',
              }),
              confirm === s.token &&
                h(
                  'div',
                  { className: 'msg', role: 'group' },
                  t('count') + s.changes.length,
                  btn(t('cancel'), t('cancel'), () => setConfirm(null)),
                  btn(
                    t('confirm'),
                    t('confirm'),
                    () => write('commitAll'),
                    !canCommit,
                  ),
                ),
            ),
            h(
              'div',
              { className: 'files' },
              !s.changes.length &&
                !s.staged.length &&
                h('div', { className: 'msg meta' }, t('clean')),
              ...['staged', 'changes'].map((group) =>
                h(Files, {
                  key: group,
                  s,
                  group,
                  t,
                  open,
                  write,
                  locked: busy,
                }),
              ),
            ),
            bar(
              btn(
                (graph ? '▾ ' : '▸ ') + t('graph'),
                t('graph'),
                () => setGraph(!graph),
                false,
                { 'aria-expanded': graph },
              ),
            ),
            graph &&
              active &&
              !selected &&
              h(Graph, { key: s.head + ':' + refresh, sessionId, t }),
          ),
        selected &&
          bar(
            btn('←', t('back'), () => open(null)),
            h('b', { className: 'clip', title: selected.path }, selected.path),
            btn('‹', t('prev'), () => step(-1), i === 0),
            btn('›', t('next'), () => step(1), i === seq.length - 1),
            btn(
              t(selected.group === 'staged' ? 'unstage' : 'stage'),
              t(selected.group === 'staged' ? 'unstage' : 'stage'),
              () =>
                write(
                  selected.group === 'staged' ? 'unstage' : 'stage',
                  selected.path,
                ),
              busy,
            ),
          ),
        selected &&
          active &&
          h(Patch, {
            key: selected.group + ':' + selected.path,
            sessionId,
            s,
            sel: selected,
            refresh,
            t,
          }),
      )
    }
    function Body({ sessionId, useSessions, useTabInfo, t }) {
      const { tab } = useTabInfo(),
        cwd = useSessions(
          (s) =>
            s.projectionsBySession[sessionId]?.values?.workingDirectory ??
            s.byId[sessionId]?.projectionValues?.workingDirectory ??
            s.byId[sessionId]?.cwd,
        )
      return h(Panel, {
        key: sessionId + ':' + cwd,
        sessionId,
        visible: tab.visible,
        t,
      })
    }
    return {
      inject: ['slots', 'sidebarRightTabs', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(ns, words))
        const t = ctx.locale.bind(ns)
        ctx.effect(() =>
          ctx.sidebarRightTabs.register({
            id,
            kind: ns,
            keepMounted: true,
            title: () => t('title'),
            guide: [
              {
                id: ns,
                order: 15,
                title: () => t('title'),
                description: () => t('guide'),
                icon: GuideIcon,
              },
            ],
          }),
        )
        ctx.effect(() =>
          ctx.slots.inject(slot, () =>
            ctx.slots.register({ name: slot, key: id, locale: ns }, Body),
          ),
        )
      },
    }
  },
})
