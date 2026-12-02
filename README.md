# paidax 的 DeepSeek Harness 插件

面向 `0.2.3-alpha.2` 的四个独立 profile bundle。没有 Pi 运行时、共享总开关、Prompt Manager 或自定义子代理。每个包可单独安装和移除。

## 打包、安装

```sh
npm run pack:plugins
```

产生 `artifacts/paidax-dsh-{chatgpt,discuss,todo,reader}-0.1.0.tgz`。首次启动 Desktop 以创建 profile。可以在插件页按本地包路径安装并启用；也可以在 Desktop **完全退出后**用该安装提供的 `dsh` 命令逐包添加（不是另装的 npm 版 `dsh`）：

```sh
for pkg in "$PWD"/artifacts/*.tgz; do
  dsh plugin --profile desktop add "$pkg" || break
done
```

如果当前 Linux 安装没有提供 `dsh` 命令，请用插件页。pnpm 如提示第三方依赖的构建脚本，需要你自行审核，插件不代为授权。不要将这些命令指向尚未初始化的桌面 profile。若当前 AppImage 不是上述 Harness 版本，请先确认版本兼容。

| 包 | 使用 |
| --- | --- |
| `@paidax/dsh-discuss` | 输入 `/discuss <任务>`，可带附件。它把任务和一次性讨论要求作为一条普通用户消息入队；要求先查代码、用 `ask_user_question` 逐题等待。后续消息不再自动添加指令。原生 `/plan` 保持不变。 |
| `@paidax/dsh-todo` | 不替换 `todo_write`。`todo_read` 按本 Agent 会话读取最近一次原生日志中的整份清单；新回合原生面板收起时，由插件面板补位，不重复显示。写空列表会清空，多个进行中项不变。无提醒、无额外消息。 |
| `@paidax/dsh-reader` | 安装后到网页访问设置，将**抓取**提供方切换为 **HTTP → Jina Reader (404/504)**，搜索选择不动。先由 Harness 的 HTTP 抓取器读取 URL，只有 HTTP 404/504 才尝试匿名 Reader。结果注明回退来源；不转交认证头、片段、带查询参数的地址、内网/本地地址或非默认端口。取消、鉴权错误和策略拒绝不转发；Reader 本身失败不触发更多回退。卸载前把抓取提供方切回 HTTP。 |
| `@paidax/dsh-chatgpt` | **设置 → 模型 → ChatGPT 订阅**，重新登录一次，选 `paidax-chatgpt` 来源的模型。原生 `openai` 仍用于 API key。插件卡片可刷新模型、按模型启停 Fast 或断开本地授权。Fast 开启时才发送 `service_tier: priority`；不保证账号获准优先处理。 |

### 从内置订阅切换

升级前取消旧订阅模型的默认选择，在配置中移除旧的 `providers.openai.auth: chatgpt` 订阅专用条目；不要删除另外配置的 API key。新插件使用独立的授权和设备 ID，不读取旧凭据，不迁移 session，不把订阅错误回退到 API key。手动为旧会话切换模型。首次 OAuth 需要可访问回环回调的本机浏览器；也支持把最终回调地址粘贴到插件卡片，不要将其发到对话中。

## 本地验证

Node 24.22.3；使用已经构建的 Harness 工作树提供开发依赖，链接只写本插件项目的 `node_modules/`：

```sh
node scripts/link-dev.js ../deepseek-harness
npm test
npm run pack:plugins
```

`tests/bundles.e2e.ts` 使用 Harness 的正式 Web 组合和 Chromium，需在**独立的测试 checkout** 中作为 `apps/web/tests/paidax-bundles.e2e.ts` 运行（相对 import 指向其测试脚手架）。通过 `PAIDAX_PLUGIN_ROOT` 指向含 `chatgpt`、`discuss`、`todo`、`reader` 的目录；运行 `vitest run --config vitest.web.config.ts apps/web/tests/paidax-bundles.e2e.ts`。测试模拟 OpenAI 的令牌交换、模型列表和 Responses 流；本地使用真实 OAuth 回环回调、Chromium、插件卸载/重载和 Agent 循环。两次 `/discuss` 调用分别执行原生 `todo_write` 和跨轮 `todo_read`，不访问个人账号。登录会向 OpenAI 提供插件自己生成的稳定设备标识；不复用旧 Fork 的标识。
