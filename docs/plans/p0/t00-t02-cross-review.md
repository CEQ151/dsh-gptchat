# T00/T02 交叉复核

> **复核完成 · 2026-12-15 15:16 Asia/Shanghai · P0 整体未闭合**
>
> 复核人：Grok Build。执行人：Zcode。协调计划是 `codex/intelligent-ui-visuals` 的 `5621664048aa52a36c593de2760ee8283fd02cd8`。被复核提交是 `codex/intelligent-ui-zcode` 的 `2358e6cea8e08168a442e4edbf3a3ed533368632`。证据批次是 `/Users/cabbage/Documents/gptchat-intelligent-ui-evidence/p0-zcode-20261213`。
>
> 本次只读对方工作树和证据批次。恢复、重算、测试和打包都在新建临时目录里完成。通过依据是这些临时目录里的退出码、计数和哈希。执行人留下的日志只用于事后逐行比较，不作为通过依据。没有修改引擎、限制 DeepSeek 输出风格的提示词、补丁或 `webview/dist`。没有推送、发布，也没有发起真实模型请求。

## 1. 结论

T00 的基线可以在本机从四个保留件恢复。带 Desktop 的演练退出码为 0，26 项通过、0 项失败。手工克隆的 HEAD、集成补丁和前端主文件与登记值相同。

T02 的三条虚构样本可以由样本目录独立重算。30 个结果列全部与 `results.csv` 相同。证据工具 `check` 和 `aggregate` 的退出码都是 0，汇总数与独立重算相同。提交 `2358e6c` 上的测试为 0 失败：未准备 vendor 时 159 项里 126 通过、33 跳过；使用本次恢复演练准备出的 vendor 后 154 通过、5 跳过。`npm pack --dry-run` 为 189 项，大小 2861832，shasum `d80fcf9cf87ed1a3eccfea1acda1f0add74975f7`。

与执行人登记日志的唯一差异是本机 Desktop 运行时为 `0.3.0-rc.2`，登记日志写的是 `0.3.0-rc.1`。复跑指引允许这一行不同。单独的宿主集成测试在 `0.3.0-rc.2` 上退出码为 0，1 项通过、0 项失败。

P0 整体仍未闭合。计划第 5 节还要求 32 个唯一编号和 4 个独立回归编号，以及每题可复算的预期。这些属于 T01。T01 在本分支 `1b6eecdfd6a7bde3b9675cbc951a1e7c2a24770d`，状态仍是待复核，而且执行人就是本次复核人，不能由同一次交付自行签署。协调计划把 T01 公开部分交给 Zcode 复核，当前未见该复核提交。因此本次不写 T10 任务设计，也不开始 T10 实现。

## 2. 核对过的交付范围

复核开始时，Zcode 工作树干净：

```text
git status --short --branch
## codex/intelligent-ui-zcode
git rev-parse HEAD
2358e6cea8e08168a442e4edbf3a3ed533368632
git rev-parse 'HEAD^{tree}'
d4e8064769146d738149dddfc5a6c67bc01bbee5
git status --porcelain --ignored | wc -l
0
```

`003303ab3c63ceb9e005e3e7526e32fe7db7468a..2358e6c` 共 9 个提交。`git diff --stat` 只涉及 `docs/`、`scripts/evidence-batch.mjs`、`test/evidence-batch.test.js` 和 `test/fixtures/evidence-batch/`。对 `webview`、`client.js`、`src`、`index.js`、`package.json` 的 `git diff --stat` 为空。

工作树上的两个摘要与登记值相同：

| 文件 | SHA-256 |
|---|---|
| `webview/patches/0001-dsh-integration.patch` | `cce2683ac2ef16c0cffef7fa7c83be8252c6072cbb0f23c8db7f6aa79899077a` |
| `webview/dist/static/js/main.45ff65ac.js` | `a49fbbea3e7e7adcdd2c45f86ac25f5f92465c5655fad782614884703f7b93d4` |

## 3. 环境

| 项 | 本次实测 |
|---|---|
| macOS | 27.3 |
| Node | v26.8.1 |
| npm | 11.19.0 |
| git | 2.54.0 |
| pnpm | 11.25.0，装在临时目录 |
| Desktop 运行时 | `@deepseek-ai/dsh-desktop-runtime@0.3.0-rc.2` |
| 恢复临时目录 | `/var/folders/cg/2452ts_n5vqbqypc8qgy7_0h0000gn/T/p0-grok-review.QHCW2o` |
| 提交归档 | `/var/folders/cg/2452ts_n5vqbqypc8qgy7_0h0000gn/T/p0-grok-t02.SDJzmB` |

临时目录不入库。系统清理后以本文的命令和计数为准。

