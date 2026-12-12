# paidax 的 DeepSeek Harness 插件

当前提供 16 个插件。每个插件的最新版均可在 DSH `0.2.2-rc.5`（Desktop 自带 Node `24.21.0`）和 `0.2.3-alpha.3` 安装，无需版本豁免。历史版本仍保留在发现页索引。含可选的 `paidax` 日常编码模式和原生 subagents 插件，没有共享总开关；每个包可单独安装和移除。

## 从发现页安装

启用 DSH 的「自定义插件索引」，打开 **插件 → 发现**，按 **DSH 版本**复制下表中的一个地址：

| DSH 版本 | 填写的索引地址 |
| --- | --- |
| `0.2.2-rc.5`（旧版） | `https://raw.githubusercontent.com/kenwaytis/deepseek-harness-plugin/main/index.json` |
| `0.2.3-alpha.3`（新版） | `git+https://github.com/kenwaytis/deepseek-harness-plugin.git` |

旧版直接读取 JSON，不要填 GitHub 仓库首页或 `.git` 地址。新版也支持上面的 JSON 直链；使用表中的 Git 地址时，会读取默认分支根目录的 `index.json`。两种地址指向同一份索引，不用重复添加。发现页按当前宿主版本筛选，无需为另一台机器修改包声明。发布时应先提交可安装的插件文件，再更新索引中的版本、提交、发布时间和 `engines.dsh`。

「发现」和「已安装插件」中的插件名称和简介都跟随 DSH 的应用语言，支持中文、英文和日语，无需单独设置。旧安装包需要更新后才有完整的三语文案。

插件均可按需选装。在发现页搜索 `subagents` 即可找到插件，也可通过本地目录或 tgz 安装。Paidax 编码模式已包含预构建入口和第三方许可证；从发现页安装时不需要 Harness 源码。

## 打包、安装

```sh
npm run pack:plugins
```

产生 `artifacts/paidax-dsh-<插件名>-<版本>.tgz`。默认在仓库根目录用 **Desktop 自带的 `dsh` CLI** 将所需的本地安装包添加到 `desktop` profile，不使用另装的 npm 版 `dsh`。首次安装前至少启动过一次 Desktop，以创建 profile；若版本与本文开头不符，请先确认兼容性。

例如只安装主题插件：

```sh
dsh plugin --profile desktop add --ignore-scripts "$PWD/artifacts/paidax-dsh-appearance-0.1.5.tgz"
```

如果 Desktop 自带的 `dsh` 不在 `PATH`，用当前安装的 CLI 完整路径替换命令开头的 `dsh`。Linux AppImage 可使用当前挂载目录下的 `resources/runtime/cli/bin/dsh`；挂载目录不是固定路径。

在 rc.5 上，用 CLI 修改 `desktop` profile 前先完全退出 Desktop，安装成功后重新启动。使用发现页则按界面提示操作。主题插件的入口是 **设置 → 通用设置 → 外观**。其他插件用同一条命令，将末尾路径换成各自的安装包即可；升级只选目标版本，不重复安装旧包。

如果没有可用的 Desktop CLI，再用 **插件 → 添加插件** 选择本地安装包。默认命令跳过依赖安装脚本；如确有插件需要运行第三方构建脚本，先自行审核。

