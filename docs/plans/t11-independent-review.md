# T11 固定回放独立验收

> **通过（限定于本批固定回放证据） · 2026-12-15 · GPTChat 3.0.0 候选**
>
> 复核人：ZCode（独立于执行人 integration / replay）。被复核工作树：`codex/intelligent-ui-integration` 的 `/Users/cabbage/.codex/worktrees/intelligent-ui-integration/chat-in-dsh`，HEAD `c8581456a217b60ab114f239e37eb5261450dbb9`。证据批次：`/Users/cabbage/Documents/gptchat-intelligent-ui-evidence/p1-t11-20261215`，`checksums.sha256` 的 SHA-256 为 `935c0a72b5ef15ca934fe4778e5bcf67d3a97ba2544c0258b17c858af18e9e27`（610 行）。
>
> 本轮只读对方工作树、T10/T11 文件和证据批次；没有修改产品、引擎、限制输出风格的提示词、补丁、`webview/dist` 或宿主代码；没有查看隐藏题；没有真实模型请求；没有推送或发布。本次只写本报告并做本地提交。

## 1. 结论

**T11 固定回放验收通过**，范围限定为本批 `rc1`、`rc2` 两个 DSH 版本的主批证据：

- 两个版本各有 **64 个 T10 观察格**（4 原型 × 2 宽 × 2 主题 × 4 状态）和 **8 个旧失败点控件观察格**（错误/正确字段两版 × 2 宽 × 2 主题）；合起来 128 个 T10 格和 16 个点控件格，其中点控件构成 8 组「错误字段 / 正确字段」配对（2 版本 × 4 环境）。
- 证据根目录 `checksums.sha256` 覆盖的 610 个文件全部核对通过（`shasum -a 256 -c` 退出码 0，0 个失败），文件集合与目录一致；未发现凭据、临时地址或隐藏题字样。
- 两个版本的主批和 `verify.mjs` 结果均为退出码 0：`rc1/t10`、`rc1/points`、`rc2/t10`、`rc2/points` 分别报告 64、8、64、8 个观察格。
- 独立复算确认 T10 四原型读数、主题、宽度、溢出、状态变化、复位、按钮选中态与截图一致；旧失败点控件的四个标签在正确版逐点可见、无越界或相互遮挡，错误版全部缺失，结构原因明确。
- 失败最小复现 `S-POINT-KEYS` 成立：两版输入仅把 `p`/`type` 换成 `at`/`symbol`，其余标题、坐标、标签、顺序、宽度和主题不变；错误版 0 个 `r=4.6` 点、0 个标签，正确版每格 4 个点、4 个标签。分类为 `schema`（点对象字段不在引擎读取路径）。

**限制必须一并记录**：本结论不等于真实鼠标点击、键盘、首次使用蒙层、登录态、Desktop 窗口、完整 chat 页面或模型选择/计费/宿主 API 转发通过。详情见第 5 节。

## 2. 交付物和证据指纹

### 2.1 工作树与脚本

集成工作树 `codex/intelligent-ui-integration` 在 `c858145` 上是干净的，只有未跟踪的 P1 交付目录：

```text
?? docs/eval/p1-t10/
?? scripts/p1-t11/
```

已核对：

- 根仓 HEAD `c8581456a217b60ab114f239e37eb5261450dbb9`。
- 补丁 `webview/patches/0001-dsh-integration.patch` SHA-256 仍为 `cce2683ac2ef16c0cffef7fa7c83be8252c6072cbb0f23c8db7f6aa79899077a`。
- 主前端文件 `webview/dist/static/js/main.45ff65ac.js` SHA-256 仍为 `a49fbbea3e7e7adcdd2c45f86ac25f5f92465c5655fad782614884703f7b93d4`。
- 跟踪文件没有产品、引擎、提示词或补丁改动；P1 的 T10/T11 文件当前是工作树未跟踪文件。

T10 四份文件均为 `ui` 围栏，字节数与 [docs/eval/p1-t10/README.md](../eval/p1-t10/README.md) 一致；C/E 是纯 JS `#dsui-root`，B/T 是显式容器 `#card` 加脚本：

