# 架构与工程链路

## 总览

GPTChat 由三部分组成：

1. **宿主插件**（`index.js` + `src/*`）：在 `/webchat` 下托管前端产物，代理 DeepSeek 请求，提供导入、搜索、官网同步与 Python 沙箱接口。
2. **浏览器壳**（`client.js`）：在 DSH 左侧面板注册入口、iframe 和会话右键导入，并补齐麦克风、头像、缩放与窗口拖动。
3. **上游前端**（`webview/dist` + 集成补丁）：官方 chat-demo 的构建产物；所有前端改动都收敛在 `webview/patches/0001-dsh-integration.patch`。

浏览器只访问同源 `/webchat/*`，不持有 DeepSeek 凭据。网页版使用上游 IndexedDB，与 DSH 会话互不干涉。

## 组件

| 层 | 文件 | 职责 |
|---|---|---|
| 宿主入口 | `index.js` | 注册 `/webchat` 前缀路由（必须用 `handler`，`resource` 只接 GET/HEAD） |
| HTTP 面 | `src/webview.js` | 静态产物、自检、Messages/Files/TTS/ASR 转发、搜索、导入、官网同步、Python 接口 |
| 协议约定 | `src/protocol.js` | 端点根、令牌头、路径越界判断；纯函数，有测试 |
| 模型白名单 | `src/models.js` | 只接受 DeepSeek 官方模型，兼容旧路由前缀 |
| 导入解析 | `src/dsh-import.js` | 只读解析 DSH 会话日志 → chat-demo 会话；暂存与确认；有测试 |
| 联网搜索 | `src/web-search.js` | 宿主侧独立搜索请求、结果去重与截断、错误文案 |
| 官网同步 | `src/web-sync-store.js` | 官网登录态、历史/会话/附件读取；只读，不写官网 |
| 官网动作 | `src/web-sync-actions.js` | 设置页与自动同步共用的登录、账号、导出动作 |
| 官网登录 | `src/web-login-browser.js` | 系统 Chrome/Edge 打开官网登录页，经 CDP 取回登录态 |
| 运行时准备 | `src/python-runtime.js` | 下载、校验、解包受管 CPython 与科学库 |
| 隔离 | `src/python-isolation.js`、`src/python-appcontainer.py` | Seatbelt 配置与 Windows AppContainer 启动器 |
| 计算执行 | `src/sandbox.js` | 代码执行、超时/取消/输出上限、并发限制 |
| 界面壳 | `client.js` | 左侧面板、iframe、导入菜单、麦克风/头像桥、缩放、窗口拖动 |
| 前端产物 | `webview/dist` | chat-demo v0.1.4 构建产物，随仓库分发 |
| 上游补丁 | `webview/patches/0001-dsh-integration.patch` | 对 chat-demo 的全部改动（含 DSUI、提示词、分段出图、额度浮层） |
| 构建 | `scripts/build-webview.mjs` | 固定上游、应用补丁、构建并同步 `webview/dist` |
| 冒烟 | `scripts/smoke-webview.mjs` | 用无头 Chrome 的 CDP 真点一次界面并截图 |

上游基准：`cdf9617c5f265d58e0e1805635b2c10a3d41284d`（chat-demo v0.1.4，MIT）。

## 路由一览

| 路由 | 方法 | 作用 |
|---|---|---|
| `/webchat`、`/webchat/` | GET/HEAD | 入口页；注入占位 Key 与本次运行的沙箱标记 |
| `/webchat/brand-mark.svg` | GET | 品牌字标 |
| `/webchat/static/*` | GET/HEAD | 构建产物；解析后必须落在 `webview/dist` 内 |
| `/webchat/models` | GET | 给上游前端做入口校验的占位模型列表 |
| `/webchat/anthropic/v1/messages` | POST | Messages 转发，SSE 透传 |
| `/webchat/anthropic/v1/files*` | 任意 | 附件上传转发到官方 Files API 根路径 |
| `/webchat/v1/tools/asr`、`/tts` | POST | 语音识别与朗读转发 |
| `/webchat/api/search` | POST | 宿主侧联网搜索 |
| `/webchat/api/self-test` | GET | 入口页、静态资源、一次真实生成 |
| `/webchat/api/import/stage`、`pending`、`ack` | POST/GET | DSH 会话导入的暂存、查询与确认 |
| `/webchat/api/web-sync/action`、`archive`、`file` | POST/GET | 官网登录态、历史读取、附件下载 |
| `/webchat/api/sandbox/status`、`setup`、`exec` | GET/POST | Python 环境状态、准备与执行 |

