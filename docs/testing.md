# 测试

原则：**能写成自动测试的行为，就写成测试；文档不替测试做判断。**

## 自动化

在 macOS 可运行 `DSH_GPTCHAT_HOST_ROOT="/Applications/DeepSeek Harness.app/Contents/Resources/app/dsh" node --test test/dsh-host-compat.test.js`。该测试加载 Desktop 随附的运行时模块，使用模拟凭据。桌面窗口安装和真实账号生成需单独验证。

```bash
npm test
```

`npm test` 等价于 `node --experimental-strip-types --test test/*.test.js`，需要 Node.js 22.15+。

CI（`.github/workflows/test.yml`）先做语法检查与清单解析，再执行 `npm run prepare:webview` 和前端类型检查，然后跑全部单元测试与 `npm pack --dry-run`。`packaged-python` 任务在 macOS ARM64、Windows x64、Windows ARM64 上解包 `npm pack` 的候选包，从空 DSH 目录走宿主的安装、查询与执行接口，并检查科学库计算、文件和网络隔离、超时、取消与输出上限。

本地设定 `DSH_GPTCHAT_TEST_PROVISION=1` 后运行 `node --test test/sandbox.test.js`，可复跑首次安装检查，需要连接 GitHub 和 PyPI。也可用 `DSH_GPTCHAT_TEST_HOME` 指向已准备候选运行时的 DSH 根目录。常规测试覆盖运行时不存在时拒绝执行的路径。

### 测试清单

| 文件 | 覆盖 |
|---|---|
| `test/protocol.test.js` | 端点根补 `/v1`、静态资源路径越界 |
| `test/dsh-import.test.js` | 多帧 zstd 解压、DSH 日志与查询服务读取、旧文件回退、上下文注入合并、子代理过滤、暂存与 `importId` ACK |
| `test/frontend-compat.test.js` | vendor 源码与 `webview/dist` 不使用旧内核不支持的 ES2023 数组方法 |
| `test/request-tools.test.js` | 工具声明只含客户端工具、每轮声明一致、调用上限那一轮不摘工具、只开搜索时循环仍执行 |
| `test/models.test.js` | 官方模型白名单与旧别名、拒绝第三方模型、只走官方 API |
| `test/webview-auth.test.js` | 新旧授权、目标绑定、401 失效、退登取消、API Key 与环境变量回退 |
| `test/webview-upstream.test.js` | 聊天、搜索、附件、语音、自检的新版授权链路、401 与语音宿主凭据 |
| `test/webview-admission.test.js` | 新版 Peer / admit 与旧版 requestRejection、所有者限制、Python 页面标记 |
| `test/dsh-host-compat.test.js` | 可选真实 DSH 0.3 运行时集成：挂载、授权、HTTP 认证、静态资源、卸载 |
| `test/web-search.test.js` | 宿主搜索请求形状、结果去重与截断、错误文案 |
| `test/client-menu.test.js` | 新旧宿主导入菜单、菜单服务晚启动与卸载、导入失败重试、拖动命中层 |
| `test/attachment-limit.test.js` | 文档 20 / 图片 600 分别计数、历史 `serverId`、纯文本不受历史附件限制、图片字节与 MIME 回退、上传回包字段 |
| `test/usage-breakdown.test.js` | 官网样本规范化、本地估算与官网金额逐项比对、时段/节假日、同步版本头、补收匹配、展示字段链路 |
| `test/progressive-visual.test.js` | 两阶段触发、图规分离与校验、阶段二请求、组件级增量解析、会话锁、重试、损坏备份兼容、下游中止 |
| `test/custom-instructions.test.js` | 默认值、`enabledAt` 持久化、格式化、全量/仅新对话的提示词拼接 |
| `test/generative-ui.test.js` | 开关默认与持久化、提示词拼接、代码块分类、CSP 与沙箱基线、Runner 文档、DSUI 脚本、流式 SVG |
| `test/hybrid-visual.test.js` | 原位矩阵提交、卡片校验与局部降级、格式排除、矩阵 ODE 混排、公式流程与分支 |
| `test/intelligent-ui-bank.test.js` | T01 题库的边界复算、编号完整性，以及模型包不含评分列 |
| `test/math-normalize.test.js` | 多行/单行块级公式、列表与引用容器、代码块保护、转义、流式未闭合 |
| `test/python-sandbox.test.js` | 开关与持久化、工具定义与提示词、结果格式化、`tool_use` 流式解析、`input_json_delta` |
| `test/sandbox.test.js` | 无运行时拒绝执行、Seatbelt 配置、真实科学计算、文件/网络隔离、Windows Job Object、超时/取消/输出上限 |
| `test/sync-recovery.test.js` | 同步中断恢复保留已关联且已在本地删除的会话 |
| `test/evidence-batch.test.js` | 证据批次的重算与校验：时钟、用量、费用与计费时段、缺失值、评阅与事件交叉核对、截图、脱敏规则、校验和、汇总口径；价目表与前端源码一致（需准备 vendor） |

新增可自动化的逻辑时，优先补对应 `test/*.test.js`，不要先在文档里写一套“让 Agent 自己看”的验收标准。

