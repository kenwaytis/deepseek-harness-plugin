window.__ModuleLoader__.load({
  id: '@paidax/dsh-model-center',
  factory(require) {
    const { createElement: h, Fragment, useEffect, useRef, useState, useId } = require('react')
    const { createPortal } = require('react-dom')
    const NS = 'paidax-model-center'
    const dictionaries = {
      zh: {
        models: '模型', title: '模型中心', subtitle: '统一选择，独立偏好。', newDefault: '新会话默认模型', newHint: '仅影响新会话；临时切换不会修改默认值。',
        naming: '会话标题', namingHint: '后台命名，不改变对话模型。失败时保留已有标题。', follow: '跟随会话模型', lowest: '最低可用强度', modelDefault: '模型自身默认',
        library: '模型库', search: '搜索模型或渠道…', all: '显示隐藏模型', empty: '没有可用模型，请连接渠道。', noResults: '没有匹配的模型', loading: '正在读取模型…',
        refresh: '刷新', retry: '重试', save: '保存', saved: '已保存', error: '操作失败', manage: '管理模型…', back: '返回', close: '关闭', choose: '选择模型',
        effort: '默认思考强度', inherit: '继承渠道预设', channel: '渠道预设', custom: '自定义', model: '模型默认', unsupported: '不支持思考强度',
        fallback: '预设档位不可用，使用模型自身默认', defaultBadge: '默认对话', titleBadge: '标题模型', setDefault: '设为默认', favorite: '收藏', hidden: '隐藏',
        up: '上移', down: '下移', details: '模型详情', capacity: '上下文容量', output: '最大输出', reset: '恢复默认思考强度',
        fast: 'Fast 模式', fastDefault: '默认 Fast', fastHint: '仅当前会话；不改变模型默认值', connections: '渠道连接', connected: '已授权', disconnected: '未连接',
        account: 'DeepSeek 账号', api: 'DeepSeek API', chatgpt: 'ChatGPT 订阅', login: '登录', logout: '退出登录', cancel: '取消', disconnect: '断开连接',
        confirmDisconnect: '确定断开此渠道？使用该渠道的会话可能无法继续请求。', running: '该账号仍有运行中的任务。请先结束任务再退出。',
        key: 'API 密钥', keyHint: '留空不会改变已有密钥。保存后不会回传完整密钥。', removeKey: '删除已存密钥', replaceKey: '保存密钥', openLogin: '打开授权页面', callback: '最终回调地址', submit: '提交',
        pending: '正在等待授权…', notInstalled: '渠道插件未安装或未启用', unavailable: '模型当前不可用，请重新连接或选择其他模型',
        budget: '上下文预算', levels: '可用推理档位', resetCapabilities: '恢复渠道能力默认值', capabilityHint: '只声明上游真实支持的能力；预算不扩展模型实际容量。',
        readonly: '当前配置只读', team: '智能体团队协作', off: '关闭', minimal: '最低', low: '低', medium: '中', high: '高', xhigh: '极高', max: '最高',
        advanced: '高级渠道设置', order: '顺序', apiStored: '密钥已保存（尚未验证请求）', noKey: '未检测到密钥', accountHint: '使用 DSH 原生账号授权流程。',
      },
      en: {
        models: 'Models', title: 'Model center', subtitle: 'One selection experience. Individual preferences.', newDefault: 'Default for new sessions', newHint: 'Only affects new sessions; temporary switches do not change it.',
        naming: 'Session titles', namingHint: 'Background naming never changes the conversation model. Failures keep the existing title.', follow: 'Follow conversation model', lowest: 'Lowest available effort', modelDefault: 'Model default',
        library: 'Model library', search: 'Search models or providers…', all: 'Show hidden models', empty: 'No models available. Connect a provider.', noResults: 'No matching models', loading: 'Loading models…',
        refresh: 'Refresh', retry: 'Retry', save: 'Save', saved: 'Saved', error: 'Operation failed', manage: 'Manage models…', back: 'Back', close: 'Close', choose: 'Select model',
        effort: 'Default reasoning effort', inherit: 'Inherit provider preference', channel: 'Provider preference', custom: 'Custom', model: 'Model default', unsupported: 'No reasoning control',
        fallback: 'Preferred level unavailable; using the model default', defaultBadge: 'Default', titleBadge: 'Titles', setDefault: 'Set as default', favorite: 'Favorite', hidden: 'Hidden',
        up: 'Move up', down: 'Move down', details: 'Model details', capacity: 'Context capacity', output: 'Output limit', reset: 'Restore default reasoning effort',
        fast: 'Fast mode', fastDefault: 'Default Fast', fastHint: 'This session only; does not change model defaults', connections: 'Connections', connected: 'Authorized', disconnected: 'Not connected',
        account: 'DeepSeek account', api: 'DeepSeek API', chatgpt: 'ChatGPT subscription', login: 'Sign in', logout: 'Sign out', cancel: 'Cancel', disconnect: 'Disconnect',
        confirmDisconnect: 'Disconnect this provider? Sessions using it may no longer be able to send requests.', running: 'This account has running tasks. Stop them before signing out.',
        key: 'API key', keyHint: 'Leaving this empty preserves the saved key. The full key is never returned.', removeKey: 'Remove stored key', replaceKey: 'Save key', openLogin: 'Open authorization page', callback: 'Final callback URL', submit: 'Submit',
        pending: 'Waiting for authorization…', notInstalled: 'Provider plugin is not installed or enabled', unavailable: 'Model unavailable. Reconnect or choose another model.',
        budget: 'Context budget', levels: 'Available reasoning levels', resetCapabilities: 'Restore provider capabilities', capabilityHint: 'Declare only capabilities the upstream supports. A budget does not increase actual capacity.',
        readonly: 'Configuration is read-only', team: 'Agent teams', off: 'Off', minimal: 'Minimal', low: 'Low', medium: 'Medium', high: 'High', xhigh: 'Extra high', max: 'Max',
        advanced: 'Advanced provider settings', order: 'Order', apiStored: 'Key stored (requests not verified)', noKey: 'No key detected', accountHint: 'Uses the native DSH account authorization flow.',
      },
      ja: {
        models: 'モデル', title: 'モデルセンター', subtitle: '統一された選択とモデル別の設定。', newDefault: '新規セッションの既定モデル', newHint: '新規セッションのみに適用。一時的な切り替えは既定値を変更しません。',
        naming: 'セッションタイトル', namingHint: 'バックグラウンドで命名します。失敗時は既存のタイトルを維持します。', follow: '会話モデルに従う', lowest: '利用可能な最低レベル', modelDefault: 'モデルの既定値',
        library: 'モデル一覧', search: 'モデル・提供元を検索…', all: '非表示モデルも表示', empty: '利用可能なモデルがありません。提供元を接続してください。', noResults: '一致するモデルがありません', loading: 'モデルを読み込み中…',
        refresh: '更新', retry: '再試行', save: '保存', saved: '保存しました', error: '操作に失敗しました', manage: 'モデルを管理…', back: '戻る', close: '閉じる', choose: 'モデルを選択',
        effort: '既定の推論レベル', inherit: '提供元の設定を継承', channel: '提供元の設定', custom: 'カスタム', model: 'モデルの既定値', unsupported: '推論レベル非対応',
        fallback: '設定レベル非対応のためモデル既定値を使用', defaultBadge: '既定', titleBadge: 'タイトル', setDefault: '既定に設定', favorite: 'お気に入り', hidden: '非表示',
        up: '上へ', down: '下へ', details: 'モデルの詳細', capacity: 'コンテキスト容量', output: '出力上限', reset: '既定の推論レベルに戻す',
        fast: 'Fast モード', fastDefault: '既定の Fast', fastHint: '現在のセッションのみ。モデルの既定値は変更しません', connections: '接続', connected: '認証済み', disconnected: '未接続',
        account: 'DeepSeek アカウント', api: 'DeepSeek API', chatgpt: 'ChatGPT サブスクリプション', login: 'ログイン', logout: 'ログアウト', cancel: 'キャンセル', disconnect: '切断',
        confirmDisconnect: '接続を解除しますか？この提供元を使うセッションはリクエストできなくなる場合があります。', running: '実行中のタスクを停止してからログアウトしてください。',
        key: 'API キー', keyHint: '空欄は既存キーを維持します。保存したキーの全文は返されません。', removeKey: '保存したキーを削除', replaceKey: 'キーを保存', openLogin: '認証ページを開く', callback: '最終コールバック URL', submit: '送信',
        pending: '認証を待機中…', notInstalled: '提供元プラグインが未インストールまたは無効です', unavailable: 'モデルを利用できません。再接続するか別のモデルを選んでください。',
        budget: 'コンテキスト予算', levels: '利用可能な推論レベル', resetCapabilities: '提供元の既定能力に戻す', capabilityHint: '上流が実際に対応する能力のみ設定してください。予算は実際の容量を増やしません。',
        readonly: '設定は読み取り専用です', team: 'エージェントチーム', off: 'オフ', minimal: '最低', low: '低', medium: '中', high: '高', xhigh: '非常に高い', max: '最高',
        advanced: '提供元の詳細設定', order: '順序', apiStored: 'キー保存済み（リクエスト未検証）', noKey: 'キー未検出', accountHint: 'DSH 標準の認証フローを使用します。',
      },
    }
    const css = `
.pmc{color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:1.5}.pmc *{box-sizing:border-box}.pmc button,.pmc input,.pmc select{font:inherit;color:inherit}.pmc button{cursor:pointer}.pmc button:disabled,.pmc input:disabled,.pmc select:disabled{opacity:.45;cursor:default}.pmc button:focus-visible,.pmc input:focus-visible,.pmc select:focus-visible{outline:2px solid var(--dsw-alias-border-selected);outline-offset:3px}.pmc-page{padding:4px 4px 24px;max-width:920px;margin:auto}.pmc-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:20px}.pmc h2{font-size:20px;letter-spacing:-.4px;margin:0 0 3px;font-weight:600}.pmc h3{font-size:13px;margin:0;font-weight:600}.pmc p{margin:5px 0}.pmc small,.pmc-muted{color:var(--dsw-alias-label-secondary);font-size:12px}.pmc-btn{border:1px solid var(--dsw-alias-border-l3);background:transparent;border-radius:8px;padding:5px 10px;white-space:nowrap}.pmc-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}.pmc-icon{border:0;background:transparent;border-radius:7px;padding:4px 7px;line-height:1.4}.pmc-icon:hover{background:var(--dsw-alias-interactive-bg-hover)}.pmc-accent{color:var(--dsw-alias-state-business-primary)!important}.pmc-strategies{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:25px}.pmc-card{border:1px solid var(--dsw-alias-border-l3);border-radius:14px;padding:16px;min-width:0;background:var(--dsw-alias-bg-layer-1)}.pmc-card h3{margin-bottom:12px}.pmc-field{display:grid;gap:5px;margin-top:10px}.pmc input:not([type=range]):not([type=checkbox]),.pmc select{min-width:0;width:100%;border:1px solid var(--dsw-alias-border-l3);border-radius:8px;padding:7px 9px;background:var(--dsw-alias-bg-layer-1)}.pmc-list{border:1px solid var(--dsw-alias-border-l3);border-radius:12px;overflow:hidden}.pmc-model+.pmc-model{border-top:1px solid var(--dsw-alias-border-l3)}.pmc-row{display:flex;align-items:center;gap:9px;padding:11px 12px;min-height:58px}.pmc-grow{flex:1;min-width:0}.pmc-name{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500}.pmc-badges{display:flex;align-items:center;gap:5px;flex-wrap:wrap}.pmc-badge{font-size:10px;border-radius:5px;padding:1px 5px;color:var(--dsw-alias-state-business-primary);background:var(--dsw-alias-state-business-tertiary)}.pmc-tools{display:flex;align-items:center;gap:7px;flex-wrap:wrap}.pmc-detail{padding:0 16px 16px;margin-left:28px;display:grid;gap:10px}.pmc-detail-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}.pmc-divider{border-top:1px solid var(--dsw-alias-border-l3);margin:12px 0}.pmc-switch-row{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:8px 0}.pmc-switch{width:36px;height:20px;flex:none;border:0;border-radius:999px;corner-shape:round;background:var(--dsw-alias-border-l3);padding:2px;display:flex;align-items:center}.pmc-switch>span{width:16px;height:16px;border-radius:50%;corner-shape:round;background:var(--dsw-alias-switch-thumb);transition:transform 120ms ease}.pmc-switch[aria-checked=true]{background:var(--dsw-alias-brand-primary)}.pmc-switch[aria-checked=true]>span{background:var(--dsw-alias-label-primary-foreground);transform:translateX(16px)}.pmc-error{color:var(--dsw-alias-state-warn-label);font-size:12px;overflow-wrap:anywhere;margin:8px 0}.pmc-status{font-size:12px;color:var(--dsw-alias-label-secondary)}.pmc-channel{padding:14px 0;border-bottom:1px solid var(--dsw-alias-border-l3)}.pmc-channel:last-child{border-bottom:0}.pmc-channel-head{display:flex;align-items:center;justify-content:space-between;gap:12px}.pmc-connections{margin-top:24px}.pmc-connections>summary{cursor:pointer;font-weight:600;padding:8px 0}.pmc-check{display:flex;align-items:center;gap:5px;font-size:12px;white-space:nowrap}.pmc-check input{accent-color:var(--dsw-alias-state-business-primary)}.pmc-pill:hover:not(:disabled),.pmc-pill[aria-expanded=true]{background:var(--dsw-alias-interactive-bg-hover)}.pmc-pill{max-width:240px;border:0;border-radius:8px;background:transparent;display:inline-flex;align-items:center;gap:6px;padding:5px 10px;min-height:29px;white-space:nowrap}.pmc-pill .pmc-name{font-weight:400;max-width:175px}.pmc-pill small{font-size:12px}.pmc-pop{position:fixed;inset:auto;margin:0;z-index:1099;max-height:min(520px,var(--pmc-room,65vh));overflow:auto;overscroll-behavior:contain;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l3);border-radius:16px;padding:12px;box-shadow:0 8px 30px color-mix(in srgb,var(--dsw-alias-label-primary) 13%,transparent)}.pmc-strength{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px}.pmc-model-link{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:inline-block;border:0;background:transparent;padding:2px 6px;color:var(--dsw-alias-label-secondary)!important;font-size:12px!important}.pmc-reset{flex:none}.pmc-model-link:hover{background:var(--dsw-alias-interactive-bg-hover);border-radius:6px}.pmc-menu-head{display:flex;align-items:center;gap:8px;margin-bottom:8px}.pmc-choices{max-height:285px;overflow:auto;margin:8px -4px}.pmc-choice{width:100%;text-align:left;display:flex;align-items:center;gap:8px;border:0;background:transparent;border-radius:8px;padding:7px 8px}.pmc-choice:hover,.pmc-choice:focus-visible{background:var(--dsw-alias-interactive-bg-hover)}.pmc-choice .pmc-provider{display:block;font-size:10px;color:var(--dsw-alias-label-secondary)}.pmc-group{font-size:11px;color:var(--dsw-alias-label-secondary);padding:8px 8px 3px}.pmc-manage{width:100%;text-align:center;border:0;background:transparent;color:var(--dsw-alias-label-secondary)!important;padding:8px 0 0}.pmc-pop .pmc-switch-row{position:relative;min-height:34px;padding:0 8px;gap:16px;border-radius:var(--dsw-radius-md);font-size:13px;line-height:20px}.pmc-pop .pmc-switch{position:static}.pmc-pop .pmc-switch::after{content:'';position:absolute;inset:0;border-radius:var(--dsw-radius-md)}.pmc-pop .pmc-switch-row:has(:focus-visible){background:var(--dsw-alias-interactive-bg-hover)}@media(hover:hover){.pmc-pop .pmc-switch-row:has(.pmc-switch:not(:disabled)):hover{background:var(--dsw-alias-interactive-bg-hover)}}.pmc-pop [data-slot='conversation.input.model.options']{display:block}.pmc-single{font-size:12px;color:var(--dsw-alias-label-secondary);text-align:center;padding:8px}.pmc-capabilities{padding-top:10px;border-top:1px solid var(--dsw-alias-border-l3)}@media(max-width:620px){.pmc-strategies,.pmc-detail-grid{grid-template-columns:1fr}.pmc-row{gap:5px;padding:10px 7px}.pmc-row .pmc-secondary-action{display:none}.pmc-detail{margin-left:0}.pmc-pill{max-width:185px}}@media(prefers-reduced-motion:reduce){.pmc-switch>span{transition:none}}
.pmc-pill small{overflow:hidden;text-overflow:ellipsis}.pmc-arrow{flex:none;width:6px;height:6px;border:solid currentColor;border-width:0 1px 1px 0;transform:translateY(-2px) rotate(45deg)}.pmc-pill[aria-expanded=true] .pmc-arrow{transform:translateY(1px) rotate(225deg)}
.pmc-rail{position:relative;height:30px;border-radius:999px;background:var(--dsw-alias-interactive-bg-hover);box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l3);--w:min(var(--label-width),48%);--x:calc((100% - var(--w)) * var(--position))}
.pmc-track{position:absolute;inset:2px;border-radius:inherit;overflow:hidden}.pmc-tick{position:absolute;top:50%;height:3px;width:3px;border-radius:50%;background:var(--dsw-alias-label-secondary);transform:translate(-50%,-50%)}
.pmc-ink{position:absolute;inset:0 auto 0 0;width:calc(var(--x) + var(--w)/2);border-radius:999px 0 0 999px;overflow:hidden;container-type:inline-size;background:linear-gradient(100deg,var(--base),var(--light))}
.pmc-knob{position:absolute;left:var(--x);width:var(--w);top:0;bottom:0;border-radius:999px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center;padding:0 4px;background:var(--base);color:white;font-family:inherit;font-size:12px;font-weight:500;line-height:26px;box-shadow:inset 0 0 0 1px #ffffff70}
.pmc-range{position:absolute;inset:2px;margin:0;width:calc(100% - 4px);height:calc(100% - 4px);appearance:none;opacity:0!important;cursor:grab;touch-action:pan-y}.pmc-range:active{cursor:grabbing}.pmc-range::-webkit-slider-thumb{appearance:none;width:var(--w);height:26px;cursor:inherit}.pmc-range::-moz-range-thumb{width:var(--w);height:26px;border:0;cursor:inherit}.pmc-rail:has(:focus-visible){outline:2px solid var(--dsw-alias-border-selected);outline-offset:2px}.pmc-rail:has(:disabled){opacity:.45}
.pmc-rail[data-lit=true] .pmc-ink{background:linear-gradient(90deg,var(--blue),var(--violet) 42%,var(--deep) 72%,var(--blue));background-size:196px 100%;animation:pmc-nebula 5s linear infinite}.pmc-rail[data-lit=true] .pmc-ink:before{content:'';position:absolute;inset:0;background:linear-gradient(112deg,transparent 20%,#d8eaff42 43%,#f7ecff70 49%,transparent 65%);background-size:154px 100%;animation:pmc-sweep 3.7s linear infinite}.pmc-rail[data-lit=true] .pmc-knob{background:linear-gradient(90deg,#40367c,#5a4489 42%,#454a9c 68%,#40367c);background-size:122px 100%;animation:pmc-caplight 3.3s linear infinite}
.pmc-grain{position:absolute;left:0;top:var(--y);width:var(--size);height:var(--size);border-radius:50%;background:white;opacity:var(--alpha);animation:pmc-cross calc(var(--cross) * var(--rate)) linear infinite;animation-delay:calc(-1 * var(--cross) * var(--rate) * var(--phase))}.pmc-grain:nth-child(7n+3):before{content:'';position:absolute;right:40%;top:25%;height:50%;width:8px;background:linear-gradient(90deg,transparent,#e2eaffc4);border-radius:100%}
@keyframes pmc-cross{from{transform:translate3d(-12px,0,0)}to{transform:translate3d(calc(100cqw + 12px),var(--lift),0)}}@keyframes pmc-nebula{to{background-position:196px 0}}@keyframes pmc-sweep{to{background-position:154px 0}}@keyframes pmc-caplight{to{background-position:122px 0}}
.pmc-pop{display:flex;flex-direction:column}.pmc-pop>*{flex:none}.pmc-disclosure{display:flex;flex-direction:column;gap:8px;min-height:0}.pmc-disclosure .pmc-choices{max-height:clamp(40px,calc(var(--pmc-room,440px) - 110px),360px);overscroll-behavior:contain}.pmc-model-link.pmc-combined{display:flex;flex-direction:column;align-items:center;gap:1px;min-width:0;flex:1;padding:6px;border-radius:8px;color:var(--dsw-alias-label-primary)!important;font-size:13px!important}.pmc-combined:hover{background:var(--dsw-alias-interactive-bg-hover)}.pmc-combined-effort{font-weight:600}.pmc-combined-model{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;color:var(--dsw-alias-label-secondary)}.pmc-model-link .pmc-arrow{display:inline-block;margin:0 3px 0 6px;transform:rotate(-45deg)}
@media(prefers-reduced-motion:reduce){.pmc-rail *,.pmc-rail *:before{animation-play-state:paused!important}}.pmc-pop[data-saving-effort=true] button:disabled{opacity:1}
`
    const key = (provider, model) => JSON.stringify([provider, model])
    const same = (a, b) => a?.provider === b?.provider && a?.model === b?.model
    const label = (t, effort) => effort && dictionaries.en[effort] ? t(effort) : effort || t('modelDefault')
    function preferred(m, pref) {
      const wanted = pref?.effort || (m.provider === 'paidax-chatgpt' ? 'high' : ['deepseek-account', 'deepseek-official'].includes(m.provider) ? 'max' : undefined)
      if (!m.reasoning?.efforts.length) return { source: 'unsupported' }
      if (wanted && m.reasoning.efforts.some(e => e.id === wanted)) return { effort: wanted, source: pref?.effort ? 'custom' : 'channel' }
      return { effort: m.reasoning.defaultEffort, source: 'model', fallback: !!wanted }
    }
    function ordered(state, query = '', hidden = false) {
      const q = query.trim().toLowerCase(), prefs = state.preferences
      return state.models.filter(m => (hidden || !prefs[m.key]?.hidden) && `${m.name} ${m.providerName}`.toLowerCase().includes(q))
        .toSorted((a, b) => Number(!!prefs[b.key]?.favorite) - Number(!!prefs[a.key]?.favorite) || (prefs[a.key]?.order ?? 0) - (prefs[b.key]?.order ?? 0))
    }
    const button = (text, onClick, props = {}) => h('button', { type: 'button', className: 'pmc-btn', onClick, ...props }, text)
    function Switch({ text, checked, disabled, onChange, hint }) {
      return h('div', { className: 'pmc-switch-row', title: hint }, h('span', null, text),
        h('button', { type: 'button', role: 'switch', className: 'pmc-switch', 'aria-label': text, 'aria-checked': !!checked, disabled, onClick: () => onChange(!checked) }, h('span')))
    }
    const option = (value, text) => h('option', { value, key: value }, text)
    function ModelOptions({ state, follow, value, onChange, disabled, t }) {
      return h('select', { value, onChange: e => onChange(e.target.value), disabled, 'aria-label': follow ? t('naming') : t('newDefault') },
        follow && option('', t('follow')),
        value && !state.models.some(m => m.key === value) && option(value, t('unavailable')),
        state.models.map(m => option(m.key, `${m.name} · ${m.providerName}`)))
    }
    function TitleCard({ state, act, pending, t }) {
      const savedKey = state.title.provider ? key(state.title.provider, state.title.model) : ''
      const [route, setRoute] = useState(savedKey), [effort, setEffort] = useState(state.title.effort)
      useEffect(() => { setRoute(savedKey); setEffort(state.title.effort) }, [savedKey, state.title.effort])
      const m = state.models.find(m => m.key === route)
      return h('section', { className: 'pmc-card' }, h('h3', null, t('naming')),
        h(ModelOptions, { state, value: route, follow: true, t, disabled: pending, onChange: v => { setRoute(v); setEffort('lowest') } }),
        h('label', { className: 'pmc-field' }, h('small', null, t('effort')),
          h('select', { value: effort, disabled: pending, onChange: e => setEffort(e.target.value) },
            option('lowest', t('lowest')), option('default', t('modelDefault')),
            effort !== 'lowest' && effort !== 'default' && !m?.reasoning?.efforts.some(e => e.id === effort) && option(effort, `${effort} · ${t('unavailable')}`),
            m?.reasoning?.efforts.map(e => option(e.id, `${label(t, e.id)} · ${e.id}`)))),
        h('p', { className: 'pmc-muted' }, t('namingHint')),
        route && !m && h('p', { role: 'alert', className: 'pmc-error' }, t('unavailable')),
        button(t('save'), () => act({ action: 'title', ...(m ? { provider: m.provider, model: m.id } : {}), effort, revision: state.revision }), { disabled: pending || !state.writable || (!!route && !m) }))
    }
    function CapabilityEditor({ model, channel, channelAct, pending, t }) {
      const m = channel?.models.find(m => m.id === model.id)
      const [budget, setBudget] = useState(String(m?.contextWindow ?? ''))
      useEffect(() => setBudget(String(m?.contextWindow ?? '')), [m?.contextWindow])
      if (!m) return null
      return h('div', { className: 'pmc-capabilities' },
        h('label', { className: 'pmc-field' }, h('small', null, t('budget')),
          h('div', { className: 'pmc-tools' }, h('input', { type: 'number', 'aria-label': t('budget'), min: 1, step: 1, value: budget, onChange: e => setBudget(e.target.value), style: { width: 135 } }),
            button(t('save'), () => channelAct({ action: 'capability', model: m.id, field: 'contextWindow', value: Number(budget) }), { disabled: pending || !Number.isSafeInteger(Number(budget)) || Number(budget) <= 0 }))),
        h('small', null, t('levels')),
        h('div', { className: 'pmc-tools' }, m.choices.map(level => button(label(t, level), () => channelAct({ action: 'capability', model: m.id, field: 'efforts', value: m.efforts.includes(level) ? m.efforts.filter(e => e !== level) : [...m.efforts, level] }), {
          key: level, 'aria-pressed': m.efforts.includes(level), className: `pmc-btn ${m.efforts.includes(level) ? 'pmc-accent' : ''}`, disabled: pending || (m.efforts.includes(level) && m.efforts.length === 1),
        }))), h('p', { className: 'pmc-muted' }, t('capabilityHint')),
        button(t('resetCapabilities'), () => channelAct({ action: 'capability', model: m.id, field: 'reset' }), { disabled: pending || !m.custom }))
    }
    function ModelRow({ model: m, state, act, pending, expanded, onExpand, channel, channelAct, t }) {
      const pref = state.preferences[m.key] ?? {}, def = preferred(m, pref), route = { provider: m.provider, model: m.id }
      const save = patch => act({ action: 'preference', ...route, patch, revision: state.revision })
      return h('div', { className: 'pmc-model' },
        h('div', { className: 'pmc-row' }, button(pref.favorite ? '★' : '☆', () => save({ favorite: !pref.favorite }), { className: 'pmc-icon', title: t('favorite'), 'aria-label': `${t('favorite')} ${m.name}`, 'aria-pressed': !!pref.favorite, disabled: pending || !state.writable }),
          h('div', { className: 'pmc-grow' }, h('div', { className: 'pmc-badges' }, h('span', { className: 'pmc-name' }, m.name),
            same(state.default, route) && h('span', { className: 'pmc-badge' }, t('defaultBadge')),
            same(state.title, route) && h('span', { className: 'pmc-badge' }, t('titleBadge'))), h('small', null, m.providerName)),
          h('small', { title: def.fallback ? t('fallback') : t(def.source) }, def.source === 'unsupported' ? '—' : label(t, def.effort)),
          button(t('setDefault'), () => act({ action: 'default', ...route }), { className: 'pmc-btn pmc-secondary-action', disabled: pending || !state.writable || same(state.default, route) }),
          button(expanded ? '⌃' : '⌄', onExpand, { className: 'pmc-icon', 'aria-expanded': expanded, 'aria-label': `${t('details')} ${m.name}` })),
        expanded && h('div', { className: 'pmc-detail' },
          h('div', { className: 'pmc-detail-grid' },
            h('label', { className: 'pmc-field' }, h('small', null, t('effort')),
              h('select', { value: pref.effort ?? '', disabled: pending || !state.writable || !m.reasoning?.efforts.length, onChange: e => save({ effort: e.target.value }) }, option('', t('inherit')),
                pref.effort && !m.reasoning?.efforts.some(e => e.id === pref.effort) && option(pref.effort, `${pref.effort} · ${t('unavailable')}`),
                m.reasoning?.efforts.map(e => option(e.id, `${label(t, e.id)} · ${e.id}`))),
              h('small', null, def.fallback ? t('fallback') : t(def.source))),
            h('div', null, h('small', null, `${t('capacity')}: ${m.context?.contextWindow?.toLocaleString() ?? '—'}`), h('br'), h('small', null, `${t('output')}: ${m.defaultMaxTokens?.toLocaleString() ?? '—'}`))),
          m.supportsFast && h(Switch, { text: t('fastDefault'), checked: state.effectiveFast?.[m.key] ?? pref.fast, disabled: pending || !state.writable, onChange: fast => save({ fast }) }),
          h('div', { className: 'pmc-tools' }, h('label', { className: 'pmc-check' }, h('input', { type: 'checkbox', checked: !!pref.hidden, disabled: pending || !state.writable, onChange: e => save({ hidden: e.target.checked }) }), t('hidden')),
            button('↑', () => act({ action: 'reorder', ...route, direction: 'up', revision: state.revision }), { title: t('up'), 'aria-label': t('up'), disabled: pending || !state.writable }),
            button('↓', () => act({ action: 'reorder', ...route, direction: 'down', revision: state.revision }), { title: t('down'), 'aria-label': t('down'), disabled: pending || !state.writable }),
            button(t('setDefault'), () => act({ action: 'default', ...route }), { disabled: pending || !state.writable || same(state.default, route) })),
          m.supportsFast && h(CapabilityEditor, { model: m, channel, channelAct, pending, t })))
    }
    function Channels({ state, channelAct, apiAct, account, accountAct, pending, t }) {
      const [secret, setSecret] = useState(''), [callback, setCallback] = useState('')
      const chat = state?.chatgpt, api = state?.api, view = account?.view
      const accountBusy = view?.attempt && ['initializing', 'waiting-browser', 'exchanging', 'committing'].includes(view.attempt.phase)
      return h('details', { className: 'pmc-connections' }, h('summary', null, t('connections')),
        h('div', { className: 'pmc-card' },
          h('section', { className: 'pmc-channel' }, h('div', { className: 'pmc-channel-head' },
            h('div', null, h('h3', null, t('account')), h('small', null, view?.status === 'credential-stored' ? t('connected') : t('disconnected'))),
            accountBusy ? button(t('cancel'), () => accountAct('cancel', view.attempt.id), { disabled: pending })
              : button(t(view?.status === 'credential-stored' ? 'logout' : 'login'), () => accountAct(view?.status === 'credential-stored' ? 'logout' : 'login'), { disabled: pending || !view })),
            h('small', null, t('accountHint')),
            accountBusy && h('p', null, t('pending')),
            view?.attempt?.authorizeUrl && accountBusy && h('a', { href: view.attempt.authorizeUrl, target: '_blank', rel: 'noopener noreferrer' }, t('openLogin'))),
          h('section', { className: 'pmc-channel' }, h('div', { className: 'pmc-channel-head' }, h('h3', null, t('api')),
            h('small', null, api?.credential?.configured ? t('apiStored') : t('noKey'))),
            api ? h(Fragment, null, h('label', { className: 'pmc-field' }, h('small', null, t('key')),
              h('input', { type: 'password', autoComplete: 'new-password', value: secret, placeholder: api.credential?.masked ?? '', onChange: e => setSecret(e.target.value), disabled: pending || !api.credential?.writable })),
              h('p', { className: 'pmc-muted' }, t('keyHint')),
              h('div', { className: 'pmc-tools' }, button(t('replaceKey'), async () => { if (await apiAct({ action: 'api-key', value: secret, ref: api.ref, revision: api.revision })) setSecret('') }, { disabled: pending || !secret.trim() || !api.credential?.writable }),
                button(t('removeKey'), () => apiAct({ action: 'api-key', remove: true, ref: api.ref, revision: api.revision }), { disabled: pending || !api.credential?.configured || !api.credential?.writable }))) : h('small', null, t('notInstalled'))),
          h('section', { className: 'pmc-channel' }, h('div', { className: 'pmc-channel-head' }, h('div', null, h('h3', null, t('chatgpt')), h('small', null, chat?.connected ? t('connected') : t('disconnected'))),
            chat && h('div', { className: 'pmc-tools' }, chat.busy ? button(t('cancel'), () => channelAct({ action: 'cancel' }), { disabled: pending })
              : chat.connected ? h(Fragment, null, button(t('refresh'), () => channelAct({ action: 'refresh' }), { disabled: pending }), button(t('disconnect'), () => channelAct({ action: 'disconnect' }), { disabled: pending }))
                : button(t('login'), () => channelAct({ action: 'login' }), { disabled: pending }))),
            !chat && h('small', null, t('notInstalled')),
            chat?.busy && h('p', null, t('pending')),
            chat?.url && h('a', { href: chat.url, target: '_blank', rel: 'noopener noreferrer' }, t('openLogin')),
            chat?.canPaste && h('div', { className: 'pmc-field' }, h('input', { type: 'password', autoComplete: 'off', 'aria-label': t('callback'), value: callback, onChange: e => setCallback(e.target.value) }),
              button(t('submit'), async () => { if (await channelAct({ action: 'callback', value: callback })) setCallback('') }, { disabled: pending || !callback })),
            chat?.error && h('p', { role: 'alert', className: 'pmc-error' }, chat.error))))
    }
    function Page({ useCenter, useChannels, useAccount, load, refresh, act: operation, channels: channelOperation, accountAction, t }) {
      const snapshot = useCenter(s => s), channels = useChannels(s => s), account = useAccount(s => s)
      const state = snapshot.value
      const [query, setQuery] = useState(''), [hidden, setHidden] = useState(false), [expanded, setExpanded] = useState(null)
      const [pending, setPending] = useState(false), [error, setError] = useState(''), [saved, setSaved] = useState(false)
      const alive = useRef(true), busy = useRef(false)
      useEffect(() => { alive.current = true; void load(); return () => { alive.current = false } }, [load])
      async function run(fn) {
        if (busy.current) return false
        busy.current = true; setPending(true); setError(''); setSaved(false)
        try { await fn(); if (alive.current) setSaved(true); return true }
        catch (e) { if (alive.current) setError(e.message); return false }
        finally { busy.current = false; if (alive.current) setPending(false) }
      }
      const act = input => run(() => operation(input))
      const channelAct = request => {
        if (request.action === 'disconnect' && !window.confirm(t('confirmDisconnect'))) return Promise.resolve(false)
        return run(async () => {
          if (request.action === 'capability') { await operation(request); await channelOperation({ action: 'state' }) }
          else await channelOperation({ action: 'chatgpt', request })
        })
      }
      const apiAct = input => {
        if (input.remove && !window.confirm(t('confirmDisconnect'))) return Promise.resolve(false)
        return run(() => channelOperation(input))
      }
      const accountAct = (action, id) => {
        if (action === 'logout' && !window.confirm(t('confirmDisconnect'))) return Promise.resolve(false)
        return run(() => accountAction(action, id))
      }
      useEffect(() => {
        if (!channels.value?.chatgpt?.busy || pending) return
        const timer = setTimeout(() => { void channelOperation({ action: 'state' }).catch(e => { if (alive.current) setError(e.message) }) }, 1200)
        return () => clearTimeout(timer)
      }, [channels.value, pending, channelOperation])
      return h('div', { className: 'pmc pmc-page' }, h('style', null, css),
        h('header', { className: 'pmc-heading' }, h('div', null, h('h2', null, t('title')), h('small', null, t('subtitle'))), button(t('refresh'), () => run(refresh), { disabled: pending })),
        (error || snapshot.error || channels.error) && h('p', { role: 'alert', className: 'pmc-error' }, error || snapshot.error || channels.error),
        saved && h('p', { role: 'status', className: 'pmc-status' }, t('saved')),
        !state ? h('p', { role: 'status' }, t('loading')) : h(Fragment, null,
          !state.writable && h('p', { className: 'pmc-muted' }, t('readonly')),
          h('div', { className: 'pmc-strategies' }, h('section', { className: 'pmc-card' }, h('h3', null, t('newDefault')),
            h(ModelOptions, { state, t, value: key(state.default.provider, state.default.model), disabled: pending || !state.writable, onChange: value => { const m = state.models.find(m => m.key === value); if (m) void act({ action: 'default', provider: m.provider, model: m.id }) } }),
            h('p', { className: 'pmc-muted' }, t('newHint')),
            !state.models.some(m => same(state.default, { provider: m.provider, model: m.id })) && h('p', { className: 'pmc-error', role: 'alert' }, t('unavailable'))), h(TitleCard, { state, act, pending, t })),
          h('div', { className: 'pmc-heading' }, h('h3', null, `${t('library')} · ${state.models.length}`),
            h('label', { className: 'pmc-check' }, h('input', { type: 'checkbox', checked: hidden, onChange: e => setHidden(e.target.checked) }), t('all'))),
          h('input', { type: 'search', placeholder: t('search'), 'aria-label': t('search'), value: query, onChange: e => setQuery(e.target.value), style: { marginBottom: 12 } }),
          state.failures.map(f => h('p', { key: f.provider, role: 'alert', className: 'pmc-error' }, `${f.name}: ${f.message}`)),
          h('div', { className: 'pmc-list' }, ordered(state, query, hidden).map(m => h(ModelRow, { key: m.key, model: m, state, act, pending, expanded: expanded === m.key, onExpand: () => setExpanded(v => v === m.key ? null : m.key), channel: channels.value?.chatgpt, channelAct, t }))),
          !ordered(state, query, hidden).length && h('p', { className: 'pmc-muted', role: 'status' }, t(state.models.length ? 'noResults' : 'empty')),
          h(Channels, { state: channels.value, channelAct, apiAct, account, accountAct, pending, t })))
    }
    const effortNames = { off: 'Off', minimal: 'Minimal', low: 'Low', medium: 'Medium', high: 'High', xhigh: 'XHigh', max: 'Max', ultra: 'Ultra' }
    const effortText = (id, t) => Object.hasOwn(effortNames, id) ? effortNames[id] : id || t('modelDefault')
    const dust = Array.from({ length: 22 }, (_, i) => {
      const frac = x => x - Math.floor(x)
      return { '--y': `${8 + ((i * 9 + 4) % 22) * 3.8}%`, '--phase': frac(.19 + i * .618034), '--rate': .87 + frac(i * .414214) * .28,
        '--size': `${1.3 + frac(.34 + i * .73205) * 1.6}px`, '--alpha': .60 + frac(.47 + i * .23607) * .4, '--lift': `${i % 5 - 2}px` }
    })
    function capsuleMaterial(efforts, index) {
      const id = efforts[index]?.id, position = Math.max(0, index) / Math.max(1, efforts.length - 1)
      const hues = { off: 210, minimal: 175, low: 155, medium: 211, high: 257, xhigh: 294, max: 335 }
      const power = index < 0 || id === 'off' ? 0 : position === 1 || id === 'max' || id === 'ultra' ? 3 : id === 'xhigh' ? 2 : id === 'high' || (!Object.hasOwn(hues,id) && position >= .65) ? 1 : 0
      const hue = Object.hasOwn(hues,id) ? hues[id] : 158 + position * 170
      return { count: [0,9,15,22][power], style: { '--position': position, '--base': `hsl(${hue} 36% 37%)`, '--light': `hsl(${hue+9} 53% 76%)`,
        '--cross': ['5s','4.4s','3.4s','2.55s'][power], '--blue': ['','#345fce','#396cde','#387df2'][power],
        '--violet': ['','#8062de','#a36aef','#ac7bff'][power], '--deep': ['','#514197','#5a3bb2','#6744dd'][power] } }
    }
    function EffortRail({ efforts, index, text, t, ...handlers }) {
      const { count, style } = capsuleMaterial(efforts, index)
      return h('div', { className: 'pmc-rail', 'data-lit': count > 0, style: { ...style, '--label-width': '30px' }, title: `${text} · ${efforts.map(e => effortText(e.id,t)).join(' / ')}` },
        h('div', { className: 'pmc-track', 'aria-hidden': true }, efforts.map((e,i) => h('i', { key: e.id, className: 'pmc-tick', style: { left: `calc((100% - var(--w)) * ${i/(efforts.length-1)} + var(--w)/2)` } })),
          h('div', { className: 'pmc-ink' }, dust.slice(0,count).map((s,i) => h('i', { key: i, className: 'pmc-grain', style: s }))), h('span', { className: 'pmc-knob' })),
        h('input', { className: 'pmc-range', type: 'range', min: 0, max: efforts.length-1, step: 1, value: Math.max(0,index), 'aria-label': t('levels'), 'aria-valuetext': text, ...handlers }))
    }
    // Keep writes ordered. While a request is in flight only the latest released stop matters.
    async function drainSelection(first, queue, select, alive, accepted, rejected) {
      let next = first
      do {
        queue.current = null
        try { const result = await select(next); if (alive.current) accepted(result) }
        catch (e) { if (alive.current && !queue.current) rejected(e) }
        next = queue.current
      } while (alive.current && next)
    }
    // Keep the original anchor edge while the disclosure grows. Only flip for a trigger near the top.
    function menuPlacement(top, bottom, height) {
      const above = top - 16, below = height - bottom - 16
      const side = above < 200 && below > above ? 'below' : 'above'
      return { side, room: Math.max(1, Math.floor(side === 'above' ? above : below)) }
    }
    function panelBounds(rect, viewport, layoutHeight) {
      const { offsetLeft, offsetTop, width, height } = viewport
      const { side, room } = menuPlacement(rect.top - offsetTop, rect.bottom - offsetTop, height)
      const panelWidth = Math.max(1, Math.min(284, width - 24))
      return { side, room, width: panelWidth, left: Math.max(offsetLeft + 12, Math.min(rect.right - panelWidth, offsetLeft + width - 12 - panelWidth)),
        top: side === 'below' ? rect.bottom + 8 : undefined, bottom: side === 'above' ? layoutHeight - rect.top + 8 : undefined }
    }
    function ownsMenuTarget(panel, button, target) {
      if (!target) return false
      if (panel?.contains(target) || button?.contains(target)) return true
      // A pinned portaled tooltip belongs to its aria-describedby anchor, not to the page behind the menu.
      const tip = target.closest?.('[role="tooltip"][id]')
      return !!tip && [...(panel?.querySelectorAll('[aria-describedby]') ?? [])].some(el => el.getAttribute('aria-describedby').split(/\s+/).includes(tip.id))
    }
    function Composer({ sessionId, locked, available, useProjection, useCenter, load, session, select, openSettings, renderSlot, t }) {
      const projected = useProjection('modelSelection'), snapshot = useCenter(s => s), state = snapshot.value
      const [local, setLocal] = useState(null), [pane, setPane] = useState('strength'), [open, setOpen] = useState(false), [query, setQuery] = useState('')
      const [pending, setPending] = useState(false), [error, setError] = useState(''), [preview, setPreview] = useState(null)
      const [optimistic, setOptimistic] = useState(null), queued = useRef(null), writingEffort = useRef(false)
      const trigger = useRef(null), pop = useRef(null), alive = useRef(true), busy = useRef(false), loadSeq = useRef(0), dragValue = useRef(null)
      const [placement,setPlacement] = useState(null), modelLink = useRef(null), restoreLink = useRef(false)
      const returnPaneKey = useRef(null), centeredModel = useRef(false)
      const detail = typeof pane === 'object' ? pane : null
      const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
      const current = open ? (local?.current ?? projected?.next ?? state?.default) : (projected?.next ?? local?.current ?? state?.default)
      const m = state?.models.find(m => m.key === key(current?.provider, current?.model))
      const efforts = m?.reasoning?.efforts ?? [], effective = current?.reasoningEffort ?? m?.reasoning?.defaultEffort ?? (efforts.length === 1 ? efforts[0].id : undefined)
      const savingEffort = optimistic && same(optimistic, current)
      const visibleEffort = savingEffort ? optimistic.effort : effective
      const index = efforts.findIndex(e => e.id === visibleEffort)
      const displayed = efforts[preview ?? index]?.id ?? visibleEffort
      useEffect(() => { alive.current = true; void load(); return () => { alive.current = false; loadSeq.current++ } }, [load])
      function closeMenu() { loadSeq.current++; dragValue.current = null; setPreview(null); setOpen(false) }
      useEffect(() => { if (!available) closeMenu() }, [available])
      useEffect(() => {
        if (!open || busy.current) return
        if (dragValue.current === null) setPreview(null)
        const seq = ++loadSeq.current
        void session().then(value => { if (alive.current && seq === loadSeq.current) setLocal(value) }, e => { if (alive.current && seq === loadSeq.current) setError(e.message) })
      }, [projected?.next?.provider, projected?.next?.model, projected?.next?.reasoningEffort])
      function measure() {
        if (!trigger.current) return
        const viewport = window.visualViewport ?? { offsetLeft: 0, offsetTop: 0, width: window.innerWidth, height: window.innerHeight }
        const next = panelBounds(trigger.current.getBoundingClientRect(), viewport, window.innerHeight)
        setPlacement(prev => prev && Object.keys(next).every(k => prev[k] === next[k]) ? prev : next)
      }
      useEffect(() => {
        if (!open) return
        const viewport = window.visualViewport
        window.addEventListener('resize', measure); viewport?.addEventListener('resize', measure)
        const moved = event => { if (!pop.current?.contains(event.target)) measure() }
        const outside = event => { if (!ownsMenuTarget(pop.current, trigger.current, event.target)) closeMenu() }
        document.addEventListener('pointerdown', outside, true); document.addEventListener('focusin', outside, true)
        viewport?.addEventListener('scroll', measure); document.addEventListener('scroll', moved, true)
        const observer = new ResizeObserver(measure); if (trigger.current) observer.observe(trigger.current)
        return () => {
          observer.disconnect(); window.removeEventListener('resize', measure); viewport?.removeEventListener('resize', measure)
          viewport?.removeEventListener('scroll', measure); document.removeEventListener('scroll', moved, true)
          document.removeEventListener('pointerdown', outside, true); document.removeEventListener('focusin', outside, true)
        }
      }, [open])
      useEffect(() => {
        if (!open) return
        if (detail) {
          // Native panes may autofocus their own switch. Only supply a fallback.
          if (!pop.current?.contains(document.activeElement)) pop.current?.focus({ preventScroll: true })
          return
        }
        const row = returnPaneKey.current && pop.current?.querySelector(`[data-model-menu-pane="${CSS.escape(returnPaneKey.current)}"]`)
        returnPaneKey.current = null
        if (row) { row.focus({ preventScroll: true }); return }
        const target = pane === 'models'
          ? pop.current?.querySelector(matchMedia('(pointer: coarse)').matches ? '.pmc-choice:not(:disabled)' : 'input[type=search]') ?? modelLink.current
          : restoreLink.current ? modelLink.current : pop.current?.querySelector('.pmc-range:not(:disabled)') ?? modelLink.current
        restoreLink.current = false; target?.focus({ preventScroll: true })
      }, [open, pane])
      function backFromDetail() { returnPaneKey.current = detail.key; setPane('strength') }
      function collapseModels() { restoreLink.current = true; setPane('strength'); setQuery('') }
      function openModels() { centeredModel.current = false; setQuery(''); setPane('models') }
      useEffect(() => {
        if (!open || pane !== 'models' || centeredModel.current || !state || !local || query) return
        const list = pop.current?.querySelector('.pmc-choices'), selected = list?.querySelector('.pmc-choice[aria-pressed="true"]')
        if (list && selected) {
          list.scrollTop += selected.getBoundingClientRect().top - list.getBoundingClientRect().top - (list.clientHeight - selected.offsetHeight) / 2
          centeredModel.current = true
        }
      }, [open, pane, state, local, query, current?.provider, current?.model])
      function dismiss() { closeMenu(); trigger.current?.focus({ preventScroll: true }) }
      async function update(input) {
        const isEffort = input.action === 'select' && input.useDefault === false
        if (busy.current) {
          if (isEffort && writingEffort.current) { queued.current = input; setOptimistic(input) }
          return
        }
        busy.current = true; writingEffort.current = isEffort; loadSeq.current++; setPending(true); setError('')
        if (isEffort) setOptimistic(input)
        try {
          await drainSelection(input, queued, select, alive, value => {
            setLocal(value)
            if (!isEffort) { setPreview(null); dragValue.current = null; if (input.action === 'select' && pane === 'models') collapseModels() }
          }, e => setError(e.message))
        } finally {
          busy.current = false; writingEffort.current = false
          if (alive.current) { setPending(false); setOptimistic(null) }
        }
      }
      async function show() {
        if (open) { dismiss(); return }
        measure(); restoreLink.current = false; returnPaneKey.current = null
        centeredModel.current = false; setPane(current ? 'strength' : 'models'); setQuery(''); setError(''); setOpen(true)
        if (busy.current) return
        setLocal(null)
        const seq = ++loadSeq.current
        try { const value = await session(); if (alive.current && seq === loadSeq.current) setLocal(value) }
        catch (e) { if (alive.current && seq === loadSeq.current) setError(e.message) }
      }
      function commit() {
        const value = dragValue.current
        dragValue.current = null
        if (value === null) return
        setPreview(null)
        if (!locked && efforts[value] && efforts[value].id !== visibleEffort)
          void update({ action: 'select', provider: m.provider, model: m.id, effort: efforts[value].id, useDefault: false })
      }
      function keyboard(event) {
        if (event.key === 'Escape' || (detail && event.key === 'Tab' && event.shiftKey)) {
          event.preventDefault(); event.stopPropagation()
          if (detail) backFromDetail(); else if (pane === 'models') collapseModels(); else dismiss()
        }
        if (pane === 'models' && event.target.closest('.pmc-disclosure') && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
          const rows = [...pop.current.querySelectorAll('.pmc-choice:not(:disabled)')]
          if (!rows.length) return
          event.preventDefault()
          const at = rows.indexOf(document.activeElement), next = at < 0 ? (event.key === 'ArrowDown' ? 0 : rows.length-1) : (at + (event.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length
          rows[next].focus()
        }
      }
      if (!available) return null
      const controls = { locked: locked || pending, dismiss, reportFailure: setError }
      let lastGroup
      return h('div', { className: 'pmc' }, h('style', null, css),
        h('button', { ref: trigger, type: 'button', className: 'pmc-pill', disabled: locked, 'aria-expanded': open, 'aria-haspopup': 'dialog', 'aria-controls': uid, onClick: show,
          title: m ? `${m.name} · ${m.providerName}${efforts.length ? ` · ${effortText(visibleEffort,t)}` : ''}` : t('choose') },
          h('span', { className: 'pmc-name' }, m?.name ?? t('choose')), efforts.length > 0 && h('small', null, `· ${effortText(visibleEffort,t)}`), h('i', { className: 'pmc-arrow', 'aria-hidden': true })),
        // Same document layer as the host model menu; the native Team tooltip portals above it (z-index 1100).
        open && placement && createPortal(h('div', { ref: pop, id: uid, role: 'dialog', 'aria-label': detail?.title ?? t('choose'), 'data-window-drag-exclude': '', className: 'pmc pmc-pop',
          'data-saving-effort': !!savingEffort, 'data-side': placement.side, style: { width: placement.width, left: placement.left,
            top: placement.top, bottom: placement.bottom, '--pmc-room': `${placement.room}px` }, onKeyDown: keyboard, tabIndex: -1 },
          detail ? h(Fragment, null,
            h('div', { className: 'pmc-strength' }, button(`‹ ${t('back')}`, backFromDetail), h('strong', null, detail.title)),
            renderSlot('conversation.input.model.pane', controls, { entryKey: detail.key })) : h(Fragment, null,
            pane === 'models' ? h('section', { id: `${uid}-models`, className: 'pmc-disclosure', 'aria-label': t('choose') },
              h('div', { className: 'pmc-strength' }, button(`‹ ${t('back')}`, collapseModels), h('strong', null, t('choose'))),
              h('input', { type: 'search', value: query, onChange: e => setQuery(e.target.value), placeholder: t('search'), 'aria-label': t('search') }),
              h('div', { className: 'pmc-choices' }, state && ordered(state, query).map(row => {
                const favorite = state.preferences[row.key]?.favorite
                const group = favorite ? t('favorite') : row.providerName
                const heading = group !== lastGroup; lastGroup = group
                return h(Fragment, { key: row.key }, heading && h('div', { className: 'pmc-group' }, group),
                  h('button', { type: 'button', className: 'pmc-choice', disabled: locked || pending,
                    'aria-pressed': same(current, { provider: row.provider, model: row.id }),
                    onClick: () => update({ action: 'select', provider: row.provider, model: row.id, useDefault: true }) },
                    h('span', { 'aria-hidden': true, style: { width: 12 } }, same(current, { provider: row.provider, model: row.id }) ? '✓' : ''),
                    h('span', { className: 'pmc-grow' }, row.name, favorite && h('span', { className: 'pmc-provider' }, row.providerName))))
              }), state && !ordered(state, query).length && h('p', { role: 'status', className: 'pmc-muted' }, t('noResults')))) : h(Fragment, null,
            // rc.5 renders the switch inline; alpha.3 opens a keyed native pane.
            renderSlot('conversation.input.model.options', { ...controls, openPane: setPane }),
            m?.supportsFast && h(Switch, { text: t('fast'), checked: local?.fast ?? false, hint: t('fastHint'), disabled: locked || pending || !local || !same(local.current, current),
              onChange: enabled => update({ action: 'fast', provider: m.provider, model: m.id, enabled }) }),
            button(t('manage'), () => { try { openSettings(); dismiss() } catch (e) { setError(e.message) } }, { className: 'pmc-manage' }),
            h('div', { className: 'pmc-divider' }),
            h('div', { className: 'pmc-strength' },
              h('button', { type: 'button', ref: modelLink, className: 'pmc-model-link pmc-combined', 'aria-haspopup': 'dialog', onClick: openModels },
                h('span', { className: 'pmc-combined-effort' }, m ? (efforts.length ? effortText(displayed,t) : 'No reasoning control') : t('unavailable')),
                h('span', { className: 'pmc-combined-model' }, m?.name ?? t('choose'), h('i', { className: 'pmc-arrow', 'aria-hidden': true }))),
              efforts.length > 0 && button('↺', () => update({ action: 'select', provider: m.provider, model: m.id, useDefault: true }), {
                className: 'pmc-icon pmc-reset', disabled: locked || pending, 'aria-label': t('reset'), title: `${t('reset')} · ${effortText(preferred(m, state.preferences[m.key]).effort,t)}` })),
            efforts.length > 1 && h(EffortRail, { efforts, index: preview ?? index, text: effortText(displayed,t), t, disabled: locked || (pending && !savingEffort),
              onChange: e => { dragValue.current = Number(e.target.value); setPreview(dragValue.current) }, onPointerUp: commit,
              onPointerCancel: () => { dragValue.current = null; setPreview(null) }, onKeyUp: commit, onBlur: commit }))),
          error && h('p', { className: 'pmc-error', role: 'alert' }, error)), document.body))
    }
    function source(initial) {
      let value = initial
      const listeners = new Set()
      return { getSnapshot: () => value, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) },
        set(next) { value = next; for (const fn of listeners) fn() } }
    }
    return {
      inject: ['slots', 'locale', 'remote', 'sessions'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, dictionaries))
        ctx.provide('paidaxModelCenterUi', {})
        const t = ctx.locale.bind(NS)
        const center = source({ value: null, error: '' }), channels = source({ value: null, error: '' }), account = source(null)
        const lifetime = new AbortController()
        let dead = false, loading, version = 0, channelVersion = 0, managementActions
        ctx.effect(() => () => { dead = true; lifetime.abort(); version++; channelVersion++ })
        async function post(path, input) {
          const response = await fetch(`/api/paidax-model-center${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input), signal: lifetime.signal })
          const data = await response.json()
          if (!response.ok) throw Error(data.error || t('error'))
          return data
        }
        async function loadCenter(refresh = false) {
          const seq = ++version
          try { const value = await post('', { action: 'state', refresh }); if (!dead && seq === version) center.set({ value, error: '' }) }
          catch (e) { if (!dead && seq === version) center.set({ ...center.getSnapshot(), error: e.message }) }
        }
        async function loadChannels(input = { action: 'state' }) {
          const seq = ++channelVersion
          const value = await post('/channels', input)
          if (!dead && seq === channelVersion) channels.set({ value, error: '' })
          return value
        }
        async function load() {
          if (!loading) loading = Promise.all([loadCenter(), loadChannels().catch(e => { if (!dead) channels.set({ ...channels.getSnapshot(), error: e.message }) })]).finally(() => { loading = undefined })
          return loading
        }
        async function act(input) {
          const seq = ++version
          try { const value = await post('', input); if (!dead && seq === version) center.set({ value, error: '' }); return value }
          catch (e) { await loadCenter(); throw e }
        }
        async function channelOperation(input) { await loadChannels(input); if (input.action !== 'state') await loadCenter() }
        ctx.inject(['accountUi', 'remote.account'], scope => {
          const publish = () => account.set(scope.accountUi.getSnapshot())
          publish(); scope.on('account-ui/change', publish)
          scope.effect(() => () => account.set(null))
        })
        async function accountAction(action, id) {
          const remote = ctx.get('remote')?.account, ui = ctx.get('accountUi')
          if (!remote || !ui) throw Error(t('notInstalled'))
          let result
          if (action === 'cancel') result = await remote.cancelSignIn(id)
          else if (action === 'logout') {
            const running = await remote.hasRunningAccountTasks()
            if (!running.ok) throw Error(running.error.message)
            if (running.value) throw Error(t('running'))
            result = await remote.signOut(ui.clientMetadata(ctx.locale.getSnapshot().active))
          } else {
            const transport = globalThis.__DSH_TRANSPORT__
            const origin = transport?.streamBaseUrl ? new URL(transport.streamBaseUrl).origin : location.origin
            result = await remote.startSignIn(ui.clientMetadata(ctx.locale.getSnapshot().active), origin, 'dshDesktop' in globalThis ? 'desktop' : 'web')
          }
          if (!result.ok) throw Error(result.error.message)
          await load()
        }
        ctx.effect(() => {
          const refresh = () => { if (center.getSnapshot().value) void load() }
          const disposers = ['llm/adapters-updated', 'llm/models-updated', 'settings/document-updated', 'credentials/reference-updated', 'credentials/record-updated'].map(event => ctx.remote.$on(event, refresh))
          disposers.push(ctx.on('connection/reset', () => { version++; channelVersion++; center.set({ value: null, error: '' }); void load() }))
          return () => disposers.forEach(off => off())
        })
        ctx.slots.inject('settings.section', () => ctx.slots.register({ name: 'settings.section', id: 'models', priority: -100, order: 10, label: () => t('models'), locale: NS,
          inject: () => ({ hooks: { center, channels, account }, load, refresh: () => Promise.all([loadCenter(true), loadChannels()]), act, channels: channelOperation, accountAction }),
        }, Page))
        // Keep the account menu's explicit sign-in entry when replacing the
        // official Models page. Automatic onboarding stays with Desktop.
        ctx.slots.inject('settings.onboarding', () => ctx.slots.register({
          name: 'settings.onboarding', id: 'deepseek-official', order: 0,
          children: { 'settings.models.sign-in': { kind: 'single', scope: 'root' } },
        }, function SignIn({ explicit, complete, openSection, renderSlot }) {
          useEffect(() => { if (!explicit) complete() }, [explicit, complete])
          return explicit ? renderSlot('settings.models.sign-in', { complete, useApiKey: () => { complete(); openSection('models') } }) : null
        }))
        // Share the shell's declared store through a registered contribution;
        // never reach into its DOM or call a private renderer method.
        ctx.slots.inject('settings.action', () => ctx.slots.inject('shell.overlay', () => {
          const owner = ctx.slots.entriesOfSlot('sidebar.settings')[0]
          if (!owner?.options.store) return () => {}
          return ctx.slots.register({ name: 'shell.overlay', id: `${NS}-settings-bridge`, store: owner.options.store }, function SettingsBridge({ actions }) {
            useEffect(() => { managementActions = actions; return () => { if (managementActions === actions) managementActions = undefined } }, [actions])
            return null
          })
        }))
        const openSettings = () => {
          if (managementActions) managementActions.openSection('models')
          else throw Error('Settings navigation is not available')
        }
        ctx.inject(['commandUi'], scope => {
          scope.effect(() => scope.commandUi.register({
            name: 'model', label: () => t('choose'), description: () => t('subtitle'),
            available: session => ctx.sessions.subagentAddress(session.sessionId) === undefined,
            ui: { kind: 'popupSelect', searchMode: 'fuzzy-label',
              searchLabels: () => ({ placeholder: t('search'), empty: t('empty'), noResults: t('noResults') }),
              options: async session => {
                await loadCenter()
                const state = center.getSnapshot().value
                if (!state) throw Error(center.getSnapshot().error || t('empty'))
                const selected = await post('', { action: 'session', sessionId: session.sessionId })
                return ordered(state).map(m => ({ id: m.key, label: m.name, detail: m.providerName,
                  group: { name: state.preferences[m.key]?.favorite ? 'favorite' : m.provider, label: state.preferences[m.key]?.favorite ? t('favorite') : m.providerName },
                  active: same(selected.current, { provider: m.provider, model: m.id }),
                }))
              },
              onSelect: async (option, session) => {
                const model = center.getSnapshot().value?.models.find(m => m.key === option.id)
                if (!model) throw Error(t('unavailable'))
                await post('', { action: 'select', sessionId: session.sessionId, provider: model.provider, model: model.id, useDefault: true })
              },
            },
          }))
        })
        ctx.slots.inject('conversation.input.model', () => ctx.slots.register({ name: 'conversation.input.model', priority: -100, locale: NS,
          children: { 'conversation.input.model.options': { kind: 'list', scope: 'session' }, 'conversation.input.model.pane': { kind: 'keyed', scope: 'session' }, 'conversation.input.model.label': { kind: 'single', scope: 'session', inline: true } },
          inject: sessionId => ({ available: ctx.sessions.subagentAddress(sessionId) === undefined,
            hooks: { center }, load, openSettings,
            session: () => post('', { action: 'session', sessionId }),
            select: input => post('', { ...input, sessionId }),
          }),
        }, Composer))
      },
    }
  },
})