插件路由不在 DSH 的 `/api` 信任栅栏内，因此每个请求先做 Host/Origin 与浏览器认证校验；桌面 App 自身的 `dsh-app://app` 窗口直接放行。沙箱接口额外要求入口页注入的运行标记（`x-dsh-gptchat-runtime`），并独立要求 DSH Connection 认证。

## 请求与凭据

### 凭据解析

`resolveUpstreamAuth` 按宿主能力选择授权接口：

- 新宿主使用 `deepseekAuth.authorize()`，固定官方目的地，按 `auto` 与 `deepseek-account` 路由规则选择凭据。服务存在但无授权或报错时，不回读旧凭据。
- 无统一授权服务的旧宿主先使用 `deepseekAccount.resolveToken()` → `x-dsh-auth-token`；无账户令牌时，按模型设置的 `apiKeyEnv` 取 `credentials.resolve()`，再回退对应环境变量 → `x-api-key`。
- 没有可用授权时返回 401，提示登录账户或配置 API Key。

附件与语音转发在 API Key 路径下额外带 `Authorization: Bearer <key>`，语音请求不使用浏览器占位 Authorization 覆盖宿主凭据。

### Messages

- 只转发到官方 `https://api.deepseek.com/anthropic/v1/messages`；旧网关配置不再生效。
- 模型先经 `officialModel` 白名单：`deepseek-flash`、`deepseek-v4-pro`；旧标识 `deepseek-chat`、`deepseek-reasoner`、`deepseek-v4-flash` 等映射到 `deepseek-flash`；其他模型返回 400。
- 请求体原样转发；只有模型被规范化时才重写 JSON。
- 透传浏览器的 `anthropic-beta`（附件上传需要），SSE 直接流式回传。
- 下游关闭时中止上游 fetch，避免继续计费或占用连接。

### 附件

- 目标固定为官方 Files API 根路径 `/files`，支持 100MiB 上传。
- multipart 请求体以流式转发，不整包读入内存。
- `anthropic-beta` 优先沿用浏览器值，缺省用 `files-api-2025-04-14`。

### 语音与搜索

- TTS/ASR 走 `/webchat/v1/tools/*`，宿主换好凭据后转发；浏览器不接触凭据。
- 联网搜索由宿主发一次独立的 Messages 请求：服务端工具 `web_search_20250305`、关闭思考，只把标题、链接、摘要回给前端。搜索工具本身不计费（2026-11-18 起），结果按模型 token 计费。

## 模型与系统提示词

- 前端新请求默认使用 `deepseek-flash`；宿主兼容旧的 `deepseek-v4-pro` 会话。
- 设置的「系统提示词」显示并允许编辑：基础身份、答题风格、交互视图、分段出图、精修、Python、搜索。各项可单独编辑和恢复默认，本机保存，后续请求读取新值。
- `composeChatSystemPrompt` 在普通聊天中始终拼接公式排版规则和答题风格。开启交互视图且本次请求允许内联图形时才追加 Intelligent UI 优先策略，并按路径选择普通绘图或分段规划指令。关闭后仍保留适用的搜索、Python 与自定义指令。

## 长文档与 32k 降级

