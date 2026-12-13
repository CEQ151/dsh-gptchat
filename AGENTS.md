# AGENTS.md — 开发 Agent 指南

这个文件写给在本仓库里工作的 Agent 和开发者。**人类用户请看 [README.md](README.md)。**

目标是让任何 Agent 在动手前知道：这是什么、去哪里读、怎么改、哪些不能做、什么时候算完成。

## 文档地图

| 文档 | 什么时候读 |
|---|---|
| [docs/README.md](docs/README.md) | 文档索引与维护规则 |
| [跨学科调研与实施计划](docs/plans/intelligent-ui-generalization.md) | Intelligent UI 任务分派、阶段验收与交接 |
| [docs/product.md](docs/product.md) | 产品定位、能力分层、非目标、官方网页版对齐原则 |
| [docs/architecture.md](docs/architecture.md) | 路由、凭据、转发、存储、导入、同步、Python、构建链路 |
| [docs/testing.md](docs/testing.md) | 自动测试、CI、系统自检、人工 gate |
| [docs/release.md](docs/release.md) | 版本策略、发布前门槛、发布步骤 |
| [CHANGELOG.md](CHANGELOG.md) | 已发布版本的功能与修复记录 |

## 这个仓库是什么

GPTChat（npm 包 `dsh-gptchat`）是 DeepSeek Harness（DSH）左侧栏里的独立聊天插件：托管官方 [chat-demo](https://github.com/deepseek-ai/chat-demo) 的构建产物，由宿主用 DSH 已登录的 DeepSeek 凭据替浏览器转发请求。

在官方聊天体验之上，插件提供以下增强能力：

- **Intelligent UI**：回答内嵌 原生图文卡片、DSUI 图形与交互组件、SVG 示意图、HTML 视图或 Mermaid 图；具体格式与版本边界见产品文档；
- **分段出图**：开启深度思考和交互视图且符合分段条件时，先交付文字解答，再按有效图规自动请求出图；
- **本地 Python 计算**：受管 Python 3.13 与 NumPy/SciPy/SymPy/mpmath，在系统沙箱中执行；
- **本轮消耗额度**：官网同步回答显示服务端明细，本地回答按官方价目表估算；
- **官网历史同步**：用户主动登录官网后单向读取历史，不写入官网。

产品边界见 [docs/product.md](docs/product.md)；实现细节见 [docs/architecture.md](docs/architecture.md)。

## 结构

| 块 | 文件 | 作用 |
|---|---|---|
| 宿主入口 | `index.js` | 注册 `/webchat` 前缀路由（**必须用 `handler`**，`resource` 只接 GET/HEAD） |
| HTTP 面 | `src/webview.js` | 静态产物、自检、Messages/Files/TTS/ASR 转发、搜索、导入、官网同步、Python 沙箱接口 |
| 协议约定 | `src/protocol.js` | 端点根、令牌头、路径越界判断（纯函数，有测试） |
| 模型白名单 | `src/models.js` | 只接受 DeepSeek 官方模型，兼容旧路由前缀 |
| 导入解析 | `src/dsh-import.js` | 只读解析 DSH 会话日志 → chat-demo 格式；暂存与确认（纯函数，有测试） |
| 联网搜索 | `src/web-search.js` | 宿主侧独立搜索请求、结果去重与截断、错误文案 |
| 官网同步 | `src/web-sync-store.js`、`src/web-sync-actions.js`、`src/web-login-browser.js` | 官网登录态存储、历史与附件读取、登录窗口 |
| 本地计算 | `src/python-runtime.js`、`src/python-isolation.js`、`src/python-appcontainer.py`、`src/python-requirements.txt`、`src/sandbox.js` | 运行时下载校验、Seatbelt/AppContainer 隔离、执行与限额 |
| 界面壳 | `client.js` | 左侧面板、会话右键导入、麦克风/头像桥、面板缩放、窗口拖动 |
| 插件元数据 | `locale/*.json` | 面板标题与描述文案 |
| 前端产物 | `webview/dist` | chat-demo 构建产物，随仓库分发 |
| 上游补丁 | `webview/patches/0001-dsh-integration.patch` | 对 chat-demo 的全部改动（含 DSUI、提示词、分段出图、额度浮层） |
| 构建与冒烟 | `scripts/build-webview.mjs`、`scripts/smoke-webview.mjs` | 固定上游、应用补丁、构建同步；CDP 界面冒烟 |
| 测试 | `test/*.test.js` | 宿主纯函数、前端补丁逻辑、隔离与接口行为 |

上游基准：`cdf9617c5f265d58e0e1805635b2c10a3d41284d`（chat-demo v0.1.4，MIT）。

## 命令

```bash
npm test                          # 全部单元测试（Node 22.15+）
node --test test/protocol.test.js # 只跑一个文件
npm run prepare:webview           # 只准备上游源码并应用补丁
npm run build:webview             # 准备 + 构建 + 同步 webview/dist
npm pack --dry-run                # 检查分发包内容
```

安装：`plugin_manager` 装仓库根目录。宿主代码（`index.js`、`src/*`）改动后要 `remove_bundle` 再 `install_bundle`；只改 `client.js` / `webview/dist` 时刷新页面即可。

## 工作约定

1. **先读文档**：产品边界看 `docs/product.md`，实现看 `docs/architecture.md`，测试看 `docs/testing.md`。
2. **前端不能直接改 vendor 交付**：流程是
   `vendor` 改动 → `git add -A` → `git diff --cached --binary` 生成补丁 → `git reset` → 跑构建脚本。
   构建脚本检查固定上游 HEAD 与补丁可应用性；检查失败会退出并保留本地改动。vendor 改动仍须生成补丁才能交付。
3. **`webview/dist` 是构建产物**：只能由构建脚本生成；不要手改。
4. **宿主改动要重装插件**；`client.js` / 前端产物改动刷新即可。
5. **测试要求**：改 `src/protocol.js`、`src/dsh-import.js`、`src/web-search.js`、`src/models.js`、`src/sandbox.js` 或补丁里的前端逻辑，必须跑对应测试；可自动化的行为优先补测试，不能自动化的才按 `docs/testing.md` 的人工 gate 验证。
6. **提交要小**：一个提交只做一件事，不要把无关改动、临时测试文件、个人配置混进来。
7. **不擅自发布**：push / npm publish / tag / Release 必须等用户明确同意；本地测试通过只代表可以进入发布评审。
8. **文档分层**：新功能行为写成测试；测试说明写 `docs/testing.md`；架构变化写 `docs/architecture.md`；版本流程写 `docs/release.md`；用户可见变化写 `CHANGELOG.md`。不要让 AGENTS 重新膨胀。

## Intelligent UI 修改边界

- **输出风格提示词禁止修改**。不得修改限制 DeepSeek 输出风格的提示词，包括图文优先级、篇幅、段落、句长、公式独立成行及其他表达与排版要求。审核渲染协议时也必须遵守。
- **引擎代码须由用户明确提出修改要求后才能修改**。审核、修复提示词或改善渲染效果的请求，不构成修改引擎的授权；此约束覆盖渲染器、Runner、DSUI 实现、解析、校验及容错逻辑。
- 提示词审核与建议仅针对接口契约、参数、数据结构和引擎接受的输出格式。发现问题涉及上述禁止范围时，报告问题并等待用户明确授权。

## 硬约束

1. **一个入口**：只有左侧面板。不要加模型路由/模型选择、不要加 `conversation.view`、不要做会话双向同步——这是产品决定，不是待办。
2. **网页版独立存储**：用上游自带的 IndexedDB；只有「导入」这一次性复制会从 DSH 读数据。官网同步只读，不写官网。
3. **请求体由前端构造**：浏览器构造请求体，宿主只转发，不替模型拼系统提示词。插件提示词由前端管理，并在设置中可见可改。
4. **密钥不出宿主**：浏览器不持有 API Key；`BOOTSTRAP` 注入的只是让上游放行的占位值。官网登录态只留在本机 `DSH_HOME`，不用于聊天鉴权。
5. **官方网页版优先**：聊天主界面、文案和服务端限制对齐官网；Intelligent UI、Python 等增强能力必须可关闭，关闭后普通聊天仍可用；分段出图随交互视图开关停用；额度浮层只读取已有数据，缩放、拖动等浏览器级能力不新增常驻聊天 UI。
6. **兼容底线**：前端产物不能使用旧内核不支持的 ES2023 数组方法；插件要能保留 `0.1.7-alpha.1` 起的旧接口兼容，并按 [宿主矩阵](docs/testing.md#安装与宿主兼容) 验证 0.2.x 和 0.3.0-rc.1。
7. **许可证合规**：`webview/dist/LICENSE` 是上游 MIT 原文，不要删；Inter 字体许可证随 `webview/dist/licenses/` 分发。

## 验证入口

最小自动化基线：

- `npm test`
- `GET /webchat/api/self-test`：入口页、静态资源、一次真实生成三项全绿
- `npm pack --dry-run`：入口文件、`webview/dist`、许可证和 Python 依赖清单都在包内

测试与人工 gate 见 [docs/testing.md](docs/testing.md)；版本和发布流程见 [docs/release.md](docs/release.md)。
