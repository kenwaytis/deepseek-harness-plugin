window.__ModuleLoader__.load({
  id: '@paidax/dsh-usage',
  factory(require) {
    const { createElement: h, Fragment, useCallback, useEffect, useId, useMemo, useRef, useState } = require('react')
    const ns = 'paidax-usage'
    const panelId = 'paidax-usage'
    const endpoint = '/api/paidax-usage'

    const dictionaries = {
      zh: {
        lang: 'zh-CN',
        nav: '用量与额度',
        title: '用量与套餐额度',
        subtitle: '按未缓存输入、缓存读、缓存写与输出分桶核算成本，并联动反推套餐真实额度。',
        back: '返回对话',
        chip: '花费',
        chipTitle: '查看当前会话用量与费用明细',
        cost: '费用',
        costHint: '按官网刊例价折算，含缓存读写与峰谷价；ChatGPT 订阅为等效花费。',
        costPartialHint: '{count} 个请求未匹配单价，费用仅含已定价部分。',
        costUnpricedHint: '这些请求暂未匹配单价，无法折算费用。',
        costSubagentNote: '（子代理另计 {cost}）',
        openBoard: '打开用量与额度看板',
        refresh: '刷新',
        refreshing: '正在刷新…',
        loading: '正在统计会话日志…',
        retry: '重试',
        close: '关闭',
        selfSession: '当前对话',
        subagents: '子代理 ({count})',
        combinedTotal: '会话合计',
        noSessionUsage: '当前会话还没有计费记录。',
        range1d: '今日',
        range7d: '近 7 天',
        range30d: '近 30 天',
        rangeAll: '全部',
        rangeCustom: '自定义',
        applyRange: '应用',
        currencyBoth: '双币对照',
        currencyCny: '人民币 ¥',
        currencyUsd: '美元 $',
        tabOverview: '总览与额度',
        tabModels: '渠道与模型',
        tabSessions: '会话与工作区',
        tabPricing: '价格表与设置',
        kpiCost: '折算费用',
        kpiTokens: 'Token 总量',
        kpiCacheHit: '缓存命中率 {rate}',
        kpiQuota: 'ChatGPT 等效额度',
        kpiDeepSeek: 'DeepSeek 钱包余额',
        auxNote: '含辅助任务（如标题生成）{cost}',
        unpricedNote: '另有 {tokens} tokens 暂未匹配单价',
        input: '未缓存输入',
        cacheRead: '缓存读',
        cacheWrite: '缓存写',
        output: '输出',
        totalTokens: '总 Tokens',
        requests: '请求数',
        retriesCount: '含重试/中断 {count}',
        fastCount: 'Fast {count}',
        peakCount: '峰时 {count}',
        offPeakCount: '谷时 {count}',
        quotaSection: 'ChatGPT 套餐余量与等效额度反推',
        quotaHint: '基于本地等效花销变化 ÷ 官方已用百分比变化推算（自动剔除纯外部消耗和跨窗口重置区间）。',
        quotaMissing: '未检测到「订阅额度」插件，暂无法联动读取 ChatGPT 套餐百分比。',
        quotaDisconnected: '请在聊天输入框下方先完成「订阅额度」的浏览器授权。',
        quotaNoWindows: '暂无窗口采样，使用 ChatGPT 对话后会自动低频采样并校准。',
        win5h: '5 小时窗口',
        win7d: '每周窗口',
        winMin: '{count} 分钟窗口',
        remainingPct: '剩余 {pct}',
        resetsAt: '重置于 {date}',
        localWindowSpend: '本窗口本地花销',
        inferredCapacity: '反推套餐等效上限',
        inferredRemaining: '预计当前剩余等效额度',
        calibrating: '待积累更多百分比变化样本',
        samplesSummary: '{count} 组干净样本 · 累计观测 {pct}%',
        ignoredExternal: '（已排除 {count} 次外部消耗）',
        confHigh: '高置信',
        confMedium: '中置信',
        confLow: '初步估算',
        confNone: '样本不足',
        resetCalibration: '重置校准样本',
        resetCalibrationConfirm: '确定清空已积累的 ChatGPT 套餐反推样本？不会删除历史用量统计。',
        dsSection: 'DeepSeek 账户钱包与月度预算',
        dsUnavailable: '未检测到 DeepSeek 账户服务。',
        dsSignedOut: '当前未登录 DeepSeek 账户。',
        dsFailed: '暂时无法读取钱包余额，请稍后重试。',
        dsRecharge: '充值钱包',
        dsBonus: '赠送钱包',
        dsMonthSpend: '本月本地 DeepSeek 账户折算',
        dsBudget: '月度预算 {used} / ¥{limit}',
        dsOpenUsage: '打开 DeepSeek 官方用量页',
        dailyChart: '每日消耗趋势',
        noDailyData: '所选时间范围内暂无消耗记录。',
        channelBreakdown: '按渠道分布',
        modelBreakdown: '按模型明细',
        workspaceBreakdown: '按工作区 / 目录',
        recentSessions: '最近会话排行（最多 50 条）',
        channelDeepseekAccount: 'DeepSeek 账户登录',
        channelDeepseekOfficial: 'DeepSeek API',
        channelChatgpt: 'ChatGPT 订阅',
        channelOpenai: 'OpenAI API',
        channelOther: '其他渠道',
        colModel: '模型',
        colChannel: '渠道',
        colCalls: '请求',
        colCost: '折算费用',
        colWorkspace: '工作区',
        colSessions: '会话数',
        colSession: '会话',
        colLastActive: '最近活动',
        unpriced: '未定价',
        subagentTag: '子代理',
        untitledSession: '未命名会话',
        noWorkspace: '无工作区目录',
        settingsTitle: '计价与校准参数',
        rateLabel: 'USD / CNY 汇率',
        fastLabel: 'ChatGPT Fast 倍率',
        budgetLabel: 'DeepSeek 月度预算 (¥，留空不设)',
        holidaysLabel: '额外节假日 (YYYY-MM-DD，逗号分隔)',
        saveSettings: '保存参数',
        saved: '已保存',
        searchModels: '搜索模型名称…',
        addCustomModel: '新增自定义单价',
        override: '编辑单价',
        restoreDefault: '恢复默认',
        overriddenBadge: '已覆盖',
        peakNowBadge: '当前峰时 2×',
        offPeakNowBadge: '当前谷时',
        tierBadge: '含 >272k 分档',
        modelKeyLabel: '模型 ID（或 provider:model）',
        currencyLabel: '计价币种',
        peakMultLabel: '峰时倍率（1 表示不分时）',
        saveModel: '保存单价',
        cancel: '取消',
        perMillion: '每百万 tokens',
        loadError: '无法读取用量数据，请重试。',
      },
      en: {
        lang: 'en',
        nav: 'Usage & quota',
        title: 'Usage & plan quota',
        subtitle: 'Costs broken down by uncached input, cache read, cache write and output, with inferred plan capacity.',
        back: 'Back to chat',
        chip: 'Spend',
        chipTitle: 'Inspect session usage and cost breakdown',
        cost: 'Cost',
        costHint: 'Estimated at official list prices, including cache traffic and peak/off-peak rates; ChatGPT subscription values are equivalent spend.',
        costPartialHint: '{count} requests have no matching price rule; only priced requests are counted.',
        costUnpricedHint: 'These requests have no matching price rule yet.',
        costSubagentNote: ' (subagents {cost})',
        openBoard: 'Open usage & quota board',
        refresh: 'Refresh',
        refreshing: 'Refreshing…',
        loading: 'Scanning session logs…',
        retry: 'Retry',
        close: 'Close',
        selfSession: 'This chat',
        subagents: 'Subagents ({count})',
        combinedTotal: 'Session total',
        noSessionUsage: 'No billed requests in this session yet.',
        range1d: 'Today',
        range7d: '7 days',
        range30d: '30 days',
        rangeAll: 'All time',
        rangeCustom: 'Custom',
        applyRange: 'Apply',
        currencyBoth: 'CNY + USD',
        currencyCny: 'CNY ¥',
        currencyUsd: 'USD $',
        tabOverview: 'Overview & quota',
        tabModels: 'Channels & models',
        tabSessions: 'Sessions & workspaces',
        tabPricing: 'Pricing & settings',
        kpiCost: 'Estimated cost',
        kpiTokens: 'Total tokens',
        kpiCacheHit: 'Cache hit {rate}',
        kpiQuota: 'ChatGPT plan estimate',
        kpiDeepSeek: 'DeepSeek wallet balance',
        auxNote: 'Includes auxiliary calls (e.g. titles) {cost}',
        unpricedNote: '{tokens} tokens have no matching price rule',
        input: 'Input (miss)',
        cacheRead: 'Cache read',
        cacheWrite: 'Cache write',
        output: 'Output',
        totalTokens: 'Total tokens',
        requests: 'Requests',
        retriesCount: 'incl. {count} retry/interrupted',
        fastCount: 'Fast {count}',
        peakCount: 'Peak {count}',
        offPeakCount: 'Off-peak {count}',
        quotaSection: 'ChatGPT plan quota & inferred equivalent capacity',
        quotaHint: 'Estimated from Δ local equivalent cost ÷ Δ reported used percentage (excluding external-only intervals and window resets).',
        quotaMissing: 'Install and enable the Subscription quota plugin to link ChatGPT plan percentages.',
        quotaDisconnected: 'Authorize Subscription quota below the composer first.',
        quotaNoWindows: 'No quota samples yet; samples will be captured after ChatGPT turns.',
        win5h: '5-hour window',
        win7d: 'Weekly window',
        winMin: '{count}-minute window',
        remainingPct: '{pct} left',
        resetsAt: 'Resets {date}',
        localWindowSpend: 'Local spend in window',
        inferredCapacity: 'Inferred plan capacity',
        inferredRemaining: 'Estimated remaining value',
        calibrating: 'Waiting for more quota delta samples',
        samplesSummary: '{count} clean intervals · {pct}% observed',
        ignoredExternal: ' ({count} external intervals ignored)',
        confHigh: 'High confidence',
        confMedium: 'Medium confidence',
        confLow: 'Initial estimate',
        confNone: 'Insufficient data',
        resetCalibration: 'Reset calibration',
        resetCalibrationConfirm: 'Clear accumulated ChatGPT calibration samples? Usage history stays intact.',
        dsSection: 'DeepSeek account wallet & monthly budget',
        dsUnavailable: 'DeepSeek account service is unavailable.',
        dsSignedOut: 'Not signed in to a DeepSeek account.',
        dsFailed: 'Could not read wallet balance right now.',
        dsRecharge: 'Top-up wallet',
        dsBonus: 'Bonus wallet',
        dsMonthSpend: 'This month local DeepSeek account spend',
        dsBudget: 'Monthly budget {used} / ¥{limit}',
        dsOpenUsage: 'Open DeepSeek usage page',
        dailyChart: 'Daily trend',
        noDailyData: 'No usage recorded in the selected range.',
        channelBreakdown: 'By channel',
        modelBreakdown: 'By model',
        workspaceBreakdown: 'By workspace',
        recentSessions: 'Recent sessions (top 50)',
        channelDeepseekAccount: 'DeepSeek Account',
        channelDeepseekOfficial: 'DeepSeek API',
        channelChatgpt: 'ChatGPT Subscription',
        channelOpenai: 'OpenAI API',
        channelOther: 'Other',
        colModel: 'Model',
        colChannel: 'Channel',
        colCalls: 'Calls',
        colCost: 'Cost',
        colWorkspace: 'Workspace',
        colSessions: 'Sessions',
        colSession: 'Session',
        colLastActive: 'Last active',
        unpriced: 'Unpriced',
        subagentTag: 'Subagent',
        untitledSession: 'Untitled session',
        noWorkspace: 'No workspace',
        settingsTitle: 'Pricing & calibration settings',
        rateLabel: 'USD / CNY exchange rate',
        fastLabel: 'ChatGPT Fast multiplier',
        budgetLabel: 'DeepSeek monthly budget (¥, blank to disable)',
        holidaysLabel: 'Extra holidays (YYYY-MM-DD, comma-separated)',
        saveSettings: 'Save settings',
        saved: 'Saved',
        searchModels: 'Filter models…',
        addCustomModel: 'Add custom price',
        override: 'Edit price',
        restoreDefault: 'Reset default',
        overriddenBadge: 'Custom',
        peakNowBadge: 'Peak 2× now',
        offPeakNowBadge: 'Off-peak now',
        tierBadge: 'Has >272k tier',
        modelKeyLabel: 'Model ID (or provider:model)',
        currencyLabel: 'Currency',
        peakMultLabel: 'Peak multiplier (1 = flat)',
        saveModel: 'Save price',
        cancel: 'Cancel',
        perMillion: 'per 1M tokens',
        loadError: 'Could not load usage data. Please retry.',
      },
      ja: {
        lang: 'ja',
        nav: '使用量と残量',
        title: '使用量とプラン残量',
        subtitle: '未キャッシュ入力・キャッシュ読取・キャッシュ書込・出力ごとに集計し、プラン実質上限を推定します。',
        back: '会話に戻る',
        chip: 'コスト',
        chipTitle: 'このセッションの使用量とコスト内訳を表示',
        cost: '費用',
        costHint: '公式定価で換算（キャッシュ入出力・ピーク／オフピーク料金を含む）。ChatGPT サブスクは相当額です。',
        costPartialHint: '{count} 件のリクエストは単価未設定のため、設定済み分のみ換算しています。',
        costUnpricedHint: 'これらのリクエストは単価が未設定のため換算できません。',
        costSubagentNote: '（サブエージェント別途 {cost}）',
        openBoard: '使用量ダッシュボードを開く',
        refresh: '更新',
        refreshing: '更新中…',
        loading: 'セッションログを集計中…',
        retry: '再試行',
        close: '閉じる',
        selfSession: '現在の会話',
        subagents: 'サブエージェント ({count})',
        combinedTotal: 'セッション合計',
        noSessionUsage: 'このセッションには課金対象の呼び出しがまだありません。',
        range1d: '今日',
        range7d: '7日間',
        range30d: '30日間',
        rangeAll: '全期間',
        rangeCustom: 'カスタム',
        applyRange: '適用',
        currencyBoth: '両通貨表示',
        currencyCny: '人民元 ¥',
        currencyUsd: '米ドル $',
        tabOverview: '概要と残量',
        tabModels: '経路・モデル別',
        tabSessions: 'セッション・作業領域',
        tabPricing: '単価表と設定',
        kpiCost: '換算コスト',
        kpiTokens: '合計トークン',
        kpiCacheHit: 'キャッシュ率 {rate}',
        kpiQuota: 'ChatGPT 推定容量',
        kpiDeepSeek: 'DeepSeek ウォレット残高',
        auxNote: '補助タスク（タイトル生成等）{cost} を含む',
        unpricedNote: 'ほか {tokens} tokens は単価未設定',
        input: '入力(未ヒット)',
        cacheRead: 'キャッシュ読取',
        cacheWrite: 'キャッシュ書込',
        output: '出力',
        totalTokens: '合計トークン',
        requests: 'リクエスト数',
        retriesCount: '再試行・中断 {count} 件含む',
        fastCount: 'Fast {count}',
        peakCount: 'ピーク {count}',
        offPeakCount: 'オフピーク {count}',
        quotaSection: 'ChatGPT プラン残量と実質容量の推定',
        quotaHint: 'ローカルの換算消費差 ÷ 公式使用率変化から算出（外部利用やリセット区間は自動除外）。',
        quotaMissing: 'ChatGPT 残量割合と連携するには「サブスクリプション残量」プラグインを有効にしてください。',
        quotaDisconnected: '入力欄の下から「プランの残量」のブラウザー認証を先に完了してください。',
        quotaNoWindows: 'まだサンプルがありません。ChatGPT で会話すると自動的に低頻度で取得されます。',
        win5h: '5時間枠',
        win7d: '週間枠',
        winMin: '{count}分枠',
        remainingPct: '残り {pct}',
        resetsAt: '{date} にリセット',
        localWindowSpend: 'この期間のローカル消費',
        inferredCapacity: '推定プラン実質上限',
        inferredRemaining: '推定残り相当額',
        calibrating: '使用率の変化サンプルを収集中',
        samplesSummary: '{count} 区間 · 累計観測 {pct}%',
        ignoredExternal: '（外部消費 {count} 件を除外）',
        confHigh: '信頼度: 高',
        confMedium: '信頼度: 中',
        confLow: '初期推定',
        confNone: 'データ不足',
        resetCalibration: '校正データをリセット',
        resetCalibrationConfirm: 'ChatGPT 推定用の校正サンプルを消去しますか？利用履歴は消えません。',
        dsSection: 'DeepSeek アカウント残高と月間予算',
        dsUnavailable: 'DeepSeek アカウントサービスを利用できません。',
        dsSignedOut: 'DeepSeek アカウントに未ログインです。',
        dsFailed: '残高の取得に失敗しました。しばらくして再試行してください。',
        dsRecharge: 'チャージ残高',
        dsBonus: 'ボーナス残高',
        dsMonthSpend: '今月の DeepSeek アカウント換算消費',
        dsBudget: '月間予算 {used} / ¥{limit}',
        dsOpenUsage: 'DeepSeek 公式使用量ページを開く',
        dailyChart: '日別推移',
        noDailyData: '選択期間のデータがありません。',
        channelBreakdown: '経路別内訳',
        modelBreakdown: 'モデル別内訳',
        workspaceBreakdown: 'ワークスペース別',
        recentSessions: '最近のセッション（上位50件）',
        channelDeepseekAccount: 'DeepSeek アカウント',
        channelDeepseekOfficial: 'DeepSeek API',
        channelChatgpt: 'ChatGPT サブスク',
        channelOpenai: 'OpenAI API',
        channelOther: 'その他',
        colModel: 'モデル',
        colChannel: '経路',
        colCalls: '回数',
        colCost: '換算コスト',
        colWorkspace: 'ワークスペース',
        colSessions: 'セッション数',
        colSession: 'セッション',
        colLastActive: '最終更新',
        unpriced: '未設定',
        subagentTag: 'サブ',
        untitledSession: '無題のセッション',
        noWorkspace: '作業ディレクトリなし',
        settingsTitle: '価格・校正設定',
        rateLabel: 'USD / CNY 為替レート',
        fastLabel: 'ChatGPT Fast 倍率',
        budgetLabel: 'DeepSeek 月間予算（¥、空欄で無効）',
        holidaysLabel: '追加祝日（YYYY-MM-DD、カンマ区切り）',
        saveSettings: '設定を保存',
        saved: '保存しました',
        searchModels: 'モデルを検索…',
        addCustomModel: 'カスタム単価を追加',
        override: '単価を編集',
        restoreDefault: '既定に戻す',
        overriddenBadge: 'カスタム',
        peakNowBadge: '現在ピーク 2×',
        offPeakNowBadge: '現在オフピーク',
        tierBadge: '>272k 分岐あり',
        modelKeyLabel: 'モデル ID（または provider:model）',
        currencyLabel: '通貨',
        peakMultLabel: 'ピーク倍率（1＝変動なし）',
        saveModel: '単価を保存',
        cancel: 'キャンセル',
        perMillion: '100万 tokens あたり',
        loadError: '使用量データの読み込みに失敗しました。',
      },
    }

    const css = `
.pusg{color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:1.45}.pusg *{box-sizing:border-box}
.pusg button,.pusg input,.pusg select{font:inherit;color:inherit}.pusg button{cursor:pointer}
.pusg button:disabled{opacity:.5;cursor:default}
.pusg button:focus-visible,.pusg input:focus-visible,.pusg select:focus-visible,.pusg a:focus-visible{outline:2px solid var(--dsw-alias-border-selected);outline-offset:2px}
.pusg-chip{display:inline-flex;align-items:center;gap:5px;max-inline-size:100%;min-inline-size:0;height:24px;padding:0 6px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);font-size:12px;white-space:nowrap}
.pusg-chip>span{overflow:hidden;text-overflow:ellipsis}
.pusg-chip:hover,.pusg-chip[aria-expanded=true]{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.pusg-pop{position:fixed;inset:auto;margin:0;box-sizing:border-box;overflow:auto;width:min(360px,calc(100vw - 16px));padding:14px;border:1px solid var(--dsw-alias-border-l3);border-radius:12px;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1);font-size:13px;line-height:1.45;box-shadow:0 8px 30px color-mix(in srgb,var(--dsw-alias-label-primary) 12%,transparent)}
.pusg-pop header,.pusg-row-between,.pusg-actions{display:flex;align-items:center;gap:8px}
.pusg-pop header,.pusg-row-between{justify-content:space-between}
.pusg-pop h2,.pusg-page h1,.pusg-card h3{margin:0;font-weight:600}
.pusg-pop h2{font-size:14px}
.pusg-close{font-size:17px;padding:0 6px;border:0;background:transparent;border-radius:6px}
.pusg-close:hover,.pusg-btn:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2)}
.pusg-btn{padding:5px 10px;border:1px solid var(--dsw-alias-border-l3);border-radius:8px;background:transparent;white-space:nowrap}
.pusg-btn-primary{border-color:var(--dsw-alias-state-business-primary);color:var(--dsw-alias-state-business-primary)}
.pusg-muted{color:var(--dsw-alias-label-secondary);font-size:12px}
.pusg-error{color:var(--dsw-alias-state-warn-label);font-size:12px}
.pusg-page{max-width:1120px;margin:0 auto;padding:20px 24px 48px}
.pusg-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px}
.pusg-head-title{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.pusg-page h1{font-size:20px;letter-spacing:-.3px}
.pusg-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:16px}
.pusg-seg{display:inline-flex;border:1px solid var(--dsw-alias-border-l3);border-radius:8px;overflow:hidden}
.pusg-seg button{border:0;background:transparent;padding:5px 10px;font-size:12px}
.pusg-seg button+button{border-left:1px solid var(--dsw-alias-border-l3)}
.pusg-seg button[aria-pressed=true]{background:var(--dsw-alias-bg-layer-2);font-weight:600;color:var(--dsw-alias-state-business-primary)}
.pusg-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:16px}
.pusg-grid-2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-bottom:16px}
.pusg-card{border:1px solid var(--dsw-alias-border-l3);border-radius:12px;padding:14px 16px;background:var(--dsw-alias-bg-layer-1);min-width:0}
.pusg-card h3{font-size:13px;margin-bottom:8px;display:flex;align-items:center;justify-content:space-between;gap:8px}
.pusg-kpi-val{font-size:20px;font-weight:600;letter-spacing:-.3px;margin:4px 0}
.pusg-tabs{display:flex;gap:4px;border-bottom:1px solid var(--dsw-alias-border-l3);margin-bottom:16px;overflow-x:auto}
.pusg-tabs button{border:0;background:transparent;padding:8px 12px;border-bottom:2px solid transparent;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.pusg-tabs button[aria-selected=true]{color:var(--dsw-alias-label-primary);border-bottom-color:var(--dsw-alias-state-business-primary);font-weight:600}
.pusg-badge{display:inline-flex;align-items:center;padding:1px 6px;border-radius:5px;font-size:11px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary)}
.pusg-badge-accent{color:var(--dsw-alias-state-business-primary);background:var(--dsw-alias-state-business-tertiary,var(--dsw-alias-bg-layer-2))}
.pusg-badge-warn{color:var(--dsw-alias-state-warn-label)}
.pusg-track{height:6px;border-radius:4px;overflow:hidden;background:var(--dsw-alias-bg-layer-2);margin:6px 0}
.pusg-track>span{display:block;height:100%;background:var(--dsw-alias-state-business-primary)}
.pusg-split{display:flex;height:6px;border-radius:4px;overflow:hidden;background:var(--dsw-alias-bg-layer-2);margin:6px 0}
.pusg-split-in{background:#5b8def}.pusg-split-cr{background:#47b881}.pusg-split-cw{background:#f0a23a}.pusg-split-out{background:#9b7bf7}
.pusg-table-wrap{overflow-x:auto}
.pusg-table{width:100%;border-collapse:collapse;font-size:12px}
.pusg-table th,.pusg-table td{padding:8px 10px;border-bottom:1px solid var(--dsw-alias-border-l3);text-align:left;vertical-align:middle}
.pusg-table th{color:var(--dsw-alias-label-secondary);font-weight:500;white-space:nowrap}
.pusg-table td.num,.pusg-table th.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.pusg-bars{display:flex;align-items:flex-end;gap:4px;height:120px;padding-top:12px;overflow-x:auto}
.pusg-bar-col{flex:1;min-width:16px;display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end}
.pusg-bar-stack{width:100%;max-width:26px;display:flex;flex-direction:column;justify-content:flex-end;border-radius:4px 4px 0 0;overflow:hidden;background:var(--dsw-alias-bg-layer-2)}
.pusg-bar-ds{background:#5b8def}.pusg-bar-gpt{background:#47b881}
.pusg-form{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;align-items:end}
.pusg-field{display:grid;gap:4px}
.pusg-field input,.pusg-field select,.pusg-search{border:1px solid var(--dsw-alias-border-l3);border-radius:8px;padding:6px 8px;background:var(--dsw-alias-bg-layer-1);min-width:0;width:100%}
.pusg-kv{display:grid;grid-template-columns:1fr auto;gap:4px 10px;font-size:12px;margin:8px 0}
.pusg-divider{border-top:1px solid var(--dsw-alias-border-l3);margin:10px 0}
.pusg-list{list-style:none;margin:8px 0;padding:0}
.pusg-list li+li{margin-top:8px;padding-top:8px;border-top:1px solid var(--dsw-alias-border-l3)}
.pusg-win{padding:10px 0;border-top:1px solid var(--dsw-alias-border-l3)}
.pusg-win:first-of-type{border-top:0;padding-top:2px}
.pusg a{color:var(--dsw-alias-state-business-primary)}
@media (max-width:960px){.pusg-kpis,.pusg-form{grid-template-columns:repeat(2,minmax(0,1fr))}.pusg-grid-2{grid-template-columns:1fr}}
@media (max-width:560px){.pusg-kpis,.pusg-form{grid-template-columns:1fr}.pusg-page{padding:14px}}
`

    async function callApi(body, signal) {
      const fetchHost = globalThis.__DSH_TRANSPORT__?.fetch ?? globalThis.fetch
      const response = await fetchHost(new URL(endpoint, document.baseURI).href, {
        method: 'POST',
        signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data?.error || 'Request failed')
      return data
    }

    function fmtNum(n) {
      return new Intl.NumberFormat('en-US').format(Math.round(n || 0))
    }

    function fmtTokens(n) {
      const v = Number(n) || 0
      if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}M`
      if (v >= 1_000) return `${(v / 1_000).toFixed(1)}k`
      return String(Math.round(v))
    }

    function fmtMoneyVal(amount, symbol) {
      const v = Number(amount) || 0
      const digits = v === 0 ? 2 : v < 0.01 ? 4 : v < 1 ? 3 : 2
      return `${symbol}${v.toFixed(digits)}`
    }

    function fmtWallet(w) {
      const amount = Number(w.balance)
      return `${w.currency === 'CNY' ? '¥' : '$'}${Number.isFinite(amount) ? amount.toFixed(2) : '—'}`
    }

    function fmtCost(cny, usd, mode = 'both') {
      if (mode === 'cny') return fmtMoneyVal(cny, '¥')
      if (mode === 'usd') return fmtMoneyVal(usd, '$')
      return `${fmtMoneyVal(cny, '¥')} / ${fmtMoneyVal(usd, '$')}`
    }

    function fmtPct(ratio) {
      if (ratio == null || !Number.isFinite(ratio)) return '—'
      return `${(ratio * 100).toFixed(1)}%`
    }

    function fmtDate(ts, lang) {
      if (!ts) return '—'
      return new Intl.DateTimeFormat(lang, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(ts)
    }

    function channelLabel(t, ch) {
      if (ch === 'deepseek-account') return t('channelDeepseekAccount')
      if (ch === 'deepseek-official') return t('channelDeepseekOfficial')
      if (ch === 'paidax-chatgpt') return t('channelChatgpt')
      if (ch === 'openai' || ch === 'openai-codex') return t('channelOpenai')
      return ch === 'other' ? t('channelOther') : ch
    }

    function windowTitle(t, seconds) {
      if (seconds === 18000) return t('win5h')
      if (seconds === 604800) return t('win7d')
      return t('winMin', { count: Math.round(seconds / 60) })
    }

    const NATIVE_SESSION_USAGE = '[data-session-stats-usage]'
    const NATIVE_TURN_USAGE = '[data-turn-usage-details]'
    const COST_ROW_ATTR = 'data-paidax-cost-row'

    function costCurrency(rows) {
      const currencies = new Set()
      for (const row of rows || []) {
        if (!row || row.matched !== true) continue
        if (row.currency === 'CNY' || row.currency === 'USD') currencies.add(row.currency)
      }
      return currencies.size === 1 ? [...currencies][0] : null
    }

    function fmtNativeCost(amounts, currency) {
      const cny = Number(amounts?.cny) || 0
      const usd = Number(amounts?.usd) || 0
      if (currency === 'USD') return fmtMoneyVal(usd, '$')
      if (currency === 'CNY') return fmtMoneyVal(cny, '¥')
      return `${fmtMoneyVal(cny, '¥')} / ${fmtMoneyVal(usd, '$')}`
    }

    function nativeCostContent(t, amounts, currency) {
      if (!amounts || !(amounts.requests > 0)) return null
      const unpriced = Math.max(0, Number(amounts.unpricedRequests) || 0)
      if (amounts.requests - unpriced <= 0) return { value: t('unpriced'), noteText: '', hint: t('costUnpricedHint') }
      return {
        value: `${fmtNativeCost(amounts, currency)}${unpriced > 0 ? '*' : ''}`,
        noteText: '',
        hint: unpriced > 0 ? t('costPartialHint', { count: unpriced }) : t('costHint'),
      }
    }

    function nativeRowAnchor(trigger) {
      for (let node = trigger; node && node !== document.body; node = node.parentElement) {
        if (node instanceof HTMLElement) {
          const name = node.style.getPropertyValue('anchor-name')
          if (name) return name
        }
      }
      return ''
    }

    /**
     * Append one localized cost row to the host-rendered usage dialogs: the
     * session `Token 用量` dialog under the composer and the per-Turn `本轮用量`
     * dialog under a settled reply. The host offers no slot inside either
     * dialog, so the row rides the native `dt`/`dd` grid through the markers
     * those dialogs publish. A host without the markers keeps the native
     * dialogs untouched.
     */
    function useNativeCostRows({ sessionId, data, t }) {
      const stateRef = useRef({ data, t })
      stateRef.current.data = data
      stateRef.current.t = t
      const syncRef = useRef(null)
      const totalsSignature = data?.found
        ? `${data.self?.totals?.requests ?? 0}:${data.self?.totals?.cny ?? 0}:${data.self?.totals?.usd ?? 0}:${data.subagents?.totals?.cny ?? 0}:${data.subagents?.totals?.usd ?? 0}`
        : ''
      const costLabel = t('cost')

      useEffect(() => {
        if (!sessionId) return
        const tracked = new Map()
        const rows = new WeakMap()
        const cache = new Map()
        const requested = new Set()
        let disposed = false

        const translate = (key, vars) => stateRef.current.t(key, vars)

        function removeRow(dl) {
          rows.delete(dl)
          for (const node of dl.querySelectorAll(`[${COST_ROW_ATTR}]`)) node.remove()
        }

        function ensureRow(dl) {
          let row = rows.get(dl)
          if (row) return row
          const dt = document.createElement('dt')
          dt.setAttribute(COST_ROW_ATTR, '')
          const dd = document.createElement('dd')
          dd.setAttribute(COST_ROW_ATTR, '')
          const value = document.createTextNode('')
          const note = document.createElement('span')
          note.style.color = 'var(--dsw-alias-label-tertiary)'
          note.style.marginInlineStart = '6px'
          const noteText = document.createTextNode('')
          note.append(noteText)
          dd.append(value, note)
          row = { dt, dd, value, note, noteText, signature: null }
          rows.set(dl, row)
          return row
        }

        // Writing identical text would still queue a childList mutation and
        // retrigger this dialog's observer forever, so each write is guarded by
        // a signature and by comparing the existing text node value.
        function paint(dl, content) {
          if (!content) { removeRow(dl); return }
          const row = ensureRow(dl)
          const label = translate('cost')
          const signature = `${label}\u0000${content.value}\u0000${content.noteText}\u0000${content.hint}`
          if (row.signature !== signature) {
            if (row.dt.textContent !== label) row.dt.textContent = label
            if (row.value.nodeValue !== content.value) row.value.nodeValue = content.value
            if (row.noteText.nodeValue !== content.noteText) row.noteText.nodeValue = content.noteText
            row.note.hidden = content.noteText === ''
            row.dd.title = content.hint
            row.signature = signature
          }
          if (dl.lastElementChild !== row.dd || row.dd.previousElementSibling !== row.dt) dl.append(row.dt, row.dd)
        }

        function subagentNoteText(amounts, currency) {
          return translate('costSubagentNote', { cost: fmtNativeCost(amounts, currency) })
        }

        function sessionContent() {
          const current = stateRef.current.data
          if (!current?.found) return null
          const content = nativeCostContent(translate, current.self?.totals, costCurrency(current.self?.byModel))
          if (!content) return null
          content.hint = translate('costHint')
          const subagents = current.subagents?.totals
          if (current.subagentCount > 0 && subagents && subagents.requests > 0) {
            content.noteText = subagentNoteText(subagents, costCurrency(current.subagents?.byModel))
          }
          return content
        }

        function shownTurn(dialog) {
          const anchor = dialog.style.getPropertyValue('position-anchor')
          const triggers = [...document.querySelectorAll('[data-turn-tail] [aria-haspopup="dialog"][aria-expanded="true"]')]
          const chosen = (anchor ? triggers.find(trigger => nativeRowAnchor(trigger) === anchor) : undefined)
            ?? (triggers.length === 1 ? triggers[0] : undefined)
          if (!chosen) return null
          const turn = Number(chosen.closest('[data-turn-tail]')?.getAttribute('data-turn-tail'))
          return Number.isSafeInteger(turn) && turn >= 0 ? turn : null
        }

        function requestTurn(turn) {
          const key = String(turn)
          if (requested.has(key)) return
          requested.add(key)
          callApi({ action: 'turnCost', sessionId, turn })
            .then(result => { if (!disposed) cache.set(turn, result?.found ? result : null) })
            .catch(() => { if (!disposed) cache.set(turn, null) })
            .then(() => {
              requested.delete(key)
              if (!disposed) syncAll()
            })
        }

        function syncDialog(dialog) {
          if (disposed || !dialog.isConnected) return
          const sessionDl = dialog.querySelector(NATIVE_SESSION_USAGE)
          if (sessionDl) { paint(sessionDl, sessionContent()); return }
          const turnDl = dialog.querySelector(NATIVE_TURN_USAGE)
          if (!turnDl) return
          const turn = shownTurn(dialog)
          if (turn === null) { removeRow(turnDl); return }
          if (!cache.has(turn)) { removeRow(turnDl); requestTurn(turn); return }
          const entry = cache.get(turn)
          paint(turnDl, entry === null ? null : nativeCostContent(translate, entry, entry.currency ?? null))
        }

        function attach(dialog) {
          const existing = tracked.get(dialog)
          if (existing) { syncDialog(dialog); return }
          const observer = new MutationObserver(() => syncDialog(dialog))
          observer.observe(dialog, { childList: true, subtree: true })
          tracked.set(dialog, observer)
          syncDialog(dialog)
        }

        function detach(dialog) {
          const observer = tracked.get(dialog)
          if (!observer) return
          observer.disconnect()
          tracked.delete(dialog)
        }

        function syncAll() {
          if (disposed) return
          for (const dialog of document.body.querySelectorAll(':scope > [role="dialog"]')) {
            if (dialog.querySelector(`${NATIVE_SESSION_USAGE},${NATIVE_TURN_USAGE}`)) attach(dialog)
          }
          for (const dialog of [...tracked.keys()]) {
            if (dialog.isConnected) syncDialog(dialog)
            else detach(dialog)
          }
        }

        syncRef.current = syncAll
        const bodyObserver = new MutationObserver(records => {
          if (disposed) return
          for (const record of records) {
            for (const node of record.addedNodes) {
              if (node.nodeType === 1 && node.getAttribute?.('role') === 'dialog') attach(node)
            }
            for (const node of record.removedNodes) {
              if (node.nodeType === 1) detach(node)
            }
          }
          syncAll()
        })
        bodyObserver.observe(document.body, { childList: true })
        syncAll()

        return () => {
          disposed = true
          syncRef.current = null
          bodyObserver.disconnect()
          for (const [dialog, observer] of tracked) {
            observer.disconnect()
            for (const dl of dialog.querySelectorAll(`${NATIVE_SESSION_USAGE},${NATIVE_TURN_USAGE}`)) removeRow(dl)
          }
          tracked.clear()
          cache.clear()
          requested.clear()
        }
      }, [sessionId, costLabel])

      useEffect(() => {
        syncRef.current?.()
      }, [totalsSignature])
    }

    function SplitBar({ totals, t }) {
      const sum = (totals.input || 0) + (totals.cacheRead || 0) + (totals.cacheWrite || 0) + (totals.output || 0)
      if (!sum) return null
      const pct = v => `${(v / sum) * 100}%`
      const title = `${t('input')}: ${fmtTokens(totals.input)} · ${t('cacheRead')}: ${fmtTokens(totals.cacheRead)} · ${t('cacheWrite')}: ${fmtTokens(totals.cacheWrite)} · ${t('output')}: ${fmtTokens(totals.output)}`
      return h('div', { className: 'pusg-split', title },
        totals.input > 0 && h('span', { className: 'pusg-split-in', style: { width: pct(totals.input) } }),
        totals.cacheRead > 0 && h('span', { className: 'pusg-split-cr', style: { width: pct(totals.cacheRead) } }),
        totals.cacheWrite > 0 && h('span', { className: 'pusg-split-cw', style: { width: pct(totals.cacheWrite) } }),
        totals.output > 0 && h('span', { className: 'pusg-split-out', style: { width: pct(totals.output) } }))
    }

    function ComposerPill({ sessionId, useProjection, useSessions, t, openDashboard }) {
      const tokenUsage = useProjection ? useProjection('tokenUsage') : undefined
      const updatedAt = useSessions ? useSessions(s => s.byId?.[sessionId]?.updatedAt ?? 0) : 0
      const signature = `${updatedAt}:${tokenUsage ? `${tokenUsage.uncachedInputTokens}:${tokenUsage.cacheReadTokens}:${tokenUsage.cacheWriteTokens}:${tokenUsage.outputTokens}` : ''}`
      const [data, setData] = useState(null)
      const [error, setError] = useState('')
      const [expanded, setExpanded] = useState(false)
      const anchor = useRef(null), panel = useRef(null)
      const id = useId()

      const refresh = useCallback(async (signal) => {
        if (!sessionId) return
        try {
          const next = await callApi({ action: 'session', sessionId }, signal)
          if (!signal?.aborted) { setData(next); setError('') }
        } catch (err) {
          if (!signal?.aborted) setError(err?.message || 'error')
        }
      }, [sessionId])

      useNativeCostRows({ sessionId, data, t })

      useEffect(() => {
        const ac = new AbortController()
        void refresh(ac.signal)
        return () => ac.abort()
      }, [refresh, signature, expanded])

      const position = useCallback(() => {
        const target = panel.current, trigger = anchor.current
        if (!target || !trigger) return
        const box = trigger.getBoundingClientRect(), vp = window.visualViewport
        const leftEdge = vp?.offsetLeft ?? 0, topEdge = vp?.offsetTop ?? 0
        const rightEdge = leftEdge + (vp?.width ?? window.innerWidth)
        const bottomEdge = topEdge + (vp?.height ?? window.innerHeight)
        const above = box.top - topEdge - 14, below = bottomEdge - box.bottom - 14
        const up = above >= 300 || above >= below
        const width = Math.min(360, Math.max(0, rightEdge - leftEdge - 16))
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
        return () => {
          window.removeEventListener('resize', position)
          window.removeEventListener('scroll', position, true)
        }
      }, [expanded, position])

      const combined = data?.combined?.totals
      const hasAny = combined && combined.requests > 0
      const hasPriced = combined && (combined.cny > 0 || combined.usd > 0 || combined.unpricedRequests < combined.requests)
      const allUsd = hasPriced && data?.combined?.byModel?.filter(m => m.matched).every(m => m.currency === 'USD')
      // The dock may render before the first session response arrives; only read
      // the totals once they exist, or the Host blanks the whole slot entry.
      const chipAmount = hasAny ? (allUsd ? fmtMoneyVal(combined.usd, '$') : fmtMoneyVal(combined.cny, '¥')) : ''
      const labelText = hasAny
        ? (hasPriced ? `${t('chip')} · ${chipAmount}` : `${t('chip')} · ${fmtTokens(combined.totalTokens)}`)
        : t('chip')

      return h('div', { className: 'pusg' },
        h('style', null, css),
        h('button', {
          type: 'button',
          className: 'pusg-chip',
          ref: anchor,
          popoverTarget: id,
          'aria-controls': id,
          'aria-expanded': expanded,
          'aria-haspopup': 'dialog',
          title: t('chipTitle'),
          onClick: position,
        },
        h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, 'aria-hidden': true },
          h('path', { d: 'M3 13V8M8 13V3M13 13V6', strokeLinecap: 'round' })),
        h('span', null, labelText),
        data?.subagentCount > 0 && h('span', { className: 'pusg-badge' }, `+${data.subagentCount}`)),
        h('div', {
          id,
          className: 'pusg-pop',
          ref: panel,
          popover: 'auto',
          role: 'dialog',
          'aria-labelledby': `${id}-title`,
          'data-window-drag-exclude': '',
          onToggle: event => setExpanded(event.currentTarget.matches(':popover-open')),
        },
        h('header', null,
          h('h2', { id: `${id}-title` }, t('title')),
          h('button', { type: 'button', className: 'pusg-close', 'aria-label': t('close'), popoverTarget: id, popoverTargetAction: 'hide' }, '×')),
        error && h('p', { className: 'pusg-error', role: 'alert' }, error),
        !hasAny && !error && h('p', { className: 'pusg-muted' }, t('noSessionUsage')),
        hasAny && h('div', null,
          h(SplitBar, { totals: combined, t }),
          h('div', { className: 'pusg-kv' },
            h('span', { className: 'pusg-muted' }, t('combinedTotal')),
            h('strong', null, fmtCost(combined.cny, combined.usd, 'both')),
            h('span', { className: 'pusg-muted' }, t('input')), h('span', null, fmtNum(combined.input)),
            h('span', { className: 'pusg-muted' }, t('cacheRead')), h('span', null, `${fmtNum(combined.cacheRead)} (${fmtPct(combined.cacheHitRate)})`),
            h('span', { className: 'pusg-muted' }, t('cacheWrite')), h('span', null, fmtNum(combined.cacheWrite)),
            h('span', { className: 'pusg-muted' }, t('output')), h('span', null, fmtNum(combined.output)),
            data.subagentCount > 0 && h(Fragment, null,
              h('span', { className: 'pusg-muted' }, t('selfSession')), h('span', null, fmtCost(data.self.totals.cny, data.self.totals.usd, 'both')),
              h('span', { className: 'pusg-muted' }, t('subagents', { count: data.subagentCount })), h('span', null, fmtCost(data.subagents.totals.cny, data.subagents.totals.usd, 'both')))),
          h('ul', { className: 'pusg-list' },
            data.combined.byModel.map(row => h('li', { key: `${row.channel}:${row.model}` },
              h('div', { className: 'pusg-row-between' },
                h('strong', null, row.label || row.model),
                h('span', null, row.matched ? fmtCost(row.cny, row.usd, 'both') : t('unpriced'))),
              h('div', { className: 'pusg-row-between pusg-muted' },
                h('span', null, `${channelLabel(t, row.channel)} · ${row.requests}×`,
                  row.fastRequests > 0 ? ` · ${t('fastCount', { count: row.fastRequests })}` : '',
                  row.peakRequests > 0 ? ` · ${t('peakCount', { count: row.peakRequests })}` : ''),
                h('span', null, fmtTokens(row.totalTokens))))))),
        h('div', { className: 'pusg-divider' }),
        h('div', { className: 'pusg-actions' },
          h('button', {
            type: 'button',
            className: 'pusg-btn pusg-btn-primary',
            popoverTarget: id,
            popoverTargetAction: 'hide',
            onClick: openDashboard,
          }, t('openBoard')),
          h('button', { type: 'button', className: 'pusg-btn', onClick: () => void refresh() }, t('refresh')))))
    }

    function DashboardPage({ t, useSessions, onBack }) {
      const sessionsById = useSessions ? useSessions(s => s.byId) : {}
      const [range, setRange] = useState('30d')
      const [customStart, setCustomStart] = useState('')
      const [customEnd, setCustomEnd] = useState('')
      const [currency, setCurrency] = useState('both')
      const [tab, setTab] = useState('overview')
      const [data, setData] = useState(null)
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState('')
      const [status, setStatus] = useState('')
      const [modelQuery, setModelQuery] = useState('')
      const [editing, setEditing] = useState(null)

      const [rateInput, setRateInput] = useState('7.2')
      const [fastInput, setFastInput] = useState('2')
      const [budgetInput, setBudgetInput] = useState('')
      const [holidaysInput, setHolidaysInput] = useState('')

      const lang = t('lang')
      const tzSeconds = -new Date().getTimezoneOffset() * 60

      const load = useCallback(async ({ refreshQuota = false, refreshBalance = false, overrideRange = range } = {}) => {
        setBusy(true)
        setError('')
        try {
          const body = {
            action: 'dashboard',
            range: overrideRange,
            refreshQuota,
            refreshBalance,
            locale: lang,
            timezoneOffsetSeconds: tzSeconds,
          }
          if (overrideRange === 'custom') {
            if (customStart) body.startAt = Date.parse(`${customStart}T00:00:00`)
            if (customEnd) body.endAt = Date.parse(`${customEnd}T23:59:59.999`)
          }
          const next = await callApi(body)
          setData(next)
          setRateInput(String(next.config.rateUsdCny))
          setFastInput(String(next.config.fastMultiplier))
          setBudgetInput(next.config.budgets?.deepseekMonthlyCny ? String(next.config.budgets.deepseekMonthlyCny) : '')
          setHolidaysInput((next.config.extraHolidays || []).join(', '))
        } catch (err) {
          setError(err?.message || t('loadError'))
        } finally {
          setBusy(false)
        }
      }, [range, customStart, customEnd, lang, tzSeconds, t])

      useEffect(() => {
        void load({ refreshQuota: true, refreshBalance: true })
      }, [])

      const selectRange = (nextRange) => {
        setRange(nextRange)
        if (nextRange !== 'custom') void load({ overrideRange: nextRange })
      }

      const saveConfig = async () => {
        setBusy(true); setStatus(''); setError('')
        try {
          const rate = Number(rateInput), fast = Number(fastInput)
          const budget = budgetInput.trim() ? Number(budgetInput.trim()) : null
          const extraHolidays = holidaysInput.split(',').map(s => s.trim()).filter(Boolean)
          await callApi({
            action: 'config',
            ...(Number.isFinite(rate) && rate > 0 ? { rateUsdCny: rate } : {}),
            ...(Number.isFinite(fast) && fast > 0 ? { fastMultiplier: fast } : {}),
            deepseekMonthlyCny: budget && budget > 0 ? budget : null,
            extraHolidays,
          })
          setStatus(t('saved'))
          await load()
        } catch (err) {
          setError(err?.message || t('loadError'))
        } finally {
          setBusy(false)
        }
      }

      const saveModelOverride = async () => {
        if (!editing) return
        setBusy(true); setError('')
        try {
          await callApi({
            action: 'config',
            setModel: {
              key: editing.key,
              override: {
                currency: editing.currency,
                input: Number(editing.input),
                cacheRead: Number(editing.cacheRead),
                cacheWrite: Number(editing.cacheWrite),
                output: Number(editing.output),
                ...(Number(editing.peakMultiplier) > 1 ? { peakMultiplier: Number(editing.peakMultiplier) } : {}),
              },
            },
          })
          setEditing(null)
          await load()
        } catch (err) {
          setError(err?.message || t('loadError'))
        } finally {
          setBusy(false)
        }
      }

      const removeOverride = async (key) => {
        setBusy(true); setError('')
        try {
          await callApi({ action: 'config', removeModel: key })
          await load()
        } catch (err) {
          setError(err?.message || t('loadError'))
        } finally {
          setBusy(false)
        }
      }

      const resetCal = async () => {
        if (!window.confirm(t('resetCalibrationConfirm'))) return
        setBusy(true); setError('')
        try {
          await callApi({ action: 'resetCalibration' })
          await load()
        } catch (err) {
          setError(err?.message || t('loadError'))
        } finally {
          setBusy(false)
        }
      }

      const summary = data?.summary
      const quota = data?.chatgptQuota
      const ds = data?.deepseekAccount
      const windows = quota?.windows ?? []
      const primaryWin = windows[0]
      const dsNormal = ds?.balance?.status === 'ready' ? ds.balance.value : []
      const dsBonus = ds?.balance?.status === 'ready' ? ds.balance.bonusWallets : []

      const filteredPricing = useMemo(() => {
        const items = data?.pricing?.items ?? []
        const q = modelQuery.trim().toLowerCase()
        return q ? items.filter(i => `${i.key} ${i.label} ${i.channel}`.toLowerCase().includes(q)) : items
      }, [data, modelQuery])

      const maxDayTotal = useMemo(() => {
        let max = 0
        for (const d of data?.byDay ?? []) if (d.cny > max) max = d.cny
        return max || 1
      }, [data])

      const confLabel = (c) => c === 'high' ? t('confHigh') : c === 'medium' ? t('confMedium') : c === 'low' ? t('confLow') : t('confNone')

      return h('div', { className: 'pusg pusg-page' },
        h('style', null, css),
        h('div', { className: 'pusg-head' },
          h('div', { className: 'pusg-head-title' },
            h('button', { type: 'button', className: 'pusg-btn', onClick: onBack }, `← ${t('back')}`),
            h('div', null, h('h1', null, t('title')), h('div', { className: 'pusg-muted' }, t('subtitle')))),
          h('button', { type: 'button', className: 'pusg-btn pusg-btn-primary', disabled: busy, onClick: () => void load({ refreshQuota: true, refreshBalance: true }) },
            busy ? t('refreshing') : t('refresh'))),

        h('div', { className: 'pusg-toolbar' },
          h('div', { className: 'pusg-seg', role: 'group' },
            [['1d', 'range1d'], ['7d', 'range7d'], ['30d', 'range30d'], ['all', 'rangeAll'], ['custom', 'rangeCustom']].map(([key, labelKey]) =>
              h('button', { key, type: 'button', 'aria-pressed': range === key, onClick: () => selectRange(key) }, t(labelKey)))),
          range === 'custom' && h(Fragment, null,
            h('input', { type: 'date', value: customStart, onChange: e => setCustomStart(e.target.value) }),
            h('input', { type: 'date', value: customEnd, onChange: e => setCustomEnd(e.target.value) }),
            h('button', { type: 'button', className: 'pusg-btn', onClick: () => void load({ overrideRange: 'custom' }) }, t('applyRange'))),
          h('div', { className: 'pusg-seg', role: 'group' },
            [['both', 'currencyBoth'], ['cny', 'currencyCny'], ['usd', 'currencyUsd']].map(([key, labelKey]) =>
              h('button', { key, type: 'button', 'aria-pressed': currency === key, onClick: () => setCurrency(key) }, t(labelKey))))),

        error && h('p', { className: 'pusg-error', role: 'alert' }, error, ' ',
          h('button', { type: 'button', className: 'pusg-btn', onClick: () => void load() }, t('retry'))),
        !data && !error && h('p', { role: 'status', className: 'pusg-muted' }, t('loading')),

        data && h(Fragment, null,
          h('div', { className: 'pusg-kpis' },
            h('section', { className: 'pusg-card' },
              h('h3', null, t('kpiCost')),
              h('div', { className: 'pusg-kpi-val' }, fmtCost(summary.cny, summary.usd, currency)),
              h('div', { className: 'pusg-muted' },
                `${t('requests')}: ${fmtNum(summary.requests)}`,
                summary.attemptRequests > 0 ? ` (${t('retriesCount', { count: summary.attemptRequests })})` : ''),
              data.auxiliary?.requests > 0 && h('div', { className: 'pusg-muted' },
                t('auxNote', { cost: fmtCost(data.auxiliary.cny, data.auxiliary.usd, currency) })),
              summary.unpricedTokens > 0 && h('div', { className: 'pusg-error' },
                t('unpricedNote', { tokens: fmtTokens(summary.unpricedTokens) }))),

            h('section', { className: 'pusg-card' },
              h('h3', null, t('kpiTokens'), h('span', { className: 'pusg-badge' }, t('kpiCacheHit', { rate: fmtPct(summary.cacheHitRate) }))),
              h('div', { className: 'pusg-kpi-val' }, fmtTokens(summary.totalTokens)),
              h(SplitBar, { totals: summary, t }),
              h('div', { className: 'pusg-muted' },
                `${t('input')} ${fmtTokens(summary.input)} · ${t('cacheRead')} ${fmtTokens(summary.cacheRead)} · ${t('cacheWrite')} ${fmtTokens(summary.cacheWrite)} · ${t('output')} ${fmtTokens(summary.output)}`)),

            h('section', { className: 'pusg-card' },
              h('h3', null, t('kpiQuota')),
              primaryWin
                ? h(Fragment, null,
                  h('div', { className: 'pusg-kpi-val' },
                    primaryWin.estimatedCapacityUsd != null
                      ? `~${fmtMoneyVal(primaryWin.estimatedCapacityUsd, '$')}`
                      : (primaryWin.remainingPercent != null ? t('remainingPct', { pct: `${primaryWin.remainingPercent.toFixed(1)}%` }) : '—')),
                  h('div', { className: 'pusg-muted' },
                    `${windowTitle(t, primaryWin.seconds)} · ${t('remainingPct', { pct: `${primaryWin.remainingPercent?.toFixed(1) ?? '—'}%` })}`))
                : h('div', { className: 'pusg-muted' }, quota?.available ? t('quotaNoWindows') : t('quotaMissing'))),

            h('section', { className: 'pusg-card' },
              h('h3', null, t('kpiDeepSeek')),
              ds?.balance?.status === 'ready'
                ? h(Fragment, null,
                  h('div', { className: 'pusg-kpi-val' },
                    [...dsNormal, ...dsBonus].map(fmtWallet).join(' + ') || '¥0.00'),
                  h('div', { className: 'pusg-muted' }, `${t('dsMonthSpend')}: ${fmtMoneyVal(ds.monthLocalCny, '¥')}`))
                : h('div', { className: 'pusg-muted' },
                  !ds?.available ? t('dsUnavailable') : ds.status === 'signed-out' ? t('dsSignedOut') : t('dsFailed')))),

          h('div', { className: 'pusg-tabs', role: 'tablist' },
            [['overview', 'tabOverview'], ['models', 'tabModels'], ['sessions', 'tabSessions'], ['pricing', 'tabPricing']].map(([key, labelKey]) =>
              h('button', { key, type: 'button', role: 'tab', 'aria-selected': tab === key, onClick: () => setTab(key) }, t(labelKey)))),

          tab === 'overview' && h(Fragment, null,
            h('div', { className: 'pusg-grid-2' },
              h('section', { className: 'pusg-card' },
                h('h3', null,
                  t('quotaSection'),
                  windows.length > 0 && h('button', { type: 'button', className: 'pusg-btn', disabled: busy, onClick: resetCal }, t('resetCalibration'))),
                h('p', { className: 'pusg-muted' }, t('quotaHint')),
                !quota?.available && h('p', { className: 'pusg-muted' }, t('quotaMissing')),
                quota?.available && quota.channel === 'ready' && !quota.connected && h('p', { className: 'pusg-muted' }, t('quotaDisconnected')),
                quota?.available && windows.length === 0 && quota.connected && h('p', { className: 'pusg-muted' }, t('quotaNoWindows')),
                windows.map(w => h('div', { key: w.seconds, className: 'pusg-win' },
                  h('div', { className: 'pusg-row-between' },
                    h('strong', null, windowTitle(t, w.seconds)),
                    h('span', { className: `pusg-badge ${w.confidence === 'high' ? 'pusg-badge-accent' : ''}` }, confLabel(w.confidence))),
                  w.remainingPercent != null && h(Fragment, null,
                    h('div', { className: 'pusg-row-between pusg-muted', style: { marginTop: 4 } },
                      h('span', null, t('remainingPct', { pct: `${w.remainingPercent.toFixed(1)}%` })),
                      h('span', null, w.resetsAt ? t('resetsAt', { date: fmtDate(w.resetsAt, lang) }) : '')),
                    h('div', { className: 'pusg-track' }, h('span', { style: { width: `${Math.max(0, Math.min(100, w.remainingPercent))}%` } }))),
                  h('div', { className: 'pusg-kv' },
                    h('span', { className: 'pusg-muted' }, t('localWindowSpend')),
                    h('span', null, `${fmtMoneyVal(w.windowLocalUsd, '$')} (${fmtTokens(w.windowLocalTokens)} tokens${w.windowFastRequests > 0 ? ` · ${t('fastCount', { count: w.windowFastRequests })}` : ''})`),
                    h('span', { className: 'pusg-muted' }, t('inferredCapacity')),
                    h('strong', null, w.estimatedCapacityUsd != null ? `${fmtMoneyVal(w.estimatedCapacityUsd, '$')} / ~${fmtTokens(w.estimatedCapacityTokens)} tokens` : t('calibrating')),
                    w.estimatedRemainingUsd != null && h(Fragment, null,
                      h('span', { className: 'pusg-muted' }, t('inferredRemaining')),
                      h('span', null, fmtMoneyVal(w.estimatedRemainingUsd, '$')))),
                  w.sampleCount > 0 && h('div', { className: 'pusg-muted' },
                    t('samplesSummary', { count: w.sampleCount, pct: w.totalObservedPercent.toFixed(1) }),
                    w.ignoredExternalIntervals > 0 ? t('ignoredExternal', { count: w.ignoredExternalIntervals }) : '')))),

              h('section', { className: 'pusg-card' },
                h('h3', null, t('dsSection'),
                  ds?.links?.usageUrl && h('a', { href: ds.links.usageUrl, target: '_blank', rel: 'noopener noreferrer', className: 'pusg-muted' }, t('dsOpenUsage'))),
                ds?.balance?.status === 'ready'
                  ? h('div', { className: 'pusg-kv' },
                    h('span', { className: 'pusg-muted' }, t('dsRecharge')),
                    h('strong', null, dsNormal.map(fmtWallet).join(', ') || '¥0.00'),
                    h('span', { className: 'pusg-muted' }, t('dsBonus')),
                    h('strong', null, dsBonus.map(fmtWallet).join(', ') || '¥0.00'),
                    h('span', { className: 'pusg-muted' }, t('dsMonthSpend')),
                    h('span', null, fmtMoneyVal(ds.monthLocalCny, '¥')))
                  : h('p', { className: 'pusg-muted' },
                    !ds?.available ? t('dsUnavailable') : ds.status === 'signed-out' ? t('dsSignedOut') : t('dsFailed')),
                ds?.budgetCny && h('div', { style: { marginTop: 10 } },
                  h('div', { className: 'pusg-row-between pusg-muted' },
                    h('span', null, t('dsBudget', { used: fmtMoneyVal(ds.monthLocalCny, '¥'), limit: ds.budgetCny })),
                    h('span', null, `${Math.min(999, Math.round((ds.monthLocalCny / ds.budgetCny) * 100))}%`)),
                  h('div', { className: 'pusg-track' },
                    h('span', { style: { width: `${Math.min(100, (ds.monthLocalCny / ds.budgetCny) * 100)}%` } }))))),

            h('section', { className: 'pusg-card' },
              h('h3', null, t('dailyChart')),
              !data.byDay.length
                ? h('p', { className: 'pusg-muted' }, t('noDailyData'))
                : h('div', { className: 'pusg-bars' },
                  data.byDay.map(d => {
                    const totalH = Math.max(4, Math.round((d.cny / maxDayTotal) * 86))
                    const dsCny = d.deepseekCny || 0
                    const dsH = d.cny > 0 ? Math.round((dsCny / d.cny) * totalH) : 0
                    const gptH = Math.max(0, totalH - dsH)
                    return h('div', {
                      key: d.date,
                      className: 'pusg-bar-col',
                      title: `${d.date}\n${fmtCost(d.cny, d.usd, currency)}\n${fmtTokens(d.tokens)} tokens · ${d.requests}×`,
                    },
                    h('div', { className: 'pusg-bar-stack', style: { height: `${totalH}px` } },
                      gptH > 0 && h('div', { className: 'pusg-bar-gpt', style: { height: `${gptH}px` } }),
                      dsH > 0 && h('div', { className: 'pusg-bar-ds', style: { height: `${dsH}px` } })),
                    h('span', { className: 'pusg-muted', style: { fontSize: 10 } }, d.date.slice(5)))
                  })))),

          tab === 'models' && h(Fragment, null,
            h('section', { className: 'pusg-card', style: { marginBottom: 16 } },
              h('h3', null, t('channelBreakdown')),
              h('div', { className: 'pusg-table-wrap' },
                h('table', { className: 'pusg-table' },
                  h('thead', null, h('tr', null,
                    h('th', null, t('colChannel')), h('th', { className: 'num' }, t('colCalls')),
                    h('th', { className: 'num' }, t('input')), h('th', { className: 'num' }, t('cacheRead')),
                    h('th', { className: 'num' }, t('cacheWrite')), h('th', { className: 'num' }, t('output')),
                    h('th', { className: 'num' }, t('colCost')))),
                  h('tbody', null, data.byChannel.map(ch => h('tr', { key: ch.channel },
                    h('td', null, channelLabel(t, ch.channel),
                      ch.fastRequests > 0 && h('span', { className: 'pusg-badge', style: { marginLeft: 6 } }, t('fastCount', { count: ch.fastRequests })),
                      ch.peakRequests > 0 && h('span', { className: 'pusg-badge', style: { marginLeft: 6 } }, t('peakCount', { count: ch.peakRequests }))),
                    h('td', { className: 'num' }, fmtNum(ch.requests)),
                    h('td', { className: 'num' }, fmtTokens(ch.input)),
                    h('td', { className: 'num' }, fmtTokens(ch.cacheRead)),
                    h('td', { className: 'num' }, fmtTokens(ch.cacheWrite)),
                    h('td', { className: 'num' }, fmtTokens(ch.output)),
                    h('td', { className: 'num' }, fmtCost(ch.cny, ch.usd, currency)))))))),

            h('section', { className: 'pusg-card' },
              h('h3', null, t('modelBreakdown')),
              h('div', { className: 'pusg-table-wrap' },
                h('table', { className: 'pusg-table' },
                  h('thead', null, h('tr', null,
                    h('th', null, t('colModel')), h('th', null, t('colChannel')), h('th', { className: 'num' }, t('colCalls')),
                    h('th', { className: 'num' }, t('input')), h('th', { className: 'num' }, t('cacheRead')),
                    h('th', { className: 'num' }, t('cacheWrite')), h('th', { className: 'num' }, t('output')),
                    h('th', { className: 'num' }, t('colCost')))),
                  h('tbody', null, data.byModel.map(m => h('tr', { key: `${m.channel}:${m.model}` },
                    h('td', null, h('strong', null, m.label || m.model),
                      m.label && m.label !== m.model && h('div', { className: 'pusg-muted' }, m.model)),
                    h('td', null, channelLabel(t, m.channel)),
                    h('td', { className: 'num' }, fmtNum(m.requests)),
                    h('td', { className: 'num' }, fmtTokens(m.input)),
                    h('td', { className: 'num' }, fmtTokens(m.cacheRead)),
                    h('td', { className: 'num' }, fmtTokens(m.cacheWrite)),
                    h('td', { className: 'num' }, fmtTokens(m.output)),
                    h('td', { className: 'num' }, m.matched ? fmtCost(m.cny, m.usd, currency) : t('unpriced'))))))))),

          tab === 'sessions' && h(Fragment, null,
            h('section', { className: 'pusg-card', style: { marginBottom: 16 } },
              h('h3', null, t('workspaceBreakdown')),
              h('div', { className: 'pusg-table-wrap' },
                h('table', { className: 'pusg-table' },
                  h('thead', null, h('tr', null,
                    h('th', null, t('colWorkspace')), h('th', { className: 'num' }, t('colSessions')),
                    h('th', { className: 'num' }, t('totalTokens')), h('th', { className: 'num' }, t('colCost')))),
                  h('tbody', null, data.byWorkspace.map(w => h('tr', { key: w.key },
                    h('td', null, w.label || t('noWorkspace')),
                    h('td', { className: 'num' }, fmtNum(w.sessions)),
                    h('td', { className: 'num' }, fmtTokens(w.totalTokens)),
                    h('td', { className: 'num' }, fmtCost(w.cny, w.usd, currency)))))))),

            h('section', { className: 'pusg-card' },
              h('h3', null, t('recentSessions')),
              h('div', { className: 'pusg-table-wrap' },
                h('table', { className: 'pusg-table' },
                  h('thead', null, h('tr', null,
                    h('th', null, t('colSession')), h('th', null, t('colModel')),
                    h('th', { className: 'num' }, t('totalTokens')), h('th', { className: 'num' }, t('colCost')),
                    h('th', { className: 'num' }, t('colLastActive')))),
                  h('tbody', null, data.recentSessions.map(s => {
                    const title = sessionsById?.[s.id]?.title || t('untitledSession')
                    return h('tr', { key: s.id },
                      h('td', null, h('strong', null, title),
                        s.origin === 'subagent' && h('span', { className: 'pusg-badge', style: { marginLeft: 6 } }, t('subagentTag')),
                        h('div', { className: 'pusg-muted' }, s.cwd || s.id.slice(0, 8))),
                      h('td', null, s.models.join(', ') || '—'),
                      h('td', { className: 'num' }, fmtTokens(s.totalTokens)),
                      h('td', { className: 'num' }, fmtCost(s.cny, s.usd, currency)),
                      h('td', { className: 'num' }, fmtDate(s.lastActivityAt, lang)))
                  })))))),

          tab === 'pricing' && h(Fragment, null,
            h('section', { className: 'pusg-card', style: { marginBottom: 16 } },
              h('h3', null, t('settingsTitle')),
              h('div', { className: 'pusg-form' },
                h('label', { className: 'pusg-field' }, h('small', { className: 'pusg-muted' }, t('rateLabel')),
                  h('input', { type: 'number', step: '0.01', min: '0.01', value: rateInput, onChange: e => setRateInput(e.target.value) })),
                h('label', { className: 'pusg-field' }, h('small', { className: 'pusg-muted' }, t('fastLabel')),
                  h('input', { type: 'number', step: '0.1', min: '0.1', value: fastInput, onChange: e => setFastInput(e.target.value) })),
                h('label', { className: 'pusg-field' }, h('small', { className: 'pusg-muted' }, t('budgetLabel')),
                  h('input', { type: 'number', step: '1', min: '1', value: budgetInput, onChange: e => setBudgetInput(e.target.value) })),
                h('label', { className: 'pusg-field' }, h('small', { className: 'pusg-muted' }, t('holidaysLabel')),
                  h('input', { type: 'text', value: holidaysInput, placeholder: '2026-12-31', onChange: e => setHolidaysInput(e.target.value) }))),
              h('div', { className: 'pusg-actions', style: { marginTop: 10 } },
                h('button', { type: 'button', className: 'pusg-btn pusg-btn-primary', disabled: busy, onClick: saveConfig }, t('saveSettings')),
                status && h('span', { className: 'pusg-muted', role: 'status' }, status))),

            editing && h('section', { className: 'pusg-card', style: { marginBottom: 16 } },
              h('h3', null, editing.creating ? t('addCustomModel') : `${t('override')}: ${editing.key}`),
              h('div', { className: 'pusg-form' },
                editing.creating && h('label', { className: 'pusg-field' }, h('small', { className: 'pusg-muted' }, t('modelKeyLabel')),
                  h('input', { type: 'text', value: editing.key, onChange: e => setEditing({ ...editing, key: e.target.value }) })),
                h('label', { className: 'pusg-field' }, h('small', { className: 'pusg-muted' }, t('currencyLabel')),
                  h('select', { value: editing.currency, onChange: e => setEditing({ ...editing, currency: e.target.value }) },
                    h('option', { value: 'CNY' }, 'CNY ¥'), h('option', { value: 'USD' }, 'USD $'))),
                h('label', { className: 'pusg-field' }, h('small', { className: 'pusg-muted' }, `${t('input')} (${t('perMillion')})`),
                  h('input', { type: 'number', step: '0.001', min: '0', value: editing.input, onChange: e => setEditing({ ...editing, input: e.target.value }) })),
                h('label', { className: 'pusg-field' }, h('small', { className: 'pusg-muted' }, `${t('cacheRead')} (${t('perMillion')})`),
                  h('input', { type: 'number', step: '0.001', min: '0', value: editing.cacheRead, onChange: e => setEditing({ ...editing, cacheRead: e.target.value }) })),
                h('label', { className: 'pusg-field' }, h('small', { className: 'pusg-muted' }, `${t('cacheWrite')} (${t('perMillion')})`),
                  h('input', { type: 'number', step: '0.001', min: '0', value: editing.cacheWrite, onChange: e => setEditing({ ...editing, cacheWrite: e.target.value }) })),
                h('label', { className: 'pusg-field' }, h('small', { className: 'pusg-muted' }, `${t('output')} (${t('perMillion')})`),
                  h('input', { type: 'number', step: '0.001', min: '0', value: editing.output, onChange: e => setEditing({ ...editing, output: e.target.value }) })),
                h('label', { className: 'pusg-field' }, h('small', { className: 'pusg-muted' }, t('peakMultLabel')),
                  h('input', { type: 'number', step: '0.1', min: '1', value: editing.peakMultiplier, onChange: e => setEditing({ ...editing, peakMultiplier: e.target.value }) }))),
              h('div', { className: 'pusg-actions', style: { marginTop: 10 } },
                h('button', { type: 'button', className: 'pusg-btn pusg-btn-primary', disabled: busy || !editing.key.trim(), onClick: saveModelOverride }, t('saveModel')),
                h('button', { type: 'button', className: 'pusg-btn', onClick: () => setEditing(null) }, t('cancel')))),

            h('section', { className: 'pusg-card' },
              h('div', { className: 'pusg-row-between', style: { marginBottom: 10, gap: 10 } },
                h('input', { type: 'search', className: 'pusg-search', placeholder: t('searchModels'), value: modelQuery, onChange: e => setModelQuery(e.target.value), style: { maxWidth: 280 } }),
                h('button', {
                  type: 'button',
                  className: 'pusg-btn',
                  onClick: () => setEditing({ creating: true, key: '', currency: 'USD', input: '1', cacheRead: '0.1', cacheWrite: '1', output: '5', peakMultiplier: '1' }),
                }, `+ ${t('addCustomModel')}`)),
              h('div', { className: 'pusg-table-wrap' },
                h('table', { className: 'pusg-table' },
                  h('thead', null, h('tr', null,
                    h('th', null, t('colModel')), h('th', { className: 'num' }, t('input')),
                    h('th', { className: 'num' }, t('cacheRead')), h('th', { className: 'num' }, t('cacheWrite')),
                    h('th', { className: 'num' }, t('output')), h('th', null, ''))),
                  h('tbody', null, filteredPricing.map(item => {
                    const sym = item.currency === 'CNY' ? '¥' : '$'
                    return h('tr', { key: item.key },
                      h('td', null, h('strong', null, item.label),
                        item.overridden && h('span', { className: 'pusg-badge pusg-badge-accent', style: { marginLeft: 6 } }, t('overriddenBadge')),
                        item.supportsPeak && h('span', { className: 'pusg-badge', style: { marginLeft: 6 } }, item.currentPeak ? t('peakNowBadge') : t('offPeakNowBadge')),
                        item.tiers?.length > 0 && h('span', { className: 'pusg-badge', style: { marginLeft: 6 } }, t('tierBadge'))),
                      h('td', { className: 'num' }, `${sym}${item.active.input}`),
                      h('td', { className: 'num' }, `${sym}${item.active.cacheRead}`),
                      h('td', { className: 'num' }, `${sym}${item.active.cacheWrite}`),
                      h('td', { className: 'num' }, `${sym}${item.active.output}`),
                      h('td', { className: 'num' },
                        h('button', {
                          type: 'button',
                          className: 'pusg-btn',
                          onClick: () => setEditing({
                            creating: false,
                            key: item.key,
                            currency: item.currency,
                            input: String(item.active.input),
                            cacheRead: String(item.active.cacheRead),
                            cacheWrite: String(item.active.cacheWrite),
                            output: String(item.active.output),
                            peakMultiplier: item.supportsPeak ? '2' : '1',
                          }),
                        }, t('override')),
                        item.overridden && h('button', {
                          type: 'button',
                          className: 'pusg-btn',
                          style: { marginLeft: 6 },
                          onClick: () => void removeOverride(item.key),
                        }, t('restoreDefault'))))
                  }))))))))
    }

    function Icon({ size }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.65, 'aria-hidden': true },
        h('rect', { x: 4, y: 4, width: 16, height: 16, rx: 3 }),
        h('path', { d: 'M8.5 16v-4M12 16V8M15.5 16v-2.5', strokeLinecap: 'round' }))
    }

    function SettingsLink({ close, openDashboard }) {
      useEffect(() => {
        close?.()
        openDashboard()
      }, [close, openDashboard])
      return null
    }

    return {
      inject: ['slots', 'locale', 'layout'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(ns, dictionaries))
        const t = ctx.locale.bind(ns)
        const openDashboard = () => ctx.layout.selectPanel(panelId)
        const closeDashboard = () => ctx.layout.selectPanel(null)

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: panelId,
          locale: ns,
          inject: () => ({ onBack: closeDashboard }),
        }, DashboardPage))

        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: panelId,
          order: 20,
          label: () => t('nav'),
          locale: ns,
        }, Icon))

        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: panelId,
          order: 18,
          label: () => t('nav'),
          locale: ns,
          inject: () => ({ openDashboard }),
        }, SettingsLink))

        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: ns,
          order: 2.5,
          locale: ns,
          inject: () => ({ openDashboard }),
        }, ComposerPill))
      },
    }
  },
})