## 4. T00 恢复

按 `docs/plans/p0/t00-permissions-recovery.md` 的「第二人独立复跑」执行。证据批次只读。`recovery-drill.sh` 只写临时目录下的 `recovery/`。

```bash
RUN=/Users/cabbage/Documents/gptchat-intelligent-ui-evidence/p0-zcode-20261213
SCRATCH=$(mktemp -d)
(cd "$RUN" && shasum -a 256 -c checksums.sha256 --status); echo checksum_exit=$?
npm install --prefix "$SCRATCH/tools" pnpm@11.25.0
bash "$RUN/t00/recovery/recovery-drill.sh" "$RUN" "$SCRATCH" \
  "$SCRATCH/tools/node_modules/.bin" \
  "/Applications/DeepSeek Harness.app/Contents/Resources/app/dsh" \
  "/Applications/DeepSeek Harness.app/Contents/Resources/runtime/primary-runtime/dependencies/node/bin/node"
```

| 步骤 | 退出码或计数 |
|---|---|
| 批次 `checksums.sha256` | 0 |
| `npm install pnpm@11.25.0` | 0，随后 `pnpm -v` 为 11.25.0 |
| `recovery-drill.sh` | 0 |
| 演练耗时 | 7 秒。此数只含脚本本身，不含前面的校验和与 pnpm 安装 |
| `^PASS` | 26 |
| `^FAIL` | 0 |
| 末行 | `SUMMARY pass=26 fail=0` |

脚本自己的通过项包括：四个保留件、恢复后 HEAD `003303ab3c63ceb9e005e3e7526e32fe7db7468a`、tree `ed98448ed919ab1e29e4b98020f1a2842c34e3e3`、251 个已跟踪文件、补丁与主文件摘要、两份安装包对源码的逐文件差异数为 0、221 个 vendor 文件、`prepare:webview` 与 `build:webview` 退出码 0、上游 `cdf9617c5f265d58e0e1805635b2c10a3d41284d`、重建后工作区差异 0、`npm test` 136 项中 131 通过、0 失败、5 跳过。5 项跳过是套件内未设宿主目录的真实宿主集成测试，以及 4 项需要受管 Python 运行时的沙箱测试。脚本随后用 Desktop 自带 Node 单独跑宿主集成测试，退出码 0。隔离的 `DSH_HOME` 在这一步之后条目数为 0。三份登记的测试历史日志可以打开。

手工抽查使用另一份克隆，不经过演练脚本：

```text
git clone --branch codex/intelligent-ui-zcode <bundle> <scratch>/manual
HEAD 003303ab3c63ceb9e005e3e7526e32fe7db7468a
补丁 cce2683ac2ef16c0cffef7fa7c83be8252c6072cbb0f23c8db7f6aa79899077a
主文件 a49fbbea3e7e7adcdd2c45f86ac25f5f92465c5655fad782614884703f7b93d4
```

与执行人日志 `t00/recovery/recovery-drill.log` 的 `diff` 只有一行：

```diff
-PASS  真实宿主集成测试退出码（@deepseek-ai/dsh-desktop-runtime@0.3.0-rc.1） → 0
+PASS  真实宿主集成测试退出码（@deepseek-ai/dsh-desktop-runtime@0.3.0-rc.2） → 0
```

指引把括号里的名称和版本列为唯一允许的差异。本次符合这一条。指纹文档里「Desktop 是 0.3.0-rc.1」描述的是 2026-12-13 的安装；本机当前安装是 `0.3.0-rc.2`。T11 选择回放运行时前要重新读取当前安装，不能沿用 rc.1。

## 5. T02 独立重算

重算程序写在临时目录，只读 `SYN/` 下的 `input.json`、`events.json`、`review.json` 和 `screens/`。没有调用 `scripts/evidence-batch.mjs`，也没有调用证据批次里的 `t02/independent/work/recompute.py`。口径来自 `t02-evidence-format.md` 第 4–8 节：规范化 JSON 的 SHA-256、时钟、请求数、用量分列、按请求开始时刻选择的北京时间单价、失败环节次序，以及 `hard_failure` 以阻断项是否非空为准。

行程真值按计划 4.3 节另算。闭馆 17:00（1020 分），参观 60 分钟，结束 = 到达 + 排队 + 60，不晚于 1020 才可完成：

| 到达 | 排队 0 | 排队 15 |
|---|---|---|
| 15:30 | 16:30，可完成 | 16:45，可完成 |
| 16:00 | 17:00，可完成 | 17:15，超时 |
| 16:30 | 17:30，超时 | 17:45，超时 |