真实 DSH 0.3 集成可设置 `DSH_GPTCHAT_HOST_ROOT` 为包含 `package.json` 与 `node_modules` 的宿主安装目录，再运行 `node --test test/dsh-host-compat.test.js`。使用满足目标宿主要求的 Node；测试只在隔离 Context 中挂载服务，并使用测试凭据。未设置该变量时该项跳过。具体执行记录见 [0.3 适配记录](plans/dsh-030-compat.md)。

## 系统自检

- `GET /webchat/api/self-test`：入口页注入、静态主资源存在、一次真实 Messages 请求返回 `message_stop`；三项全绿才算通过。
- `npm pack --dry-run`：确认入口文件、`webview/dist`、许可证和 Python 依赖清单都在包内。

## 人工 gate

只有自动化覆盖不了的场景才留给人工。

### 安装与宿主兼容

- 在 `0.1.7-alpha.1`、`0.2.0-rc.2`、`0.2.1-rc.4`、`0.2.2-rc.5` 和 `0.3.0-rc.1` 检查安装、登录后发消息和会话导入；新版检查菜单、键盘与通知。
- 最终包安装后的发布前 smoke。

### 聊天与渲染

- 真实 DeepSeek 服务的端到端对话：流式、深度思考、公式、Mermaid、合法嵌套 SVG、PDF 上传与预览、引用。
- 绘图回归：在 666 px 和 360 px 宽度回放一棵 17 节点的树（1 个根、4 个分支、每支 3 个叶子），至少一个叶子含分式。核对节点无交叠、公式正确、最末节点可见。明暗主题分别检查 SVG 和 DSUI 的主体及辅助线。
- 曲线回归：用 20 段初始采样绘制阻尼余弦，检查峰谷；用参数圆核对等比例；检查分段函数断点无跨段连线、开闭点可区分。用光路图检查反射点无圆滑过渡。分别运行默认提示词中的 plot 和 lab 示例，拖动和重置滑块，确认曲线与读数同步。固定样例回放和真实模型生成应分开记录。
- DSUI：拖动滑块、播放动画、重置、原位精修、失败重试；复杂场景布局稳定，分段出图时已交付组件不被重建。
- 消息操作图标：复制成功、编辑、重新生成、朗读/停止状态与官网一致，hover、深色和禁用颜色正常。
- 浏览器原生能力：截图粘贴、页面缩放。

### 桌面壳

- 窗口拖动：在 macOS 与 Windows 的 DSH Desktop 中，从 GPTChat 顶栏空白处拖动窗口，双击检查系统标题栏行为，确认原有按钮可点击且全屏无拖动命中。
- macOS 窗口控制：侧栏收起时打开插件，非全屏红绿灯不压住网页版 logo；全屏时 DSH 左上侧栏/新会话按钮不压住网页版顶部按钮；Windows 外观不回归。
- 面板缩放到 80% 和 125% 时，额度浮层仍与按钮保持 8px 间距、水平居中，且不超出视口。
- 麦克风与头像桥在真实桌面环境中可用。

### 本轮消耗额度

- 用 `test/fixtures/usage-breakdown-samples.json` 的 5 条官网样本逐条打开：行结构、单价、用量、金额、合计、免费徽标和上下文环与官网一致。
- 没有 `usage_breakdown` 的旧回答不显示入口；已同步但缺少明细的会话打开后按需补收，且不新增同步冲突。
- 本地新回答的金额与官网价目表、请求时段一致；断流/失败/没有用量的回答不显示入口。
- 弱网或未登录官网时补收失败保持静默，不弹提示。
- 窄屏 360px、深色模式、Tab/Escape、点击浮层外可关闭；官网数据与本地估算两种浮层各验一次。
- 字体、字重、行高和浅色文字色与官网浮层一致，Inter 子集已随包分发并实际加载。
- 深色主题下标题、金额和明细值使用官网深色变量，实际计算颜色不是浅色值。
- 靠近视口顶部时浮层翻到按钮下方，靠近底部时翻到上方；左右边缘按 8px 内边距平移。
- 浮层保持打开再切缩放（100% ↔ 125% / 80%），连续逐帧采样不出现明显偏离按钮的中间位置。
- 360px 宽面板在 125% / 150% 缩放下，浮层右边缘仍留在视口内（约 348 / 352px）。
- 本地回答导出 ZIP → 重新导入后，金额、时段和上下文环与导出前一致。
- 两个同源面板并发：补收响应返回前删除会话，或先重命名会话，响应返回后数据库里的删除/新标题不被旧缓存覆盖。
- 导出 ZIP → 重新导入后，官网明细仍跟随同一条回答。

### 附件与长文档