- 官方 API 对带服务端工具（`deepseek_web_search`、`deepseek_read_url`）或 `safety_check` 的请求限制输入 32k tokens；客户端自定义工具不受限，可用满 1M。
- 插件不发送 `safety_check`，也不声明读链接工具；只在联网搜索开启时声明客户端搜索工具。历史里的读链接结果块在不声明工具时照常回传。
- 搜索本身也做成客户端工具：宿主 `/webchat/api/search` 单独发请求，主对话请求因此只有自定义工具，可用满 1M。
- 联网搜索开启时命中 400 `user input too long ... max 32768`：
  1. 去掉扩展字段，用普通模式带完整附件/历史重发；
  2. 回答完成后单独发一个小标题请求（提问 + 文件名 + 粘贴原文截断 + 主回复摘要）。
- 普通短消息不主动降级。
- 服务端硬限制仍然存在：20 个文档引用、每个请求 600 张图片、图片总量 200MiB、8MiB 文档文字、1M 上下文。
- 附件额度按请求实际引用计算：草稿附件计入下一次请求；历史附件只统计实际进入上下文完整轮次的 `serverId`。图片和文档分别计数；导入的文档卡片没有原件/`serverId` 时不占文档额度。
- 图片总量按服务端实际接收的上传文件字节数预检；原图被客户端缩放时不能用原图 `size`，旧记录未知时交给服务端判定。Files 回包兼容 `bytes`、`size_bytes`，两者都缺失时用表单内 `File.size`。
- 补传完成后按最终请求内容再做一次文档/图片/总量校验。
- 文件分类优先信 MIME；`application/octet-stream` 或空类型按扩展名回退，`.jpg` / `.jfif` 等图片不能误判成文档。

## 本地 Python 计算

- 运行时固定为 CPython 3.13.18（release `20261201`），支持 Apple Silicon macOS（arm64）与 Windows 10/11（x64 / ARM64）。运行时压缩包与每个 wheel 都校验 SHA-256。
- 安装目录：`$DSH_HOME/dsh-gptchat/runtime/py-<version>-<release>-<platform>-<arch>-r2`。下载与解包在临时目录完成，科学库通过系统沙箱中的计算自检后才切换到正式目录。
- macOS 用 Seatbelt：默认拒绝，禁止网络，只允许执行受管 Python、读取运行时/临时目录/系统库、写入本次临时目录。
- Windows 用不授予网络能力的 AppContainer 启动 Python，只授予运行时读取执行权限和本次工作目录修改权限；Job Object 限制内存与进程数，宿主终止启动器后结束计算进程。
- 每次计算创建独立临时目录，并限制运行时间与输出：默认 8s、上限 15s；代码上限 64KiB；输出上限 16KiB；最多 2 个并发。macOS 在 Python 启动器里设置 `RLIMIT_CPU`/`RLIMIT_FSIZE`/`RLIMIT_NOFILE`；Windows 由 Job Object 限制单进程与约 1GiB 作业内存，并在超时或取消时终止作业。
- 本地计算接口独立要求 DSH Connection 认证和页面运行标记。模型工具只在前端开关开启且隔离环境就绪时加入请求。
- 同一条回复的每一轮都带同样的工具声明：上游只解析已声明工具的调用，未声明的会以 DSML 原文作为正文返回。达到调用上限（`MAX_TOOL_ROUNDS`，100）后不再执行，把调用标记为未执行并结束回复。
- 隔离自检失败时接口返回未就绪，宿主拒绝执行；不会回退到系统 Python。

## 分段出图

