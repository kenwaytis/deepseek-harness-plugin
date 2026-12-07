window.__ModuleLoader__.load({
  id: '@paidax/dsh-discover-batch-update',
  factory(require) {
    const { createElement: h, Fragment, useSyncExternalStore, useState, version: reactVersion } = require('react')
    const slot = 'plugins.tab', ns = 'paidax-discover-batch-update', packageName = '@paidax/dsh-discover-batch-update'
    const inert = Number.parseInt(reactVersion, 10) >= 19 ? true : ''
    const marketModule = '@deepseek-ai/dsh-client-ui-plugin-market'
    const words = {
      zh: {
        updateAll: '一键更新所有插件', checking: '正在检查全部索引和已安装的 npm 插件…',
        ready: '找到 {count} 个可更新的插件', scope: '仅更新下列已安装插件，不安装新插件。请确认信任列出的来源。',
        empty: '没有可批量更新的插件。', incomplete: '有 {count} 个来源或插件检查失败，结果可能不完整。',
        details: '详情', confirm: '更新 {count} 个插件', cancel: '取消', close: '关闭结果',
        running: '正在更新 {current}/{total}：{name}', done: '已更新 {updated} 个（{restart} 个需重启），失败 {failed} 个，结果未知 {unknown} 个，未执行 {remaining} 个。',
        reviewAgain: '请检查已安装列表，再重新检查更新。', paused: '未能确认当前更新的结果，已停止后续更新。',
        applied: '已更新', restart: '已安装，重启后生效', overridden: '已安装，但插件启用状态被覆盖',
        failed: '更新失败', restored: '更新失败，已恢复旧版', restoreFailed: '升级和恢复旧版均失败，请检查已安装列表',
        build: '需要批准构建脚本，请到插件的单项更新界面处理', unknown: '结果未知', remaining: '未执行',
        scanFailed: '无法检查插件更新', stale: '已安装的版本或来源已变化，请重新检查。', registry: 'npm 注册表', self: '此增强插件会最后更新；更新它时此面板可能重新加载。',
      },
      en: {
        updateAll: 'Update all plugins', checking: 'Checking all indexes and installed npm plugins…',
        ready: '{count} plugin updates found', scope: 'Only the installed plugins below will be updated. Continue only if you trust the listed sources.',
        empty: 'No plugins are eligible for batch updates.', incomplete: '{count} sources or plugins could not be checked. Results may be incomplete.',
        details: 'Details', confirm: 'Update {count} plugins', cancel: 'Cancel', close: 'Close results',
        running: 'Updating {current}/{total}: {name}', done: '{updated} updated ({restart} require a restart), {failed} failed, {unknown} unconfirmed, {remaining} not attempted.',
        reviewAgain: 'Check the Installed list before checking for updates again.', paused: 'The current update could not be confirmed. The rest of the batch was stopped.',
        applied: 'Updated', restart: 'Installed; a restart is required', overridden: 'Installed, but plugin activation was overridden',
        failed: 'Update failed', restored: 'Update failed; previous version restored', restoreFailed: 'Update and rollback both failed; check the Installed list',
        build: 'Build scripts need approval. Use the individual update dialog.', unknown: 'Result unknown', remaining: 'Not attempted',
        scanFailed: 'Could not check for plugin updates', stale: 'The installed version or source changed. Check for updates again.', registry: 'npm registry', self: 'This add-on updates last; this panel may reload when that happens.',
      },
      ja: {
        updateAll: 'すべてのプラグインを更新', checking: 'すべてのインデックスとインストール済みの npm プラグインを確認中…',
        ready: '{count} 件のプラグイン更新が見つかりました', scope: '以下のインストール済みプラグインのみ更新します。続行する前に配布元を確認してください。',
        empty: '一括更新できるプラグインはありません。', incomplete: '{count} 件の配布元またはプラグインを確認できませんでした。結果が不完全な可能性があります。',
        details: '詳細', confirm: '{count} 件のプラグインを更新', cancel: 'キャンセル', close: '結果を閉じる',
        running: '更新中 {current}/{total}：{name}', done: '{updated} 件を更新（{restart} 件は再起動が必要）、{failed} 件が失敗、{unknown} 件が結果不明、{remaining} 件が未実行。',
        reviewAgain: 'インストール済み一覧を確認してから、更新を再検索してください。', paused: '現在の更新結果を確認できなかったため、残りの更新を停止しました。',
        applied: '更新済み', restart: 'インストール済み（再起動が必要）', overridden: 'インストール済み（有効化の設定が上書きされました）',
        failed: '更新に失敗しました', restored: '更新に失敗し、旧バージョンを復元しました', restoreFailed: '更新と復元に失敗しました。インストール済み一覧を確認してください。',
        build: 'ビルドスクリプトの承認が必要です。個別の更新画面を使用してください。', unknown: '結果不明', remaining: '未実行',
        scanFailed: '更新を確認できませんでした', stale: 'インストール済みのバージョンまたは配布元が変わりました。再確認してください。', registry: 'npm レジストリ', self: 'この拡張は最後に更新されます。その際、このパネルが再読み込みされることがあります。',
      },
    }

    function unwrap(answer) {
      if (answer.ok) return answer.value
      throw answer.error
    }
    const diagnostic = error => String(error?.message ?? error ?? '').slice(0, 600)
    const prerelease = version => version.split('+')[0].split('-').slice(1).join('-')
    const numeric = (a, b) => a.length - b.length || (a > b ? 1 : a < b ? -1 : 0)
    // Compare only validated SemVers returned by DSH. Ignore build metadata.
    function compare(a, b) {
      const core = v => v.split(/[+-]/, 1)[0].split('.')
      const aa = core(a), bb = core(b)
      for (let i = 0; i < 3; i++) {
        const c = numeric(aa[i], bb[i]); if (c) return c
      }
      const pa = prerelease(a), pb = prerelease(b)
      if (!pa || !pb) return Number(!pa) - Number(!pb)
      const xa = pa.split('.'), xb = pb.split('.')
      for (let i = 0; i < Math.min(xa.length, xb.length); i++) {
        if (xa[i] === xb[i]) continue
        const na = /^\d+$/.test(xa[i]), nb = /^\d+$/.test(xb[i])
        return na && nb ? numeric(xa[i], xb[i]) : na !== nb ? (na ? -1 : 1) : xa[i] > xb[i] ? 1 : -1
      }
      return xa.length - xb.length
    }

    function gitCandidate(entry, bundles, url) {
      const bundle = bundles.get(entry.name)
      if (bundle?.update !== 'git' || entry.installation.installedVersion !== bundle.version) return
      const works = row => row?.update && row.install?.spec && (row.compatibility.compatible || row.compatibility.exempted)
      const presented = entry.versions.find(row => row.version === entry.defaultVersion) ?? entry.versions[0]
      const choice = works(presented) ? presented : entry.versions.find(row => works(row) && !prerelease(row.version))
      if (choice) return { name: entry.name, from: bundle.version, to: choice.version, kind: 'git', origin: bundle.source,
        source: choice.source?.url ? `${choice.source.url}${choice.source.path ? ` · ${choice.source.path}` : ''}` : url,
        options: { spec: choice.install.spec } }
    }

    async function scanIndex(market, url, bundles, signal) {
      // A simultaneous Discover refresh can replace the pinned document. Retry once
      // without publishing a partial list from either document.
      for (let attempt = 0; attempt < 2; attempt++) {
        let offset = 0, fetchedAt
        const candidates = []
        do {
          signal.throwIfAborted()
          const page = unwrap(await market.search(url, { sort: { kind: 'index' }, limit: 100, offset,
            ...(offset === 0 ? { refresh: attempt === 0 } : { fetchedAt }) }))
          if (offset !== 0 && page.fetchedAt !== fetchedAt) break
          fetchedAt = page.fetchedAt
          for (const entry of page.entries) {
            const candidate = gitCandidate(entry, bundles, url)
            if (candidate) candidates.push(candidate)
          }
          if (page.nextOffset !== null && (!Number.isSafeInteger(page.nextOffset) || page.nextOffset <= offset)) throw Error('Invalid index pagination')
          offset = page.nextOffset
        } while (offset !== null)
        if (offset === null) return candidates
      }
      throw Error('Index changed during the scan')
    }

    async function scan(market, manager, signal) {
      const [rows, indexes] = await Promise.all([
        manager.listBundles().then(unwrap),
        Promise.resolve().then(() => market.listIndexes()).then(unwrap).then(value => ({ value }), error => ({ error })),
      ])
      signal.throwIfAborted()
      const bundles = new Map(rows.filter(row => row.installed && row.version && ['git', 'registry'].includes(row.update)).map(row => [row.name, row]))
      const jobs = []
      const issues = []
      if ([...bundles.values()].some(bundle => bundle.update === 'git')) {
        if (indexes.error) issues.push({ name: '', reason: diagnostic(indexes.error) })
        for (const { url } of indexes.value ?? []) jobs.push({ name: url, read: () => scanIndex(market, url, bundles, signal) })
      }
      for (const row of bundles.values()) {
        if (row.update !== 'registry') continue
        jobs.push({ name: row.name, async read() {
          const list = unwrap(await manager.listVersions(row.name, {}))
          if (list.status !== 'listed') throw Error(list.reason)
          if (list.installed !== row.version) throw Error('Installed version changed during the scan')
          const choice = list.versions.find(version => version.bundle && !version.incompatible && !version.prerelease && version.deprecated === undefined)
          return choice ? [{ name: row.name, from: row.version, to: choice.version, kind: 'registry', origin: row.source,
            source: list.registry, options: { registry: list.registry } }] : []
        } })
      }
      let cursor = 0
      const reads = new Array(jobs.length)
      await Promise.all(Array.from({ length: Math.min(jobs.length, 3) }, async () => {
        while (cursor < jobs.length && !signal.aborted) {
          const i = cursor++, job = jobs[i]
          try { reads[i] = { candidates: await job.read() } }
          catch (error) { reads[i] = { issue: { name: job.name, reason: diagnostic(error) } } }
        }
      }))
      signal.throwIfAborted()
      const selected = new Map()
      // In ties, keep the earlier configured index. Prefer stable across sources.
      for (const read of reads) {
        if (read.issue) { issues.push(read.issue); continue }
        for (const target of read.candidates) {
          const current = selected.get(target.name)
          if (!current || (!prerelease(target.to) && prerelease(current.to)) ||
            (Boolean(prerelease(target.to)) === Boolean(prerelease(current.to)) && compare(target.to, current.to) > 0)) selected.set(target.name, target)
        }
      }
      const targets = [...selected.values()].sort((a, b) => (a.name === packageName) - (b.name === packageName))
      return { targets, issues }
    }

    function updateOutcome(answer) {
      const { step, result, restore } = answer
      if (step === 'install') {
        if (result.application === 'restart-required') return { status: 'restart' }
        if (result.application === 'applied') return { status: 'applied' }
        if (result.application === 'overridden') return { status: 'overridden' }
      }
      const reason = diagnostic(result.error?.diagnostic || result.packageResult?.kind || result.error?.code)
      const status = restore ? ['failed', 'cancelled'].includes(restore.application) ? 'restoreFailed' : 'restored' : 'failed'
      return { status, reason, build: Boolean(result.pendingBuilds?.length) }
    }

    function controller(market, manager, signal) {
      const idle = { phase: 'idle' }, listeners = new Set()
      let state = idle
      function set(next) {
        if (signal.aborted) return
        state = next
        for (const fn of listeners) fn()
      }
      return {
        read: () => state,
        subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
        close() { if (!['checking', 'running'].includes(state.phase)) set(idle) },
        async check() {
          if (signal.aborted || ['checking', 'running'].includes(state.phase)) return
          set({ phase: 'checking' })
          try { set({ phase: 'ready', ...await scan(market, manager, signal) }) }
          catch (error) { set({ phase: 'error', reason: diagnostic(error) }) }
        },
        async run() {
          if (signal.aborted || state.phase !== 'ready' || !state.targets.length) return
          const { targets, issues } = state
          const results = []
          set({ phase: 'running', targets, issues, results: [], index: 0 })
          let current
          try { current = new Map(unwrap(await manager.listBundles()).map(bundle => [bundle.name, bundle])) }
          catch (error) { set({ phase: 'error', reason: diagnostic(error) }); return }
          for (const [index, target] of targets.entries()) {
            if (signal.aborted) return
            set({ phase: 'running', targets, issues, results: [...results], index })
            const installed = current.get(target.name)
            if (!installed?.installed || installed.version !== target.from || installed.update !== target.kind || installed.source !== target.origin) {
              results.push({ status: 'stale' })
              continue
            }
            try { results.push(updateOutcome(unwrap(await manager.updateBundle(target.name, target.to, target.options)))) }
            catch (error) {
              // The Host may still be updating. Do not submit another mutation after an uncertain answer.
              results.push({ status: 'unknown', reason: diagnostic(error) })
              break
            }
          }
          set({ phase: 'done', targets, issues, results })
        },
      }
    }

    const button = { type: 'button', className: 'paidax-batch-button' }
    const css = `
.paidax-batch{display:grid;gap:8px;margin:0 0 16px;color:var(--dsw-alias-label-primary);font-size:13px;line-height:20px}
.paidax-batch-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between}
.paidax-batch-actions>.paidax-batch-button:last-child{margin-inline-start:auto}
.paidax-batch p{margin:0;overflow-wrap:anywhere}
.paidax-batch-muted{color:var(--dsw-alias-label-secondary)}
.paidax-batch-button{min-height:28px;padding:0 10px;font:inherit;font-size:12px;border:1px solid var(--dsw-alias-border-l3);border-radius:6px;background:transparent;color:inherit;cursor:pointer}
.paidax-batch-button:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}
.paidax-batch-button:focus-visible,.paidax-batch summary:focus-visible{outline:2px solid var(--dsw-alias-label-primary);outline-offset:2px}
.paidax-batch-button:disabled{cursor:wait;opacity:.55}
.paidax-batch-button.paidax-batch-primary{background:var(--dsw-alias-button-primary-fill);color:var(--dsw-alias-label-primary-foreground)}
.paidax-batch-button.paidax-batch-primary:hover{background:var(--dsw-alias-button-primary-hover)}
.paidax-batch summary{cursor:pointer}
.paidax-batch-list{max-height:12em;overflow:auto;padding-inline-start:1.5em;margin:4px 0;overflow-wrap:anywhere}
.paidax-batch-list li+li{margin-top:4px}`

    function BatchBar({ batch, t }) {
      const state = useSyncExternalStore(batch.subscribe, batch.read)
      const { phase, targets, results, issues } = state
      const busy = phase === 'checking' || phase === 'running'
      const confirmed = phase === 'ready' && targets.length > 0
      const finished = phase === 'done'
      const count = status => results.filter(row => row.status === status).length
      const unknown = finished ? count('unknown') : 0
      const restart = finished ? count('restart') : 0
      const updated = finished ? count('applied') + count('overridden') + restart : 0
      const remaining = finished ? targets.length - results.length + count('stale') : 0
      const status = phase === 'checking' ? t('checking') : phase === 'error' ? t('scanFailed') :
        phase === 'ready' ? (confirmed ? t('ready', { count: String(targets.length) }) : t('empty')) :
        phase === 'running' ? t('running', { current: String(state.index + 1), total: String(targets.length), name: targets[state.index].name }) :
        finished ? t('done', { updated: String(updated), restart: String(restart), failed: String(targets.length - updated - remaining - unknown), unknown: String(unknown), remaining: String(remaining) }) : null
      function ResultDetails({ defaultsOpen }) {
        const [open, setOpen] = useState(defaultsOpen)
        return h('details', { open, onToggle: event => setOpen(event.currentTarget.open) },
          h('summary', null, t('details')), targetList(true))
      }
      function targetList(withResults) {
        return h('ul', { className: 'paidax-batch-list' }, targets.map((target, i) => {
          const result = withResults ? (results[i] ?? { status: 'remaining' }) : null
          return h('li', { key: target.name }, `${target.name} · ${target.from} → ${target.to}`,
            h('div', { className: 'paidax-batch-muted' }, withResults
              ? [t(result.status), result.build && t('build'), result.reason].filter(Boolean).join(' · ')
              : target.source ?? t('registry')))
        }))
      }
      return h('section', { className: 'paidax-batch', 'aria-label': t('updateAll') },
        h('style', null, css),
        h('div', { className: 'paidax-batch-actions' },
          status && h('p', { role: 'status' }, status),
          !confirmed && h('button', { ...button, disabled: busy, onClick: () => void batch.check() }, t('updateAll'))),
        phase === 'error' && state.reason && h('p', { className: 'paidax-batch-muted' }, state.reason),
        issues?.length > 0 && h('details', null, h('summary', null, t('incomplete', { count: String(issues.length) })),
          h('ul', { className: 'paidax-batch-list' }, issues.map(({ name, reason }, i) => h('li', { key: i }, [name, reason].filter(Boolean).join(' · '))))),
        confirmed && h(Fragment, null,
          h('p', { className: 'paidax-batch-muted' }, t('scope')), targetList(false),
          targets.at(-1).name === packageName && h('p', { className: 'paidax-batch-muted' }, t('self')),
          h('div', { className: 'paidax-batch-actions' },
            h('button', { ...button, onClick: batch.close }, t('cancel')),
            h('button', { ...button, className: `${button.className} paidax-batch-primary`, onClick: () => void batch.run() }, t('confirm', { count: String(targets.length) })))),
        unknown > 0 && h('p', { role: 'alert' }, `${t('paused')} ${t('reviewAgain')}`),
        finished && h(ResultDetails, { key: results.map(row => row.status).join('|'), defaultsOpen: results.some(row => row.status !== 'applied') }),
        (finished || phase === 'error') && h('div', { className: 'paidax-batch-actions' }, h('button', { ...button, onClick: batch.close }, t('close'))))
    }

    // This release has no Discover action slot. A second 'discover' entry would
    // duplicate the host's tab label (its ledger lists even shadowed entries).
    // Decorate only the existing definition; never mount a second tab or edit DOM.
    function decorate(slots, wrap) {
      let original, wrapped, entry, refresh
      function undo() {
        if (!entry) return
        if (entry.component === wrapped) entry.component = original
        refresh?.()
        entry = original = wrapped = refresh = undefined
      }
      function reconcile() {
        const candidate = slots.entries(slot).find(row => row.options.id === 'discover' && row.locale === 'pluginMarket' &&
          (row.module === undefined || row.module === marketModule) && typeof row.component === 'function')
        if (candidate === entry) return
        undo()
        if (!candidate || candidate.children || candidate.store) return
        const prior = candidate.component
        const own = wrap(prior)
        // Fail closed if a future registry exposes an immutable snapshot.
        if (!Reflect.set(candidate, 'component', own)) return
        entry = candidate; original = prior; wrapped = own
        // Root-binding publication refreshes mounted outlets on install/unload,
        // without replacing the official label or touching the official DOM.
        try { refresh = slots.provideRoot({ props: { paidaxDiscoverBatchUpdate: true } }) }
        catch (error) { undo(); throw error }
      }
      const off = slots.subscribe(slot, reconcile)
      try { reconcile() } catch (error) { off(); throw error }
      return () => { off(); undo() }
    }

    return {
      // `remote` itself must be declared too: the client runtime refuses a plugin that
      // reaches ctx.remote, or a namespace under it, without that dependency.
      inject: ['slots', 'locale', 'remote', 'remote.pluginMarket', 'remote.pluginManager', 'remoteAccess'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(ns, words))
        const t = ctx.locale.bind(ns)
        ctx.remoteAccess.whenAccess('pluginManager/updateBundle', function* () {
          const life = new AbortController()
          yield () => life.abort()
          const batch = controller(ctx.remote.pluginMarket, ctx.remote.pluginManager, life.signal)
          yield ctx.slots.inject(slot, () => decorate(ctx.slots, Original => function Enhanced(props) {
            const state = useSyncExternalStore(batch.subscribe, batch.read)
            const locked = state.phase === 'running' || (state.phase === 'ready' && state.targets.length > 0)
            return h(Fragment, null,
              props.page == null && h(BatchBar, { batch, t }),
              h('div', { inert: locked ? inert : undefined }, h(Original, props)))
          }))
        })
      },
      // Logic entry points for offline tests; the browser activates only apply.
      scan, controller, decorate,
    }
  },
})
