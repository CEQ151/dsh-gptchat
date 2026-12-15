# T20 交叉复核：T12 与 T20 QA 部分

> **通过（T12/T20 QA 部分） · 2026-12-15 · GPTChat 3.0.0 候选**
>
> 复核人：ZCode。只读 `/Users/cabbage/.codex/worktrees/intelligent-ui-integration/chat-in-dsh` 的 `fa56578`（及 `4b2d42a`、`9d089f6` 父子关系）、已准备的 `webview/vendor/chat-demo` 源码、`docs/plans/t20-route.md` 和总计划；证据只读取 `/Users/cabbage/Documents/gptchat-intelligent-ui-evidence/p1-revised-20261215/{keysrc1,keysrc2}`。未改产品、引擎、提示词或补丁；未接触隐藏题；未发真实模型请求；未推送。

## 1. 结论

**T12 最小接口示例集与 T20 的 QA 部分通过**，范围限定为现有四类交互及本批 `keysrc1`/`keysrc2` 固定回放证据。核心依据：`fa56578` 只包含文档改动，产品、引擎、输出风格提示词和补丁均未改；`9d089f6` 的三处修复只改 T10 示例，`4b2d42a` 只扩展回放脚本；两版 DSH Web 的 T12 保留示例各 32 格数据完整且复位正确；`vendor/chat-demo` 源码支持 T12 描述的 `ui`/`#dsui-root`、HTML 片段和 `DSUI.readout` 语义；R1 的「不改引擎、示例层修正、仅限四类交互」有证据支持。

## 2. 64 格数据（keysrc1 / keysrc2）

- 两版各 32 格，共 **64 格**：保留示例 E（纯 JS）和 T（HTML）× 2 宽（360/666）× 2 主题（light/dark）× 4 状态（initial/change-1/change-2/reset）。每个版本 32 PNG + 33 JSON（含 manifest）+ 2 `output.txt`，无缺文件。
- manifest：`dsh` 分别为 `0.3.0-rc.1`/`0.3.0-rc.2`，Chrome `159.0.8154.59`，`head` 均为 `4b2d42ad48121694a2807383712cbdaf77cfd9f9`，patch 均为 `cce2683ac2ef16c0cffef7fa7c83be8252c6072cbb0f23c8db7f6aa79899077a`，`mode: t12`。`keysrc1`/`keysrc2` 的 E、T `output.txt` 与 `fa56578`（及 `9d089f6`）中的 `docs/eval/p1-t10/E.md`、`T.md` 逐字节相同（1479 / 1684 字节）；E/T 没有改动，C/B 不在这批回放中。
- 独立逐格复算 64 格：标题、按钮标签、对应状态读数（E 利润 -12/0/12 元；T 余 20/迟 15/余 5 分钟）、主题、内容宽 320/626、`scroll <= viewport`、PNG 尺寸、非空白、`change-1`/`change-2` 与 initial 不同，全部通过；无残留上一状态读数。
- **复位**：16/16 环境的 `reset.json` 与 `initial.json` 深相等（读数、SVG、几何一致）。`reset.png` 与 `initial.png` 并非逐字节相同，但像素差异只在按钮行：键盘激活后焦点环仍留在复位回的第一按钮上；不是读数或图形未复位。`keysrc1` 与 `keysrc2` 的 64 格 JSON 全部相同；7 张 PNG 仅在按钮行有像素级差异（焦点环/过渡渲染），无内容差异。
- 选中按钮高亮像素检查：64/64 格唯一选中且索引符合 `0→1→2→0`。查看两版 E/T 的 360/666 明暗全部状态拼图，E/T 的条、文字、读数、焦点环均可见，无裁切或重叠。
- `verify.mjs` 在当前工作树重跑 `keysrc1`、`keysrc2` 均退出码 0，分别输出 `0.3.0-rc.1 t12 32`、`0.3.0-rc.2 t12 32`。

## 3. 脚本与键盘覆盖边界

- `4b2d42a` 的改动：`replay.mjs` 接受 `t12` 模式，只回放 `docs/eval/p1-t10/` 的 `E,T`；状态序列为 `[0,1,2,0]`，非初始步先 `button.focus()`，再按 `page.keyboard.press(step === 2 ? 'Space' : 'Enter')`，即 **Enter → Space → Enter**；每步断言对应按钮 `aria-pressed=true`。`verify.mjs` 对 `t12` 校验 `output.txt` 与当前 E/T 文件、读数、主题、宽度、溢出和复位 JSON 深相等。
- **覆盖边界（与 t20-route 一致）**：只验证了保留示例 E/T 的「程序聚焦后 Enter/Space/Enter」默认按钮键盘激活；**未验证** Tab 顺序、初始焦点、焦点陷阱、真实鼠标命中/指针遮挡、首次使用蒙层、屏幕阅读器、关闭交互视图、C/B 的键盘路径（C/B 仅在前一批 DOM click 回放中作为回归样例）。截图显示键盘激活按钮有可见焦点环，复位后焦点仍在首按钮；证据 JSON 不记录按键事件或 activeElement，键盘路径由脚本代码与状态变化共同证明，固定 SSE 的 `usage=0` 不证明真实生成。
- 回放仍在临时 HOME/DSH_HOME、回环 DSH Web 宿主和无头 Chrome 中进行，阻断站外请求与 `/webchat` POST；不是 Desktop、登录态或真实模型路径。沙箱实际宽 320/626（面板设置 360/666）。