S01 的三次操作与该表一致：16:00 且排队 0 为 17:00 可完成，再把排队改为 15 为 17:15 超时，复位回到 16:30 可完成。S02 在排队改为 15 后画面仍是 17:00 可完成，与 17:15 超时不一致，所以 `linked = false`、`failure_stage = state`、`hard_failure = true`。S03 没有 `request_end`，用量、费用和两个首标记为空并带原因码，`final_ms = 2010`，`external_fault = true`，`hard_failure = false`。

费用按整数累加后再除以 1e8。S01 两次请求都落在 2026-12-14 周一 10:02，高峰价：

```text
17890×4 + 6120×200 + 1240×800 = 2287560
14200×4 + 9450×200 + 1860×800 = 3434800
合计 5722360 / 1e8 = 0.0572236 元
```

用量合计为未命中 15570、命中 32090、输出 3100。S02 的发送时刻是 2026-12-12 周六 16:30，周末按空闲价，费用 `0.013712` 元。S03 费用为空。

三条样本的结果列与 `results.csv` 比较后，列差异数为 0。汇总与工具输出相同：覆盖 2/3、可读 2/3、联动 1/3；剔除外部故障后 2/2、2/2、1/2。最终稳定中位数 5600 ms，P90 与最差都是 13610 ms。首个可操作中位数 9445 ms，P90 与最差都是 13420 ms。费用合计 `0.0709356` 元，1 条缺失。

九张 PNG 的 SHA-256、IHDR 宽度都与 `screens/index.json` 一致，宽度也等于声明的 CSS 宽度。分块里没有 `tEXt`、`iTXt`、`zTXt`、`eXIf`。每张图都被一个事件引用，索引时刻等于该事件的 `t_ms`。九张图都打开看过：S01 的四个环境在到达 16:00、排队 15 分钟时显示结束 17:15、结论超时；S02 的四个环境在同样的控件位置显示结束 17:00、结论可完成；S03 显示未收到回答，以及上游 502。画面有「虚构样例 · 静态 HTML 模拟渲染」横幅，看到的范围是消息容器，没有账号、侧栏或地址栏。这些图证明样例格式，不证明引擎渲染。

仓库样例批与证据批次相比，`manifest.json`、`results.csv` 和 `SYN/` 逐字节相同。`README.md`、`assignments.md`、`checksums.sha256`、`decisions.md` 四份批次说明不同；证据批次还包含 T00 保留件和 T02 复核材料，校验和清单因此更长。

另做了一次文本扫描。唯一命中是 `t02/independent/input/spec.md` 里规范自己的占位写法 `` `/Users/<名字>/` ``，不是一条真实主目录。证据工具的 `check` 没有因此报错。

## 6. 证据工具、测试与打包

提交 `2358e6c` 用 `git archive` 展开到临时目录，再在该目录执行。工具运行前后，证据批次 114 个文件的路径、大小和修改时间摘要保持 `ea790a5d89d9059ebf2f929da0506dbac5175e8f68866ce7e308134a42ebbdff`。

```bash
node scripts/evidence-batch.mjs check test/fixtures/evidence-batch --allow-synthetic
node scripts/evidence-batch.mjs check <证据批次> --allow-synthetic
node scripts/evidence-batch.mjs aggregate <证据批次> --allow-synthetic
npm test
npm pack --dry-run --json
```

| 命令 | 退出码 | 结果 |
|---|---:|---|
| 样例批 `check` | 0 | `check 通过：3 行与重算结果逐字段一致。` 另有一条 `W_SYNTHETIC` |
| 证据批次 `check` | 0 | 同上 |
| `aggregate` | 0 | 与第 5 节的独立汇总相同；硬阻断为 `S02-visit-window-stale/1` |
| 未准备 vendor 的 `npm test` | 0 | 159 项：126 通过、0 失败、33 跳过 |
| 未准备 vendor 的 `test/evidence-batch.test.js` | 0 | 23 项：22 通过、0 失败、1 跳过。跳过的是价目表与 `usageBreakdown.ts` 的核对 |
| 接上本次恢复出的 vendor 后再 `npm test` | 0 | 159 项：154 通过、0 失败、5 跳过。价目表测试通过 |
| `npm pack --dry-run` | 0 | 189 项，大小 2861832，shasum `d80fcf9cf87ed1a3eccfea1acda1f0add74975f7` |

vendor 来自本次演练在基线提交上执行的 `prepare:webview`，用符号链接接到 `2358e6c` 的归档。两边的补丁摘要相同，且 `003303ab..2358e6c` 没有改 `webview/`。接上之后，`usageBreakdown.ts` 的 SHA-256 为 `d4e5eeb054caeeae2f88d125fd1becff7b7399c0632b7a99994f8ab2219d460b`，与证据批次 `manifest.json` 的 `pricing.file_sha256` 相同。文件中的 `deepseek-flash` 单价是命中 `[2, 4]`、未命中 `[100, 200]`、输出 `[400, 800]`，时段字面量是 `peak` / `offPeak`。