- 触发条件：开启深度思考和交互视图，本次请求允许内联图形，浏览器支持 Web Locks，非前缀续写，且题目同时命中文字解答和明确配图要求。纯画图请求不进入分段。判定使用本地规则，不额外请求模型。
- 文字阶段先完成并保存正文，再按交接清单发起一次自动出图。插图使用清单中的稳定 ID；渲染失败或输出超出预算后可原位重试，已成功交付的组件保持原样。
- 出图请求使用同一模型，带绘图规范、原题、最终解答与结构化图规；不声明搜索、Python 或标题生成，出图阶段默认关闭思考（`effort: 'off'`）；重试优先沿用该回复保存的 `effort`，缺失时使用 `off`。
- 自动出图与手动重试持有同源会话的 Web Lock，最后一次保存完成后释放。其他面板打开会话只读历史；若仍在出图，等锁释放后读取最新状态。缺少 Web Locks 的客户端沿用单请求流程。
- 只有同时收到 `end_turn` 与 `message_stop`、且正文与图规齐备，才进入「待出图」；派发前同步复核会话、回复、生成轮次、阶段、尝试编号与停止信号。
- 停止先撤销写入权再中断传输；旧尝试的 SSE、渲染回调与 `finally` 不能改写新尝试。切换会话只改变显示位置，重生成或删除撤销旧生成的写入权。
- 第二阶段预算由 `progressiveVisual.ts` 的 `VISUAL_BUDGET` 控制，最多 4 项，每项 32,768 字节，生成上限 8,192 tokens，总超时 120 秒，空闲超时 45 秒。普通正文的[原生图文卡片](#原生图文卡片)有独立限制。恢复与竞态测试见 [progressive-visual.test.js](../test/progressive-visual.test.js)。

## 本轮消耗额度

- 回答操作行末尾的按钮与浮层按官网 chat 前端复刻：标题、徽标、金额、单价/用量/金额行、上下文进度环来自同一份展示数据。
- **官网同步的回答**：`history_messages` 的 `usage_breakdown` 由宿主原样转交，前端只在 `webHistory` 里保留这个可选字段；展示时按官网规则校验，结构不合法时点击提示加载失败。同步请求带上与官网一致的 `x-client-version`（当前 2.10.0）、`x-client-locale`、`x-client-timezone-offset`；官网升级后要同步更新版本号。
- **插件本地生成的回答**：API 只返回 token 用量和 `service_tier`，没有计费档位和金额。前端按官方价目表（Flash/Pro，空闲价为高峰价一半）和请求开始时间估算；高峰时段为北京时间周一至周五 9:00–12:00、14:00–18:00，排除中国法定节假日，周末（含调休上班）全天空闲。节假日来自国务院办公厅 2026、2027 年通知，按年更新。
- 本地估算没有服务端「免费」标记，因此不显示；上下文环用官方文档的 1M 上下文长度和本轮 API 用量估算，与官网服务端的累计口径存在小幅差异。
- 展示字段只用于展示：同步摘要会剔除 `usageBreakdown` 和 `usageAt`；旧 ZIP 没有该字段，导出时原样带回归档。
- 插件自己导出的 ZIP 额外保留本地回答的 `usage`、`model` 和 `usage_at`，重新导入后仍能按原来的模型、时段和 token 数显示估算；旧 ZIP 没有这些字段时照常导入。
- 打开已同步但缺少明细的旧会话时，按需读一次官网历史，只补内容能唯一对应的回答；补收在一个 IndexedDB 读写事务里读取最新会话并只补缺失项，不会把其他面板已删除或改名的旧缓存写回来，也不更新会话时间和基线。
- 浮层字体使用官网同款 Inter 子集（regular/medium/semibold，随 `webview/dist` 分发，许可证在 `webview/dist/licenses/INTER-LICENSE.txt`）；中文落到系统字体。字号、字重、行高和浅色文字色按官网浮层的计算样式取值。
- 浮层定位复用官网的 Floating UI 配置：`placement: top`、`offset(8)`、`flip/shift/size` 均 8px padding；`size` 把可用高度写进 `--dsl-floating-available-height`，面板再用它限制 `max-height`。DOM 结构也与官网一致：`position: fixed` 视口容器 + `position: absolute` wrapper，因此 DSH 面板的 CSS zoom（`html.style.zoom`）由 Floating UI 按 offsetParent 的缩放一起计算，80%/125% 下浮层仍贴着触发按钮并留在视口内。
- 宿主改完 `html.style.zoom` 会立即向 iframe 派发 `chat-in-dsh:zoom`；浮层收到后重新计算，并先把坐标直接写到 wrapper 的 DOM 上再同步 React 状态。没有宿主事件时用 `documentElement` 的 style MutationObserver 兜底。
- 浮层外层容器声明 `container-type: inline-size`，面板宽度上限用 `100cqw - 16px`；窄面板放大后靠容器查询宽度守住右边缘。

## 官网同步

- 用户在 **设置 → 实验性功能** 主动登录官网；登录通过系统 Chrome/Edge 打开官网登录页，经 CDP 读取 `userToken` 与 cookies，存入 `$DSH_HOME/chat-in-dsh/web-token.json`。
- 同步只读：读取会话列表、会话消息与附件下载，不向官网写聊天、不修改网页历史。
- 请求带官网客户端版本、语言与时区头；官网升级后要同步更新 `WEB_CLIENT_VERSION`。
- 附件下载经宿主 `/webchat/api/web-sync/file` 转发；401/403 提示重新登录，404 提示链接失效，返回 HTML 视为异常。
- 官网导出 ZIP 存在 `$DSH_HOME/chat-in-dsh/web-export-*.zip`；导出包与当前账号绑定，换账号后拒绝读取。
- 同步中断由 `syncState.ts` 的恢复逻辑处理：保留已关联且已在本地删除的会话，包括删除标记尚未写入的情况。

## 导入

- 新宿主优先通过 `sessionQuery.readSession()` 读取逻辑日志，覆盖 JSONL / SQLite 与当前运行中的会话；查询失败不回读可能过时的文件。无查询服务时沿用 v4 JSONL 文件读取。

- 左侧面板由 `slots` 和 `layout` 注册。会话导入优先接入 `contextMenus`；旧宿主在 `sidebar.workspaces.session.menu.item` 渲染宿主自带的菜单按钮。两个入口共用同一次暂存请求，菜单服务就绪或卸载时切换注册。
- 每次主动导入一个 `importId`；回执先 pending，会话保存成功后 done；ACK 按 `importId` 精确匹配，旧/无标识确认不能删新暂存。
- 已有本地会话时只做前缀更新/追加，本地续聊、分支、标题、置顶优先保留；ZIP 导出/回导保留消息原始 ID，以便之后继续从 DSH 导入。
- 保存失败：连接失效先重开连接并补存一次；手动「重试」先丢弃失效句柄；未打开会话改名失败进入待重试队列。
- ZIP 导入/导出/清空与待导入共用 Web Locks，防止多个同源面板同时提交暂存。
- 手动 ZIP 导入沿用上游 v0.1.4 的覆盖语义，并采用其导入进度与图片附件随会话导入；设置页保留本插件的错误分类与关闭后结果可见等行为。

## 存储

- 主数据库：chat-demo IndexedDB，**保持 v11**，不要无必要升级。
- 导入回执：独立数据库 `chat-demo-import-receipts`，避免主库升级阻塞多个面板。
- 导入暂存：`DSH_HOME` 下的待导入文件，按 `importId` 管理。
- 官网登录态与导出包：`$DSH_HOME/chat-in-dsh/`。
- Python 运行时：`$DSH_HOME/dsh-gptchat/runtime/`。

## 桌面壳

- 新宿主 `/webchat` 路由显式要求认证，使用 WebServer 传入的所有者 Peer；直接调用时走 `connection.admit()`，旧版继续走 `requestRejection()`。Python 同时要求同源页面运行标记。

- 一个入口：`main` 与 `sidebar.panellist` 用同一个 key 注册左侧面板；iframe 指向 `/webchat/`。
- 会话右键菜单：新版 `contextMenus`，旧版 `sidebar.workspaces.session.menu.item`；同一时刻只保留一个入口。
- 麦克风：DSH 桌面的麦克风权限只授予主框架，录音在宿主主框架完成，iframe 通过同源 `window.top.__dshPanelMic` 取流；面板自身 `getUserMedia` 作为回退。
- 头像：宿主主文档按位置找到侧栏左下角头像，写入同源 `localStorage`（`dsh:user-avatar`），面板读取。
- 缩放：面板 iframe 内补齐 Ctrl+滚轮 / Ctrl+±，按档位写 `html.style.zoom` 并持久化；改完派发 `chat-in-dsh:zoom` 让额度浮层重新测量。
- 窗口拖动：在宿主主文档注册无布局占位的命中层，沿用 DSH 原生标题区高度，排除 iframe 中的按钮；拖动和双击使用系统标题栏行为，全屏或打开对话框时暂停命中。
- macOS 窗口控制：非全屏时按 `--dsh-frame-top-clearance` 避开红绿灯；全屏时按 `--dsh-frame-leading-clearance` 避开 DSH 左上侧栏/新会话按钮。

## 前端构建与 DSUI

- `scripts/build-webview.mjs` 固定上游提交，检查 vendor HEAD，应用集成补丁，按锁定依赖安装并构建，最后用临时目录整体替换 `webview/dist`。
- 脚本检查补丁能否反向应用；若不能，再检查正向应用并按需应用。检查失败会退出并保留本地改动。构建时将 KaTeX、CSS 和内嵌 WOFF2 字体打入前端资源；浏览器中的 `GenerativeUiWidget` 把这些资源传给 `buildRunnerDocument`，内联到沙箱文档，公式渲染无需联网。
- `DSUI.scene` 在同一容器中复用首次确定的投影、坐标范围和画布；带控件的 `DSUI.lab` 会在首帧前取样预留范围，复杂场景可以显式给出覆盖控件全部取值的范围。
- 交互 iframe 在首次尺寸测量后锁定高度；宿主可用宽度变化时重新测量，内部超出空间时可滚动。
- 沙箱安全基线：只开 `allow-scripts`，CSP 禁止外网连接；Runner 文档注入主题、桥接脚本并防止 `</script>` 逃逸。

### Intelligent UI 绘图接口

以下实现位于上游补丁中的 `generativeUiRunner.ts`。绘图接口说明由 `generativeUi.ts` 提供，普通回答与精修使用包含该说明的默认提示词，分段出图的第二阶段复用绘图说明。第一阶段通过原位槽位交接需要 ui 代码的图。手动补图缺少图规时，`progressiveVisual.ts` 依据问题中的树图或函数图关键词选择对应接口。

- 静态 SVG 和 DSUI 共享 `primary`、`structure`、`reference`、`highlight` 四种颜色。SVG 通过 `var(--ui-primary)` 等变量取色。DSUI 的曲线与图元可以用 `role` 设置默认颜色和线型，显式属性优先。仅取色可以用 `color`。光路等折角使用 `scene.segments` 或在曲线上设置 `smooth:false`。
- `DSUI.plot` 对函数和参数曲线按屏幕空间中点误差递归细分，最多 9 层，每条曲线最多 16,385 次求值。非有限值会断开。跳变检测有局限，已知断点应在曲线对象中传入 `breaks`，函数传 x 值，参数曲线传 t 值。端点另外通过 `points` 标记，空心点加 `open:true`。仅含参数曲线时默认等比例，可设置 `equal:false`。图下方的 `eq` 和图例的 `curves[].eq` 使用 KaTeX。
- `DSUI.diagram` 在自动布局的单根树过宽、容器窄或节点有 `eq` 时可改用 HTML 层级布局。使用唯一字符串 id、父到子的简单边，非根节点各有一个父节点。固定坐标、自定义图形叠加和复杂连线仍走 SVG。插图可用 `type:"group"` 复用子图元并平移、旋转或缩放。默认根据图形实际边界扩展视口，固定视口用 `autoFit:false`。

上游前端不能用“直接改 vendor”作为交付方式。流程固定：

```bash
cd webview/vendor/chat-demo
git add -A
git diff --cached --binary --output=../../patches/0001-dsh-integration.patch
git reset

cd ../../..
npm run build:webview
```

只改 `webview/dist` 或 `client.js` 时通常刷新页面即可；宿主 `index.js` / `src/*` 改动需要重新安装插件。

## 兼容性

- engines.dsh 与 peerDependencies 同步额外接受 0.4.0-alpha.1。其他 0.4 版本需单独验证。

- 3.0.0 候选合入了 2.0.1 的 DSH 0.3.0-rc.1 适配，保留 0.1.7-alpha.1 起的旧接口回退。[2.0.1 适配记录](plans/dsh-030-compat.md)只覆盖当时的构建。
- 新版统一授权的 `revoked` 信号覆盖完整响应读取；上游 HTTP 401 正文处理后调用 `reject()`。新服务无授权或报错时不回读旧凭据。

- DSH Go / Android WebView 可能停留在 Chromium 110 之前。上游 v0.1.4 已把 `Array.prototype.toSorted` / `toReversed` 改为不依赖 ES2023 的写法；`frontend-compat` 测试继续守住源码和构建产物。
- `engines.dsh` / 可选 peer 最低兼容 `0.1.7-alpha.1`；不能只靠降低版本号，插件必须在新旧宿主都能挂载。
- 新版宿主用 `contextMenus` 注册会话导入；旧版没有该服务时，用宿主自带的 `sidebar.workspaces.session.menu.item` 渲染同一条导入按钮。两个入口共用一次暂存请求，`contextMenus` 迟到或卸载时切换注册。
- 设置页的导入 hook 挂在 `SettingsDialog`，关闭设置不会卸载导入任务；导入中显示上游进度条，结果和错误在重新打开设置后仍可见。
- 导入错误按原因区分：归档格式/版本错误用 `BackupError.key`；`QuotaExceededError` 提示存储空间不足；`NotReadableError` 提示重新选择 ZIP；未知错误用中性重试提示。不要把具体对话内容写进错误。

## 原生图文卡片

当前 `dsh-visual` 围栏接受一份 v1 JSON 对象，必需 `v`、`id`、`kind`、`title` 和对应类型字段。每卡最多 8,192 个 UTF-8 字节，每条回答不限制原生卡片数量，跨段检查 ID 唯一性。闭合后解析，重复 ID、超限或结构错误时局部降级。精确字段校验见上游补丁的 `src/services/markdown/visualCard.ts` 和 `parse.ts`，行为示例见 [hybrid-visual.test.js](../test/hybrid-visual.test.js)。

- `matrix` 通过 `defaultId` 指向 `options` 中的默认项，切换选项可同步更新矩阵、分块、读数和说明。
- `comparison` 接受 2–4 个 `items`，每项包含标签以及说明或公式。它展示静态对照。
- `flow` 接受 2–10 层 `stages`，首层单节点，每层 1–3 个节点，多节点层前必须是单节点层。

模型可在需要解释分类或成组公式时使用 `dsh-visual` 的 `comparison` 卡片。`rows` 按行对齐同类条件与公式，公式较长时移到标签下方占整行。`grid` 在空间足够时并排呈现完整案例，窄面板自动变为单列。流程图、Markdown 表格与公式继续由各自的渲染器处理。原位卡片跟随正文单次返回。提问无需含有解说或配图关键词。纯文字与源代码请求保留格式筛选。只有现有复杂出图条件满足时，才可能发起第二阶段请求。

数学推导默认使用 `dsh-visual` 的 `flow`。每层传入标签、说明和 LaTeX 公式。前端用 KaTeX 渲染节点，独立绘制箭头。按层表达顺序、分叉和合流，窄屏把同层分支收在同一组中。这个类型随正文直接交付，历史中的 Mermaid 和明确点名 Mermaid 的请求仍走原渲染器。

## 测试

- 全部单元测试：`npm test`
- 测试分层、CI 与人工 gate：见 [testing.md](testing.md)
- 发布门槛与版本策略：见 [release.md](release.md)

### 本地标题与卡片恢复

会话列表加载后逐条读取空标题记录，在内存补全已完成的本地对话标题，不批量写回历史。新回复未收到标题时使用本地摘要。原生卡片仅尝试在末尾 ]} 的右花括号前补一个 ]，仍需通过字节、JSON、结构与 ID 校验。