## 4. T12 接口指南与 vendor 源码核对

- `t10-second-review.md` 第 7 节引用的四段完整围栏与 `docs/eval/p1-t10/{C,B,E,T}.md` 逐字节一致；T20 保留 E（纯 JS `#dsui-root`）和 T（HTML `<section id="card">`）各一个入口，删除 C/B 重复入口后回放 keysrc E/T 成功，C/B 仍以 `revrc` 作为回归样例。
- vendor 源码核对（`webview/vendor/chat-demo/src/services/markdown/generativeUiRunner.ts`）：
  - `DSUI.readout(target, items)`：`resolveEl` 支持元素/字符串目标；`escHtml` 转义 `& < > "` 后写入读数（约 785–813 行）；读数容器应独立（整卡作为目标会覆盖按钮/SVG），T12 的 `#note` 用法符合源码。
  - `looksLikePureJsWidget` 与 `buildRunnerDocument`（约 3839–3846、3905–3923 行）：纯 JS 围栏包入 `<script>` 放进 `#dsui-root`；以标签开头或含 `<script>` 的 HTML 围栏按片段放入同一个根，T12 描述与源码一致。
  - 四例的 `DSUI.readout` 元素容器、`aria-pressed`、单整数下标同步 SVG/读数、固定数据拼接均与回放数据一致；动态读数经 `DSUI.readout` 转义，SVG 拼接仅来自固定数组/整数。
- T12 指南覆盖了签名、容器、数据类型、转义、`ui` 围栏、已回放版本/补丁、禁用场景和错误示例；错误示例与删短变体明确标为未回放。

## 5. R1 依据与 QA 断言

- `git diff c858145 fa56578` 只涉及 `docs/`、`docs/eval/p1-t10/`、`scripts/p1-t11/`；`webview`、`client.js`、`src`、`index.js`、`package.json` 无差异；补丁摘要仍为 `cce2683ac2ef16c0cffef7fa7c83be8252c6072cbb0f23c8db7f6aa79899077a`，vendor 仍是固定上游 `cdf9617c5f265d58e0e1805635b2c10a3d41284d` 加基线补丁的快照。
- 首轮 C 电子对符号/极性箭头、B 缺失形态与返回路径、T 固定停留标签三处均在 `9d089f6` 通过修改示例解决；E 无缺口。`revrc1`/`revrc2` 的四原型 128 格和 `keysrc1`/`keysrc2` 的 T12 E/T 64 格均通过，未见两个领域因同一引擎缺口失败；因此没有新增字段、版本迁移或状态持久化，P3 无实施项，路线 R1 成立（仅适用于这四类交互）。
- T20 文档称「39 项相关测试通过」：实测 `node --test test/generative-ui.test.js test/progressive-visual.test.js` 为 20 + 19 = **39 项，39 通过、0 失败、0 跳过**；这些是脚本/解析/Runner 级测试，不能替代全部提示样例的浏览器生成，文档已声明。真实请求预算未确认，未启动正式模型生成。

## 6. 非阻塞记录与建议

- `t10-second-review.md` 的 §1/§7/§8 仍保留「键盘路径待验证」的旧表述，而 `4b2d42a`/`t20-route.md` 已记录 E/T 的键盘回放；建议在 T12 正文同步为「保留示例 E/T 已做程序聚焦 + Enter/Space/Enter，Tab/真实鼠标/蒙层未验证」，避免交接时误读。
- `scripts/p1-t11/README.md` 仍只列出 t10/points 命令示例，t20-route 用「将最后模式参数改为 t12」说明；建议补一行 t12 命令，便于复跑。
- T12 指南的「可选项」只冻结四例实际使用的 `DSUI.readout(element, [{value: string}])` 子集，未列 `label/unit/eq/color` 等其它当前接口可选形态；若作为完整 API 对照稿需补充，但作为 R1 示例最小集范围已足够。
- T20 文档的「P3 暂无实施项」与计划 R1 通过条件的「P3 记不适用及理由」措辞略有差异，建议统一为「P3 不适用（R1 不改引擎）」。
- `keysrc1`/`keysrc2` 目录没有 `checksums.sha256`；本轮通过 output 对 `fa56578` 逐字节、64 格独立复算和文件计数核对完成验证。

## 7. 验收结论

**T12 最小示例集与 T20 QA 部分通过**。证据支持 R1 路线与四类交互的现有接口范围；保留的 E/T 示例在 DSH Web rc.1/rc.2 的 64 格回放、程序聚焦 Enter/Space/Enter 键盘激活和复位状态均成立。此结论不覆盖未验证的 Tab/鼠标/首次使用蒙层、关闭交互视图、真实生成、Desktop 或旧客户端兼容性；按 T20 文档保留这些边界即可进入下一阶段记录。