| 包 | 使用 |
| --- | --- |
| `@paidax/dsh-agent` | 新会话选择 **Paidax**。不修改默认模式，不接管模型或账号设置，不自动安装其他插件。见下方模式说明。 |
| `@paidax/dsh-discuss` | 输入 `/discuss <任务>`，可带附件。它把任务和一次性讨论要求作为一条普通用户消息入队；要求先查代码、用 `ask_user_question` 逐题等待。后续消息不再自动添加指令。原生 `/plan` 保持不变。 |
| `@paidax/dsh-appearance` | **设置 → 通用设置 → 外观**下方分别设置「浅色主题」和「深色主题」。安装后两项都保留 DSH 默认；可分别选择 Claude Paper、Tokyo Night、浅潮紫／深潮紫，以及浅色／深色液态玻璃。液态玻璃采用柔和动态背景，并用 [Liquid Glass UI](https://liquidglass.onemorethink.dev) 的 WebGL 玻璃（MIT）强化输入卡片和发送按钮：卡片是偏通透的液态玻璃，背后的聊天内容会在边缘被折射、弯曲，边缘光跟随指针；发送按钮是宿主原生主蓝的着色玻璃，边缘不外扩光晕、按下有高光；卡片边缘不画任何线条，只靠折射、边缘光与投影；输入、快捷键和发送行为仍由 DSH 自己处理。没有 WebGL2、或系统要求减少透明度／强制色时退回 CSS 外观，并遵循系统减少动态效果设置。手动切换和「跟随系统」都应用对应配色。界面和代码高亮一起换色，不替换终端 ANSI 色板。停用插件会恢复原生配色，不改变原生外观选择。 |
| `@paidax/dsh-reader` | 安装后到网页访问设置，将**抓取**提供方切换为 **HTTP → Jina Reader (404/504)**，搜索选择不动。先由 Harness 的 HTTP 抓取器读取 URL，只有 HTTP 404/504 才尝试匿名 Reader。结果注明回退来源；不转交认证头、片段、带查询参数的地址、内网/本地地址或非默认端口。取消、鉴权错误和策略拒绝不转发；Reader 本身失败不触发更多回退。卸载前把抓取提供方切回 HTTP。 |
| `@paidax/dsh-chatgpt` | 专注 ChatGPT 订阅登录、模型发现和请求渠道。配合模型中心管理模型偏好、上下文与 Fast；无模型中心时保留紧凑账号卡片。原生 `openai` 仍用于 API key，Fast 不保证获准优先处理，并向本机用量插件暴露非敏感 Fast 标记。见 [渠道说明](plugins/chatgpt/README.md)。 |
| `@paidax/dsh-subscription-quota` | 在聊天输入框下方打开「订阅额度」，查看 ChatGPT 套餐余量和重置时间。需单独在浏览器授权，不需要 Codex CLI，不改变现有聊天渠道；可选向用量插件提供只读快照联动。见 [订阅额度说明](plugins/subscription-quota/README.md)。 |
| `@paidax/dsh-usage` | 统计全量会话与子代理的输入/缓存读/缓存写/输出 Token 与刊例费用（优先支持 DeepSeek 账户与 ChatGPT），在宿主原生会话与每轮用量浮层里各加一行费用，显示 DeepSeek 钱包余额，并联动订阅额度反推 ChatGPT 套餐实际等效额度。见 [用量统计说明](plugins/usage/README.md)。 |
| `@paidax/dsh-model-center` | **设置 → 模型**统一管理默认对话、标题模型、收藏/隐藏/排序及每模型默认强度/Fast。聊天胶囊先打开强度滑杆，再从模型名称进入列表；保留原生团队协作，Fast 按会话隔离。兼容范围与首版限制见 [模型中心说明](plugins/model-center/README.md)。 |
| `@paidax/dsh-message-actions` | 在消息下编辑、分支，或删除最后一轮。操作创建新会话，保留原会话。 |
| `@paidax/dsh-session-delete` | 永久删除 JSONL 会话及其委派的子代理历史。空闲时一键删除，有运行中任务时先确认；占用未释放则提示重试，不在后台补删。独立分叉不受影响。 |
| `@paidax/dsh-session-phosphor` | 工作区会话运行时显示蓝青点阵，等待交互时显示琥珀色慢波，完成未读时显示绿色底色；只有宿主提供独立失败状态时（例如 alpha.3），失败未读才显示玫红底色。 |
| `@paidax/dsh-source-control` | 在右侧栏打开「源代码管理」，查看当前会话所在 Git 工作树的差异、单个或批量暂存、提交和浏览历史。沿用会话沙箱权限。 |
| `@paidax/dsh-discover-batch-update` | 在官方 **插件 → 发现** 顶部添加「一键更新所有插件」。检查全部已配置索引和已安装的 npm 插件，确认一次后依次更新；只更新已安装且有更新来源的插件，不安装新插件。需已启用「自定义插件索引」及其发现页。见下方说明。 |
| `@paidax/dsh-hero-openai` | 在新对话页显示黑白 Grok 标志及 Understand the Universe，隐藏原主文案和预览版徽章；不接管输入框和发送行为。 |
| `@paidax/dsh-malformed-retry` | 在不更改服务商设置的情况下，重试 DeepSeek 账号和 API Key 路由的格式错误响应。每个步骤默认额外重试三次，重试可能产生费用；其它错误不重试。 |

### 发现页批量更新（`@paidax/dsh-discover-batch-update`）

仅在官方发现页顶部增加一个批量更新面板，即「插件 → 发现」的原有标签页，不新增标签页、不改动原页面内容。它按当前宿主版本检查所有已配置索引和已安装的 npm 插件，只更新**已安装**且来源匹配的插件：Git 来源须是同一仓库目录的更新提交，npm 来源须是未弃用的稳定版并可被当前 DSH 接受。确认一次后依次执行，单项失败会继续余下插件；结果无法确认时立即停止，避免重复提交。

不再逐个确认，也不同于单项「更新」对话框：需要批准第三方构建脚本的插件会标记为失败，请在单项更新界面处理后重新检查。已安装版本、来源或更新方式在检查后变化时，该插件本次跳过。本增强插件如自身在列表中，会排在最后；更新它可能导致该面板重新加载。

### 原生 subagents（`@paidax/dsh-subagents`）

从左侧的 **subagents** 入口打开配置页，点击卡片或列表项编辑已有的 subagent，也可以新建。每个 subagent 负责一类固定任务。配置保存在当前 DSH profile，跨工作区共享。主模型用 `list_subagent_presets` 查看职责，用 `delegate_subagent(subagent, task)` 派工。任务作为用户消息发给原生 `spawn`；系统提示词、工具清单和模型设置由已保存的配置提供，不从派工参数读取。启用时，各主预设只能向已配置的 subagent 委派任务：不再提供原生通用 spawn、fork 和工作流派发入口（含可选的 Ralph 循环），PTC 的 `run_code` 绑定同样受限。原有的子代理查看和通信工具不受影响。停用后恢复各预设原有工具，不会给 Paidax 增加通用子代理。

首次使用时创建 `commit-log`（`bash`）和 `scout`（`glob`、`grep`、`read`）。有 ChatGPT 订阅时分别选 `gpt-6.2-sol` / `gpt-6-luna` 和 `high`，否则优先用已登录账号或已配置 API 的 `deepseek-flash` / `max`，两者都没有则跟随主模型。只初始化一次，不因账号变化改写配置。通用 `bash` 不是受限 Git 工具；禁止暂存、推送等是该预设的行为要求。

### Paidax 编码模式

模式 ID 固定为 `paidax`。`read` 按文件实际内容选择读法：文本按 UTF-8 原文返回、无逐行编号，分页时提示下次 offset；PNG/JPEG/WebP/GIF 直接返回图像本身，沿用原生缩放与尺寸上限，图像读取仍要求当前模型声明图像输入。`edit(file_path, edits: [{oldText,newText}, …])` 在同一份原文上精确匹配，每项须唯一、不重叠；预检后按文件版本一次提交，失配、冲突或拒权均不写入。沿用 Desktop 差异卡片和 AGENTS.md 发现机制；图像结果在 Desktop 以通用卡片显示，暂不渲染缩略图。

Linux/macOS 使用独立 bash，Windows 使用独立 pwsh；只有显式后台才生成需跟踪的后台任务，前台超时终止。其他常用能力复用原生 `write`、jobs、提问、Skills 和网页；文件与内容检索交给 shell，不再提供 `glob`/`grep` 工具。`rg` 为可选项：Linux 用包管理器安装，Windows 11 可用 `winget install BurntSushi.ripgrep.MSVC`；未安装时模型使用系统 `grep`/`find` 或 `Select-String`/`Get-ChildItem`。网页工具仍受提供方就绪状态控制，已配置 MCP 按宿主规则生效。此模式不注册子代理、Todo、goal、定时任务、文件交付或插件管理，也不影响原生模式：模型自行决定是否规划、如何组织任务。旧会话里的 Todo 记录仍按原样显示，不再提供对应工具。停用或卸载前如需恢复旧 `paidax` 会话，应保留或重新启用同 ID 的模式。

### 模型能力

ChatGPT **0.3.4** 新增 GPT-6.3 Astra：订阅默认上下文 272,000、Codex 最大上下文参考 872,000、最大输出能力 128,000，支持 `low / medium / high / xhigh / max` 与独立 Standard/Fast。优先使用真实账户模型元数据并随模型列表缓存；个人覆盖按字段优先，其次账户目录，再次静态回退。模型中心 **0.1.10** 仍固定优先 High，保留用户偏好，并显示渠道最大输出能力与 Fast 可用性。

插件保留 `@earendil-works/pi-ai@1.6.0` 的旧 OpenAI Responses 模型快照，另带 Codex 0.177.3 的 Astra 订阅回退；两者均独立于 1.3.0 的传输依赖。旧快照更新脚本为 `node scripts/snapshot-chatgpt-catalog.js /path/to/pi-ai`，订阅回退不会被该脚本覆盖。只有账号实际发现且可见的模型才会注册；刷新采用协议版本 0.177.3，成功的空目录会移除不可用模型，网络错误保留缓存。Ultra/Persistent 等 Harness 专属模式直接过滤，音频/视频不注册。不采用公开 API 的 1,050,000 上下文作为订阅预算，也不把输出能力作为每次请求默认 cap。本地预算不改变服务端限额；旧授权、列表、Fast 和覆盖值继续保留。2026-12-12 已使用现有 Pro OAuth 验证五档 Standard 和 Low Fast。详见 [渠道说明](plugins/chatgpt/README.md) 与 [变更记录](plugins/chatgpt/CHANGELOG.md)。

### 从内置订阅切换

升级前取消旧订阅模型的默认选择，在配置中移除旧的 `providers.openai.auth: chatgpt` 订阅专用条目；不要删除另外配置的 API key。新插件使用独立的授权和设备 ID，不读取旧凭据，不迁移 session，不把订阅错误回退到 API key。手动为旧会话切换模型。首次 OAuth 需要可访问回环回调的本机浏览器；也支持把最终回调地址粘贴到插件卡片，不要将其发到对话中。

## 本地验证

让本仓库的 `node_modules/` 解析到目标版本的 Harness 和插件依赖。使用已构建的 Harness 工作树时可运行 `link-dev.js`，该脚本不修改 Harness 工作树。以 rc.5 验证时，必须使用 rc.5 的依赖，不能用 alpha.3 的包代替：

```sh
node scripts/link-dev.js ../deepseek-harness
npm test
node --expose-internals tests/bundles-host.mjs
npm run pack:plugins
```

`tests/bundles-host.mjs` 将 16 个插件装配到独立的临时 Host，验证插件激活和本地 API，不启动 Web 监听，也不触碰日常 profile。浏览器渲染需另外验证。

`npm run pack:plugins` 直接打包提交过的入口，不需要 Harness 工作树。只有修改模式源码才需要重建：`scripts/build-agent.js` 从版本匹配的 Harness 工作树（默认 `../deepseek-harness`，可设 `DSH_SOURCE`）编译复用的读窗口、权限和 diff 辅助代码；tgz 内含生成的 JS 和许可文件，安装端不依赖源码目录。修改模式源码后先在根目录运行 `node scripts/build-agent.js`，将生成的 `plugins/paidax-agent/lib/` 随源码一起提交。单独在 `plugins/paidax-agent/` 运行 `npm pack` 只打包已有构建产物，不重新编译。

`tests/agent-desktop.mjs` 对已安装 tgz 的**临时 Desktop profile**运行离线集成测试。令 `DSH_HOME` 位于系统临时目录，设置独立 `DSH_AGENTS_HOME`，用 Desktop 附带的 CLI 给该 profile 安装 Agent tgz；若安装 `plugins/` 下全部插件，运行测试时加 `--all-plugins`，同时检查 subagents 的委派工具是否生效。也可从 `web` 模板初始化独立 profile（`dsh --profile validation --from-default-profile web --dump-config`），安装到 `validation` 并设置 `PAIDAX_TEST_PROFILE=validation`。用 Desktop 附带的 Node 执行 `node --expose-internals tests/agent-desktop.mjs <打包运行时的 dsh 目录>`；设置 `DSH_PRIMARY_RUNTIME` 可覆盖有工作区依赖工具的环境，重启进程并加 `--resume` 可验证会话恢复。不要指向日常 profile。`tests/subagents-desktop.mjs --paidax` 另测真实派工、子工具白名单与停用恢复；`DSH_INSTALL_DIR` 指向运行时的 `@deepseek-ai/dsh` 包目录。

`tests/bundles.e2e.ts` 使用 Harness 的正式 Web 组合和 Chromium，需在**独立的测试 checkout** 中作为 `apps/web/tests/paidax-bundles.e2e.ts` 运行（相对 import 指向其测试脚手架）。通过 `PAIDAX_PLUGIN_ROOT` 指向 `plugins/` 目录，可用 `PAIDAX_CHROMIUM` 指定 Chromium 可执行文件；运行 `vitest run --config vitest.web.config.ts apps/web/tests/paidax-bundles.e2e.ts`。测试模拟 OpenAI 的令牌交换、模型列表和 Responses 流；本地使用真实 OAuth 回环回调、Chromium、插件卸载/重载和 Agent 循环，并检查删除按钮、源代码管理侧栏和成功/失败未读配色。两次 `/discuss` 调用检查连续回合不重复追加讨论指令，并断言模型请求的工具声明里没有 `todo_read`，不访问个人账号。登录会向 OpenAI 提供插件自己生成的稳定设备标识；不复用旧 Fork 的标识。