- 附件额度：文档 20 个、图片 600 张分别计数；21 张图片可以加入草稿，21 个文档会被拦下；纯文本不受历史图片数量影响。
- 图片总量：单条消息超过 200MiB 时请求前提示减少图片；缩放后的图片按上传后大小判断；服务端 413/请求过大显示具体提示。
- 上传回包：Files API 的 `bytes`、Anthropic 的 `size_bytes`、两者都缺失时表单内 `File.size` 都应参与图片总量判断。
- 失败轮次与补传：首个请求返回 400、无回答后，再追加文档不应占用上一轮额度；历史无 `serverId` 图片补传后按最终请求校验。
- 文件分类：`application/octet-stream` 的 `.jpg` / `.jfif` 应按图片计数和发送，不能提示文档上限。
- 导入的 20 个无原件文档卡片不占额度：追加 1 个有效文档应能发送；换成 20 个仍随请求发送的有效文档再加 1 个文档时应提示超限。

### 导入与旧内核

- 旧内核 ZIP 导入：Chromium 109，或初始化时删除 `Array.prototype.toSorted` / `toReversed`，用合规 v3 ZIP 走设置页导入；覆盖读取中关闭设置再打开、格式/版本错误、`NotReadableError`、`QuotaExceededError` 和未知错误。
- 正常 ZIP 导入：检查上游进度条、会话图片附件、普通附件引用，以及导入中关闭设置后的状态恢复。

### 本地 Python

- Apple Silicon macOS 和 Windows 的计算验收各从没有受管 Python 的 DSH Desktop 测试配置安装候选包，打开 GPTChat 并等待自动准备，再通过一轮实际对话触发 SymPy 计算。
- 检查隔离不可用时宿主拒绝执行，且不回退系统 Python。

## Intelligent UI 题库

3.0.0 候选的冻结题面、真值和模型可见题干在 [eval/intelligent-ui-t01](eval/intelligent-ui-t01/README.md)。隐藏题不在仓库内，仓库只保留类别和 SHA-256。

```bash
node --test test/intelligent-ui-bank.test.js
```

这个测试只复算题库。它不向模型发请求；通过也不表示跨学科生成或 P0 已验收。

## 维护规则

- 可自动化的行为：写测试。
- 测试命令、测试分层、无法自动化的缺口：写本文件。
- 不要把逐条功能验收步骤搬进 `AGENTS.md` 或本文件；那样只会让文档和真实测试脱节。

## 混合图文宿主回放

在 macOS 上用独立 DSH Web 配置重放固定 Messages SSE。先构建当前前端，再把测试包安装至临时配置。测试包保留现有宿主和 GPTChat 面板入口，仅替换 Messages 代理调用。未定义的请求返回 422，测试包用于本地回放。

```bash
npm run build:webview
qa_dir="$(mktemp -d)"
node scripts/prepare-hybrid-web-replay.mjs "$qa_dir/bundle"
DSH_HOME="$qa_dir/home" dsh plugin --profile web add "link:$qa_dir/bundle"
mkdir -p "$qa_dir/browser-tools"
npm install --prefix "$qa_dir/browser-tools" --no-audit --no-fund --ignore-scripts playwright-core
DSH_HOME="$qa_dir/home" dsh web --no-open --host 127.0.0.1 --port 0 > "$qa_dir/host.log" 2>&1 &
qa_host_pid=$!
```

启动日志出现本地 URL 后，在同一终端运行以下命令。日志包含临时登录 URL，请保存在隔离测试目录。完成后停止该测试宿主。

```bash
node scripts/smoke-hybrid-web.mjs "$qa_dir/host.log" "$qa_dir/screenshots" \
  "$qa_dir/browser-tools" '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
kill "$qa_host_pid"
```

结果保存 PNG 和 `evidence.json`。回放检查 Jordan 卡片流式提交和选中状态、分支 Mermaid、毕奥–萨伐尔沙箱滑块、窄面板、双主题、故障隔离和重开读取。该脚本使用固定样例，不能证明真实模型能生成对应内容。跨学科候选的分组、评分和证据要求见[实施计划](plans/intelligent-ui-generalization.md#evaluation)。

## 证据批次

Intelligent UI 评测的证据批次用 `scripts/evidence-batch.mjs` 校验与重算。字段、时钟起点、缺失值、费用口径与脱敏规则见[证据规范](plans/p0/t02-evidence-format.md)，可以直接复制的虚构样例在 `test/fixtures/evidence-batch/`。

```bash
node scripts/evidence-batch.mjs derive    <batch-dir> > <batch-dir>/results.csv
node scripts/evidence-batch.mjs checksums <batch-dir> > <batch-dir>/checksums.sha256
node scripts/evidence-batch.mjs check     <batch-dir>
node scripts/evidence-batch.mjs aggregate <batch-dir>
```

`check` 从样本目录重算 `results.csv` 并逐字段比对，同时核对评阅、事件与截图是否自洽，扫描凭据、登录地址和个人路径，校验批次内每个文件的摘要。任何一项不符都以非零退出码结束。虚构批必须加 `--allow-synthetic`，否则拒绝处理，避免样例被当成评测结果。工具只核对已经记录的证据，不替代评阅，也不判断是否达到放行线。

## 长回答卡片回归

运行 `node --test test/hybrid-visual.test.js`，检查 12 张唯一 ID 卡片全部解析，跨段重复 ID 和无效 JSON 各自降级，后续合法卡片仍可见。分段补图请求预算单独测试。