| 原型 | 入口 | 正文 / 文件字节 | 实测文件字节 | 证据 `output.txt` |
|---|---|---|---:|---|
| C | 纯 JS `#dsui-root` | 1743 / 1754 | 1754 | 与 `C.md` 逐字节相同 |
| B | HTML `#card` | 1588 / 1599 | 1599 | 与 `B.md` 逐字节相同 |
| E | 纯 JS `#dsui-root` | 1468 / 1479 | 1479 | 与 `E.md` 逐字节相同 |
| T | HTML `#card` | 1628 / 1639 | 1639 | 与 `T.md` 逐字节相同 |

两个版本的 `rc1/t10`、`rc2/t10` 四个 `output.txt` 都与当前 `docs/eval/p1-t10/*.md` 逐字节相同。原型脚本没有 `fetch`、XHR、WebSocket 或外部 URL。

### 2.2 回放与核对脚本

`scripts/p1-t11/replay.mjs` 只读复核的要点：

- 创建临时 `HOME`、`DSH_HOME`，用 `dsh plugin --profile web add link:<root>` 安装当前仓库并启动回环 Web 宿主；每个案例、宽度、主题独立浏览器上下文。
- 阻断站外请求，阻断 `/webchat/*` 的 POST，只以固定 SSE 响应 `/messages`（`input_tokens=0`、`output_tokens=0`）。因此本证据不包含真实模型请求。
- 面板 iframe 宽度设为 360/666 CSS px；沙箱 iframe 实际宽度记录为 320/626 px（差 40 px），`verify.mjs` 用 `width - 40` 核对。
- 原型状态通过 `locator.evaluate((el) => el.click())` 的 DOM click 驱动，步骤为 `0 → 1 → 2 → 0`，每步检查 `aria-pressed`。
- `card.screenshot({ style: '[role="presentation"]:has([class$="_mask"]) { visibility: hidden !important }' })` 在截图瞬间隐藏宿主首次使用蒙层。
- 证据 JSON 保存 `innerText`、内部 `innerWidth/innerHeight`、`scrollWidth/scrollHeight`、`theme` 和 `svg text, svg circle`。

`scripts/p1-t11/verify.mjs` 检查截图存在、主题、宽度、滚动溢出、原型读数与复位深相等、点控件的圆点数量与标签、`output.txt` 与 T10 文件逐字节相等。它不检查图像像素或遮挡，遮挡和点位由本轮另行查看截图和 SVG 坐标。

### 2.3 证据批次

主批 manifest：

| 批次 | dsh | Chrome | head | patch | mode |
|---|---|---|---|---|---|
| `rc1/t10`、`rc1/points` | `0.3.0-rc.1` | `159.0.8154.59` | `c8581456a217b60ab114f239e37eb5261450dbb9` | `cce2683a…` | 各自为 `t10` / `points` |
| `rc2/t10`、`rc2/points` | `0.3.0-rc.2` | `159.0.8154.59` | `c8581456a217b60ab114f239e37eb5261450dbb9` | `cce2683a…` | 各自为 `t10` / `points` |

证据根目录共有 611 个文件，`checksums.sha256` 覆盖除自身外的 610 个；校验命令：

```bash
cd /Users/cabbage/Documents/gptchat-intelligent-ui-evidence/p1-t11-20261215
shasum -a 256 -c checksums.sha256
# exit 0，610 行全部 OK
node /Users/cabbage/.codex/worktrees/intelligent-ui-integration/chat-in-dsh/scripts/p1-t11/verify.mjs $PWD/rc1/t10
node /Users/cabbage/.codex/worktrees/intelligent-ui-integration/chat-in-dsh/scripts/p1-t11/verify.mjs $PWD/rc1/points
node /Users/cabbage/.codex/worktrees/intelligent-ui-integration/chat-in-dsh/scripts/p1-t11/verify.mjs $PWD/rc2/t10
node /Users/cabbage/.codex/worktrees/intelligent-ui-integration/chat-in-dsh/scripts/p1-t11/verify.mjs $PWD/rc2/points
```