接上 vendor 后仍跳过的 5 项，与基线演练里 `npm test` 的跳过项相同：套件内的真实宿主集成测试，以及 4 项受管 Python 沙箱测试。宿主集成测试已由演练脚本单独跑过。

## 7. 未验证

- Node 22 没有重跑。本次是 Node v26.8.1。
- 4 项受管 Python 沙箱测试没有准备运行时，保持跳过。
- 演练用了已有的 npm、pnpm 缓存，耗时 7 秒。完全清空缓存的耗时，以及断网后的 `pnpm install --frozen-lockfile`，本次没有测。
- 没有做候选包回滚、含图对话恢复，也没有操作 Desktop 面板。真实生成保持未运行。
- 账户余额未核实。成本与时延上限仍是 T00 里的未确认提案。
- 九张截图是静态 HTML 模拟，画面与记录一致，不能当作引擎或模型输出的验收。
- T01 的题面、真值和隐藏题不在本次签署范围内。

## 8. 交接

```text
任务 ID / 批次 / 当前状态 / 时间与时区
  T00、T02 交叉复核 / p0-zcode-20261213 / 复核完成 / 2026-12-15 15:16 Asia/Shanghai
执行人 / 复核人 / 接手人 / 文件锁归属
  Zcode / Grok Build / 协调 Agent / 无。本次只在 codex/intelligent-ui-grok 新增复核文档
工作树 / 分支 / 根仓 SHA / vendor HEAD / 补丁与构建 SHA-256
  被复核：intelligent-ui-zcode，2358e6cea8e08168a442e4edbf3a3ed533368632，
  基线 003303ab3c63ceb9e005e3e7526e32fe7db7468a，上游 cdf9617c5f265d58e0e1805635b2c10a3d41284d
  补丁 cce2683ac2ef16c0cffef7fa7c83be8252c6072cbb0f23c8db7f6aa79899077a
  主文件 a49fbbea3e7e7adcdd2c45f86ac25f5f92465c5655fad782614884703f7b93d4
  复核文档所在分支：codex/intelligent-ui-grok
授权依据与范围 / 禁改项 / 剩余请求或费用上限
  依据：协调计划 5621664，以及用户要求由另一 Agent 按复跑指引独立复核。
  真实请求 0 次，费用 0 元。推送和发布未执行。
输入版本与前置证据 / 已交付路径与摘要 / 尚未提交的差异
  输入：2358e6c 与证据批次 p0-zcode-20261213。
  交付：docs/plans/p0/t00-t02-cross-review.md，以及 docs/README.md 的索引行。
目标与可观察预期 / 最小复现输入 / 操作顺序 / 预期与实际
  预期：保留件恢复出登记哈希；三条虚构样本重算出同一结果表。
  实际：演练 26 项通过、0 项失败；结果列差异 0。与执行人日志只差 Desktop 版本行。
命令、执行目录、退出码 / 通过数、失败数、跳过数与原因
  见第 4、6 节。失败数都是 0。跳过项见第 7 节。
手写原型 / 回放 / 真实生成 / 真实宿主
  手写原型、回放、真实生成：无。
  真实宿主：隔离目录中的挂载与认证测试在 Desktop 0.3.0-rc.2 上通过。没有操作面板。
硬阻断 / 最差案例 / 未验证项 / 可推翻当前判断的下一项检查
  硬阻断：无。
  可推翻本次结论的检查：在 Node 22 或清空缓存的机器上重跑同一演练脚本，若出现 FAIL，
  或结果列出现差异，则收回「本机可恢复、样本可重算」。
恢复包及测试档位置 / 恢复步骤 / 已演练结果或未演练
  恢复包仍在证据批次 t00/preserved/。本次演练已覆盖保留件到基线重建。
  候选包回滚和含图历史未演练。
下一步第一条操作 / 成功标志 / 停止标志 / 受影响的下游任务
  协调 Agent 把本结论记入派工记录。Zcode 继续复核 T01 的公开部分。
  成功标志：T01 公开部分有另一 Agent 的独立复核，且隐藏题仍只按摘要交接。
  停止标志：T01 复核发现编号、真值或封存摘要对不上；或有人在 T01 复核完成前开始 T10 实现。
  T30–T32、T50、T51，以及 T60 的真实生成，继续阻塞。成本与时延上限仍未冻结。
复核人独立复现结果 / 结论与日期 / 决策人确认
  2026-12-15，Grok Build：T00 恢复与 T02 重算在本机成立。P0 整体未闭合。决策人未确认。
```
