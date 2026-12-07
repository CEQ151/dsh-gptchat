# 测试

原则：**能写成自动测试的行为，就写成测试；文档不替测试做判断。**

## 自动化

```bash
npm test
```

CI 先运行 `npm run prepare:webview` 和前端类型检查。macOS ARM64、Windows x64 和 Windows ARM64 任务解包 `npm pack` 的候选包，从空 DSH 目录走宿主的安装、查询与执行接口，并检查科学库计算、文件和网络隔离、超时、取消与输出上限。

本地设定 `DSH_GPTCHAT_TEST_PROVISION=1` 后运行 `node --test test/sandbox.test.js`，可复跑首次安装检查，需要连接 GitHub 和 PyPI。也可用 `DSH_GPTCHAT_TEST_HOME` 指向已准备候选运行时的 DSH 根目录。常规测试覆盖运行时不存在时拒绝执行的路径。

- `test/protocol.test.js`：端点根、令牌头、路径越界
- `test/dsh-import.test.js`：DSH 日志解析、导入暂存与 `importId` ACK 匹配
- `test/frontend-compat.test.js`：扫描已打补丁的 vendor 源码和 `webview/dist`，禁止旧内核不支持的 ES2023 数组方法；CI 也执行这一项
- `test/request-tools.test.js`：工具声明只含客户端工具、每轮声明一致、调用上限那一轮不摘工具、只开搜索时循环仍执行
- `test/models.test.js`：官方模型和旧别名、拒绝第三方模型、实际转发域名
- `test/web-search.test.js`：宿主搜索请求形状、结果去重与截断、错误文案
- `test/client-menu.test.js`：新旧宿主的导入菜单、菜单服务晚启动与卸载、导入失败后的重试
- `test/usage-breakdown.test.js`：官网 `usage_breakdown` 规范化、本地估算金额与官网样本逐项比对、时段/节假日边界、同步摘要剔除和整条接线；CI 没有 vendor 时从集成补丁还原 TS 源码执行
- `test/progressive-visual.test.js`：两阶段触发、组件 ID、出图预算中止、按请求记账、会话锁、渲染失败后的重试和损坏备份的兼容。完整运行需要 `npm run prepare:webview` 准备前端源码。

新增可自动化的逻辑时，优先补对应 `test/*.test.js`，不要先在文档里写一套“让 Agent 自己看”的验收标准。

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

结果保存 PNG 和 `evidence.json`。回放检查 Jordan 卡片流式提交和选中状态、分支 Mermaid、毕奥–萨伐尔沙箱滑块、窄面板、双主题、故障隔离和重开读取。完整条件见[实施计划](plans/v3-rendering-implementation.md)。

## 系统自检

- `GET /webchat/api/self-test`：入口页、静态资源、一次真实生成
- `npm pack --dry-run`：确认入口文件和 `webview/dist` 都在包内

## 人工 gate

只有自动化覆盖不了的场景才留给人工：