四个主批命令均退出码 0，输出分别为 `0.3.0-rc.1 t10 64`、`0.3.0-rc.1 points 8`、`0.3.0-rc.2 t10 64`、`0.3.0-rc.2 points 8`。

## 3. 复算四原型：每版本 64 格

对 `rc1` 与 `rc2` 各 4 原型 × 2 宽 × 2 主题 × 4 状态的 64 格逐格核对（共 128 格，每格均有 JSON 和 PNG）：

| 原型 | 状态对应读数（从 `docs/eval/p1-t10` 源码重算） | 每版本格数 | 结果 |
|---|---|---:|---|
| C 化学 | 键线 → 电子对 → 部分电荷 → 复位键线 | 16 | 每版本 16/16，两版本 32/32 |
| B 生命科学 | 受精卵 → 幼体 → 成蛙 → 复位受精卵 | 16 | 每版本 16/16，两版本 32/32 |
| E 经济 | 利润 −12 → 0 → 12 → −12 元 | 16 | 每版本 16/16，两版本 32/32 |
| T 旅行 | 可乘余 20 → 误船迟 15 → 可乘余 5 → 复位余 20 分钟 | 16 | 每版本 16/16，两版本 32/32 |

逐项结果：

- **读数**：128 格的 `innerText` 均含标题和按钮标签，并以对应状态的重算读数结尾；没有残留上一状态读数，也没有错序。C/E/B/T 的预期值由源码公式重新计算（C 三图层说明、B 三阶段说明、E `q=[2,5,8]` 对应利润 `-12/0/12`、T 停留 `0/35/15` 对应余 20/迟 15/余 5）。
- **主题与尺寸**：128 格的 `theme` 与目录 light/dark 一致；`width` 与 360/666 对应的 320/626 一致；`scroll[0] <= width && scroll[1] <= height`，主批 0 个横向或纵向溢出。
- **复位**：32 组环境（4 原型 × 2 宽 × 2 主题 × 2 版本）的 `reset.json` 与 `initial.json` 深相等，且 `reset.png` 与 `initial.png` 逐字节相同；32/32 通过。
- **状态变化**：128 格的 `change-1.png`、`change-2.png` 均与 `initial.png` 不同，没有空白或未更新画面；所有主批 PNG 尺寸与 JSON 一致且不是单色图。
- **按钮选中态**：按三种按钮的固定像素中心逐格取色，选中的蓝色强调按钮在 128 格中均只有 1 个且索引依次为 `0,1,2,0`（初始、第一次、第二次、复位），128/128 通过；与 `replay.mjs` 的 `aria-pressed` 检查及截图上的蓝色高亮一致。
- **实际图片**：逐原型查看了 `rc1` 和 `rc2` 的 360/666 明暗全部状态拼图与关键原图。四个原型的标题、按钮、SVG 图形、读数和边框都在容器内，无文字裁切、重叠或图形溢出。`rc1` 画面整体比 `rc2` 暗（见第 5.2 节），但文字和图形仍可辨认。

## 4. 复算旧失败点控件：每版本 8 格

每版本点控件为 2 个字段版本（`wrong` 用 `p`/`type`，`correct` 用 `at`/`symbol`）× 2 宽 × 2 主题 = 8 格；两版本共 16 格，构成 8 组同环境 wrong/correct 对照。

| 项 | `wrong`（错误字段） | `correct`（正确字段） |
|---|---|---|
| 每版本格数 | 4 环境 | 4 环境 |
| `r="4.6"` 圆点数（两版本合计） | 0 / 8 格（0 个） | 4 / 8 格（32 个） |
| 四个标签出现格数 | 0 / 8 格（0 个标签） | 8 / 8 格（32 个标签） |
| `innerText` | 仅标题 `T11 四点最小复现` | 标题 + 膜间隙、基质、γ 旋转、F₁ 催化 |
| 主题/宽度/溢出 | 全部匹配，0 溢出 | 全部匹配，0 溢出 |

四个标签逐点核对（SVG JSON 坐标与截图一致）：

