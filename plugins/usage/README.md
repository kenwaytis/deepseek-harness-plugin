# 用量与额度统计 · Usage & Plan Quota

面向 DSH `0.2.2-rc.5` 与 `0.2.3-alpha.3` 的多渠道 Token 用量统计、分桶计价与套餐真实等效额度反推插件。

## 功能概览

- **分桶精准统计**：通过宿主 `sessionPersistence` 与实时 `sessions` 扫描历史和当前会话，区分未缓存输入、缓存读取、缓存写入与输出 Token；跳过分叉继承前缀（`inheritedEventCount`）避免重复计算，计入子代理与重试/中断请求（遵循宿主 last-wins 语义）。
- **双渠道官网刊例计价**：
  - **DeepSeek（`deepseek-account` / `deepseek-official`）**：内置最新刊例（`deepseek-flash` 含旧版别名、`deepseek-v4-pro`），按北京时间工作日（排除中国法定节假日）`9:00–12:00`、`14:00–18:00` 区分峰时（2×）与谷时，缓存写按未缓存输入价计。
  - **ChatGPT（`paidax-chatgpt` / `openai`）**：同步 `@paidax/dsh-chatgpt` 模型目录单价（含 `cacheRead`、`cacheWrite` 及 `>272k` 长上下文分档 `tiers`），配合 `@paidax/dsh-chatgpt` 的非敏感 Fast 元数据按可配置倍率（默认 `2×`）核算。
  - 支持在看板中自定义单价覆盖、USD/CNY 汇率（默认 `7.2`）、Fast 倍率、DeepSeek 月度预算及额外节假日。
- **套餐实际等效额度反推与钱包余额**：
  - **ChatGPT 套餐反推**：联动 `@paidax/dsh-subscription-quota`（未安装时优雅降级），在 ChatGPT 对话回合结束且距上次快照超过 3 分钟时后台低频刷新（429 静默跳过），在同一 `resetsAt` 窗口内基于 `Δ本地等效花费 ÷ Δ已用百分比` 并剔除纯外部消耗及异常区间，推算 5 小时 / 每周窗口的等效美元上限与预计剩余等效额度。
  - **DeepSeek 账户钱包**：读取宿主 `deepseekAccount` 充值钱包与赠送钱包余额，对照本月本地折算花销和月度预算。
- **双入口界面**：
  - **全屏看板**：通过左侧栏图标或「设置 → 用量与额度」进入全屏看板（总览与额度、渠道与模型、会话与工作区、价格表与设置）。
  - **输入框下方胶囊**：在「订阅额度」旁显示当前会话累计费用（含子代理明细），点击查看分桶拆分并一键直达全屏看板。