- 真实 DSH 桌面/Go 宿主里的视觉效果和交互
- DSH 桌面兼容：在 `0.1.7-alpha.1`、`0.2.0-rc.2`、`0.2.1-rc.4` 和 `0.2.2-rc.5` 检查安装、登录后发消息和会话导入；新版检查菜单、键盘与通知
- Apple Silicon macOS 和 Windows 的计算验收各从没有受管 Python 的 DSH Desktop 测试配置安装候选包，打开 GPTChat 并等待自动准备，再通过一轮实际对话触发 SymPy 计算。
- 窗口拖动：在 macOS 与 Windows 的 DSH Desktop 中，从 GPTChat 原有顶栏空白处拖动窗口，双击检查系统标题栏行为，确认原有按钮可点击且全屏无拖动命中。
- macOS 窗口控制：侧栏收起时打开插件，非全屏红绿灯不压住网页版 logo；全屏时 DSH 左上侧栏/新会话按钮不压住网页版顶部按钮；Windows 外观不回归
- 真实 DeepSeek 服务的端到端对话
- 本轮消耗额度：
  - 用 `test/fixtures/usage-breakdown-samples.json` 的 5 条官网样本逐条打开：行结构、单价、用量、金额、合计、免费徽标和上下文环与官网一致
  - 没有 `usage_breakdown` 的旧回答不显示入口；1.5.0 已同步、缺少明细的会话打开后按需补收，且不新增同步冲突
  - 本地新回答的金额与官网价目表、请求时段一致；断流/失败/没有用量的回答不显示入口
  - 弱网或未登录官网时补收失败保持静默，不弹提示
  - 窄屏 360px、深色模式、Tab/Escape、点击浮层外可关闭；官网数据与本地估算两种浮层各验一次
  - 字体、字重、行高和浅色文字色与官网浮层一致，Inter 子集已随包分发并实际加载
  - 深色主题下标题、金额和明细值使用官网深色变量，实际计算颜色不是浅色值
  - 靠近视口顶部时浮层翻到按钮下方，靠近底部时翻到上方；左右边缘按 8px 内边距平移
  - DSH 面板缩放到 80% 和 125% 时，浮层仍与按钮保持 8px 间距、水平居中，且不超出视口；可用高度缩小时面板按 `--dsl-floating-available-height` 收口
  - 浮层保持打开再切缩放（100% ↔ 125% / 80%），连续逐帧采样不出现明显偏离按钮的中间位置
  - 360px 宽面板在 125% / 150% 缩放下，浮层右边缘仍留在视口内（约 348 / 352px）
  - 本地回答导出 ZIP → 重新导入后，金额、时段和上下文环与导出前一致
  - 两个同源面板并发：补收响应返回前删除会话，或先重命名会话，响应返回后数据库里的删除/新标题不被旧缓存覆盖
  - 导出 ZIP → 重新导入后，官网明细仍跟随同一条回答
- 消息操作图标：复制成功、编辑、重新生成、朗读/停止状态与官网一致，hover、深色和禁用颜色正常
- 浏览器原生能力（截图粘贴、页面缩放等）
- 旧内核 ZIP 导入：Chromium 109，或初始化时删除 `Array.prototype.toSorted` / `toReversed`，
  用合规 v3 ZIP 走设置页导入；覆盖读取中关闭设置再打开、格式/版本错误、`NotReadableError`、
  `QuotaExceededError` 和未知错误
- 正常 ZIP 导入：检查上游进度条、会话图片附件、普通附件引用，以及导入中关闭设置后的状态恢复
- 附件额度：文档 20 个、图片 600 张分别计数；21 张图片可以加入草稿，21 个文档会被拦下；纯文本不受历史图片数量影响
- 图片总量：单条消息超过 200MiB 时请求前提示减少图片；缩放后的图片按上传后大小判断；服务端 413/请求过大显示具体提示
- 上传回包：Files API 的 `bytes`、Anthropic 的 `size_bytes`、两者都缺失时表单内 `File.size` 都应参与图片总量判断
- 失败轮次与补传：首个请求返回 400、无回答后，再追加文档不应占用上一轮额度；历史无 `serverId` 图片补传后按最终请求校验
- 文件分类：`application/octet-stream` 的 `.jpg` / `.jfif` 应按图片计数和发送，不能提示文档上限
- 导入的 20 个无原件文档卡片不占额度：追加 1 个有效文档应能发送；换成 20 个仍随请求发送的有效文档再加 1 个文档时应提示超限
- 最终包安装后的发布前 smoke

发布前由维护者/用户本地安装最终包确认核心流程，具体发布门槛见 [release.md](release.md)。

## 维护规则

- 可自动化的行为：写测试。
- 测试命令、测试分层、无法自动化的缺口：写本文件。
- 不要把逐条功能验收步骤搬进 `AGENTS.md` 或本文件；那样只会让文档和真实测试脱节。