| 点标签 | 360 宽（320 实际）点坐标 / 标签位置 | 666 宽（626 实际）点坐标 / 标签位置 | 两版本明暗结果 |
|---|---|---|---|
| 膜间隙 | 点 (78.6,135.2)，标签左起点 x=94.2，y=135.2 | 点 (157.2,149.2)，标签左起点 x=172.8，y=149.2 | 可见，无越界/遮挡 |
| 基质 | 点 (126.2,182.8)，标签左起点 x=141.8，y=182.8 | 点 (252.4,244.4)，标签左起点 x=268.0，y=244.4 | 可见，无越界/遮挡 |
| γ 旋转 | 点 (173.8,135.2)，标签左起点 x=189.4，y=135.2 | 点 (347.6,149.2)，标签左起点 x=363.2，y=149.2 | 可见，无越界/遮挡 |
| F₁ 催化 | 点 (221.4,182.8)，标签居中 x=221.4，y=164.0（点在下方） | 点 (442.8,244.4)，标签左起点 x=458.4，y=244.4（点在左侧） | 可见，无越界/遮挡 |

- 正确版 8 个点控件格（2 版本 × 4 环境）的四个标签文字、点位和相对位置均符合上表；标签与点、标签与标签之间没有重叠，所有文字范围在 320/626 宽度和 309/390 高度内；截图可见完整四点，无裁切。
- 错误版 8 格（2 版本 × 4 环境）仅渲染标题，没有圆点或标签，说明 `normPoint` 读取 `at`/`symbol` 时跳过 `p`/`type` 输入；其他图形元素仍正常显示，符合「点被跳过而非整卡失败」。
- 对照输入差异逐行核对：`wrong` 与 `correct` 的 `output.txt` 仅四行点对象的 `p`/`type` 换成 `at`/`symbol`；标题、坐标、标签、顺序完全一致，且与 [t11-preparation-draft.md](t11-preparation-draft.md) 的两个围栏块逐字节一致。最小复现成立，失败分类为 `schema`（结构/字段）。
- `rc1` 的 666 宽点控件截图底部可见宿主白色圆角条（约 x=121–625，y=367–389），不覆盖标题或四个点标签；`rc2` 无此条。详见第 5.2 节。

## 5. 局限与未验证项

### 5.1 DOM 点击，不是真实鼠标命中

`replay.mjs` 用 `evaluate((el) => el.click())` 触发 GPTChat 面板按钮、发送按钮和原型导航按钮（实际提交中分别位于 `scripts/p1-t11/replay.mjs` 的面板点击、发送和 `nav button` 分支）。因此：

- 没有验证真实鼠标坐标命中、指针事件、按钮被宿主蒙层/其他元素挡住时的可点击性、焦点管理或键盘操作；
- `aria-pressed` 只在回放执行时断言，证据 JSON 不保存该属性；本轮从截图按钮像素高亮独立验证了 128/128 格的选中索引，但如果要验证真实指针点击后的状态，需要另跑真实指针路径；
- 用户关闭/穿过首次使用蒙层的真实交互未验证。

### 5.2 首次使用蒙层与 rc1/rc2 图像差异

`replay.mjs` 只在截图调用时用 CSS `visibility: hidden` 隐藏 `[role="presentation"]:has([class$="_mask"])`，不改变产品代码，也不验证蒙层本身；本轮观察：

- `rc1` 主批截图整体被宿主首次使用层压暗：例如 360 宽 light 的 C 初始画面背景角像素为 `(194,194,194)`，`rc2` 为 `(255,255,255)`；dark 背景角像素 `rc1` 为 `(12,12,14)`，`rc2` 为 `(24,25,29)`。两版本所有主批 PNG 都有像素差异，而 JSON 内容除 manifest 版本号外完全相同。
- `rc1` 的 666 宽点控件截图底部可见白色圆角蒙层条（x≈121–625，y≈367–389）；该条位于卡片底部，不遮挡四个点标签，但说明截图不是完全没有宿主层的原始画面。
- `rc2` 主批截图明亮、无底部白条；但这是 CSS 隐藏后的截图，不是首次使用真实画面。蒙层处于真实可见状态时的遮挡、可读性和点击拦截没有验收。
- 证据包的 manifest 只记录 `head` 和 `patch`，没有记录 `replay.mjs` 的内容摘要；`docs/eval/p1-t10/` 与 `scripts/p1-t11/` 在 `c858145` 上是未跟踪文件，因此 manifest 的 `head` 不包含这些 P1 文件。当前证据 `output.txt` 与工作树中的 T10 文件逐字节一致，但若之后修改脚本或原型，需要重新生成并记录文件摘要。

### 5.3 宽度、容器和范围

- 面板 iframe 设置为 360/666 CSS px，但实际截取的沙箱 iframe 内容宽为 **320/626 px**（`verify.mjs` 明确检查 `width - 40`）；验收观察的是沙箱控件内部，不是完整聊天页面或 360/666 消息容器的全部像素。
- 回放使用 DSH CLI Web 宿主 + 无头 Chrome（159），不是 DSH Desktop 窗口；未覆盖 Desktop WebView、缩放、系统字体差异、真实滚动容器和完整历史/设置页。
- 脚本阻断站外 HTTP、`/webchat/*` POST 和真实 `/messages` 请求，以固定 SSE 注入回答；没有验证登录、账号、模型选择、官网同步、计费、用量统计、宿主 API 转发或真实流式生成。
- 每个案例/环境独立浏览器上下文，但没有验证跨会话历史持久化、切换会话、取消/重试或长时间稳定性；固定 `waitForTimeout(1300)` 只覆盖本批加载速度。
- 证据根目录的 `diagnostics/` 下有 4 个辅助目录，均被 `checksums.sha256` 覆盖：`clean`、`cleanpoints`、`probe6` 与 `rc1`/`rc2` 主批的重复/压暗诊断运行相同；`diagnostics/rc2points/wrong/1/screens/360-light-initial.json` 的 `height=203` 小于 `scrollHeight=308`，直接运行 `verify.mjs` 会以溢出断言失败退出（exit 1），且其截图为压暗诊断图。这些不是 `rc1`/`rc2` 主批验收格；如对外引用整棵证据目录，应把 `diagnostics/` 明确标为诊断/作废，或从验收统计中排除。

## 6. 校验和命令汇总

| 命令 / 检查 | 结果 |
|---|---|
| `shasum -a 256 -c checksums.sha256` | exit 0，610/610 OK；目录文件集与清单一致 |
| `verify.mjs rc1/t10` / `rc1/points` | exit 0；64 / 8 |
| `verify.mjs rc2/t10` / `rc2/points` | exit 0；64 / 8 |
| `verify.mjs diagnostics/clean` / `cleanpoints` / `probe6` | exit 0；64 / 8 / 64（辅助目录） |
| `verify.mjs diagnostics/rc2points` | exit 1；`wrong/360-light` 高度 203 < 滚动高度 308（辅助目录溢出，不计入主批） |
| 独立 JSON/PNG 复算 | 128/128 T10 读数、主题、宽度、溢出、选中态、状态变化与复位通过；16/16 点控件通过；0 处标签遮挡或越界 |

## 7. 结论与交接建议

- **T11 主批（rc1、rc2）通过**：两版本各 64 个 T10 观察点和 8 个点控件观察点齐备，证据可重放、校验和完整、读数/复位/四点/遮挡核验通过；`S-POINT-KEYS` 最小复现与 `schema` 分类成立。可以进入 T12 的示例筛选候选，但只能引用实际通过的四个 T10 原型作为可运行示例；真实生成和宿主兼容仍不由本批 T11 证明。
- 交接时必须写明第 5 节限制：DOM click 不等于真实鼠标命中；截图隐藏了宿主首次使用蒙层，且 `rc1` 截图仍可见蒙层压暗与 666 点底部白条；沙箱实际宽 320/626 而非 360/666 全容器；Desktop、登录、键盘、计费、宿主 API 均未验证；`diagnostics/rc2points` 是失败诊断，不应混入通过计数。
- 建议协调人在正式 P1 记录中把 `rc1`/`rc2` 主批计数固定为每版本 64+8 格，将 `diagnostics/` 单独标注为诊断材料，并在提交 P1 文件后补记 `docs/eval/p1-t10/` 与 `scripts/p1-t11/` 的文件摘要，避免后续改动使 manifest 只对应旧 `head`。
