# P0 交接索引

> **待复核 · 2026-12-13 · GPTChat 3.0.0 候选**
>
> 执行：Zcode，负责任务 T00 与 T02。复核人、协调人：待指派。基线 `003303ab`，分支 `codex/intelligent-ui-zcode`，其上是 `80441ce`（T00）、`6b2a360`（T02）、`bb1ea33`（交接索引）和几个只改文档的补充提交。
>
> 这里是 P0 交接点：只做了 T00 与 T02，没有开始任何 P1 任务。真实请求 0 次；没有修改引擎、输出风格提示词、补丁文件或 `webview/dist`；没有推送或发布。

| 我要做什么 | 入口 |
|---|---|
| 核对基线，确认它能恢复 | [版本指纹与安装内容核对](t00-baseline-fingerprint.md) · [保留件与恢复演练](t00-permissions-recovery.md) |
| 知道哪些任务被阻塞、为什么 | [权限清单与阻塞项](t00-permissions-recovery.md#1-权限清单与阻塞项) |
| 录一份评测证据 | [证据格式、脱敏与重算规范](t02-evidence-format.md) · 样例批 `test/fixtures/evidence-batch/` |
| 独立重算一批结果 | [手工重算步骤](t02-evidence-format.md#8-复核人手工重算) |
| 知道执行人自己查出了什么 | [独立重算与随后的自查](#3-独立重算) |

## 1. 状态

| 任务 | 交付件 | 状态 | 结论 |
|---|---|---|---|
| T00 | 版本指纹与安装内容核对 | 待复核 | 基线与指派一致；Desktop 已安装的插件就是基线包；基线可以逐字节重建 |
| T00 | 权限清单、预算登记、恢复演练 | 待复核 | 5 项任务阻塞；恢复演练 25 项通过、0 项失败 |
| T02 | 证据规范、校验与重算工具、虚构样例批 | 待复核 | 样例批 `check` 通过；23 项测试；独立重算的数值全部一致，见第 3 节 |
| T02 | 真实调用前的核对 | 部分完成，待复核 | 工具与停止上限已从源码核对。**可用预算未核实**：账户额度、官方速率限制要凭据或真实请求才能查，本次未授权 |
| T01 | 题集与隐藏题 | 未领取 | 不在本次指派范围内 |

## 2. P0 通过条件对照

条件取自[计划第 5 节](../intelligent-ui-generalization.md#stages)。

| 条件 | 实际 | 结论 |
|---|---|---|
| 恢复副本中基线源码和保留包的哈希可核对 | 只凭四个保留件在新目录恢复，25 项核对全部通过 | 满足，范围限于本机 |
| 能读测试历史 | 基线测试日志可读，`npm test` 可复跑 | 满足 |
| 32 个唯一编号和 4 个独立回归编号齐备 | T01 未领取 | **未运行** |
| 每题有可复算预期 | T01 未领取 | **未运行** |
| 复核人能从样本独立重算同一结果 | 另起上下文的子 Agent 按规范盲算，数值一致。这不是人工复核，见第 3 节 | 待人工复核 |
| 权限未满足的后续任务列出阻塞项 | T30–T32、T50、T51，以及 T60 的真实生成 | 满足 |

P0 整体**尚未通过**：T01 没有交付，两项条件未运行；T00 与 T02 等待复核。

## 3. 独立重算

另起一个没有本会话上下文的子 Agent，只给它规范当时的副本和三条样本的原始文件：没有 `results.csv`，没有校验和，也没有仓库里的工具。它用 Python 标准库独立实现，另写一份 Node 实现交叉核对，九张截图逐张打开看过。材料在证据批次的 `t02/independent/`。

| 比较项 | 结果 |
|---|---|
| 三条样本的 17 个派生字段 | 全部相同 |
| `null_reasons` | 内容相同，写法不同，见下 |
| 汇总计数 | 全部相同：覆盖 2/3、可读 2/3、联动 1/3；剔除外部故障后 2/2、2/2、1/2 |
| 时延统计（最终稳定、首个可操作） | 全部相同。最终稳定的中位数 5600 ms，P90 与最差都是 13610 ms |
| 费用合计 | `0.0709356` 元，1 条缺失，相同 |
| 九张截图的摘要、宽度、元数据块与画面内容 | 全部核对无误 |

逐列比对的记录在证据批次的 `t02/independent/compare.json`：3 条样本 × 18 列，50 列相同，4 列只是写法不同，0 列不同。归档当日用归档里的输入和脚本重跑了一遍评审的实现，结果与归档件逐字节相同。

数值没有差异，写法有三处不同：`pricing_period` 的字面量（工具写 `offPeak`，重算写 `off_peak`）、`null_reasons` 的顺序，以及没有缺失值时写空还是空字符串。三处都是规范当时没有定义，现在已写明。

它还查出三类问题，都已处理：

| 问题 | 处理 |
|---|---|
| S01 的截图索引把时刻写成了 S02 的数值（24410，应为 27940） | 改正数据；工具新增「截图时刻必须等于引用它的事件」的核对 |
| `send_wall_time` 只到分钟，整点附近可能判错计费时段 | 改为毫秒精度 |
| 22 条规范含糊之处 | 逐条写进规范，逐条处理清单在证据批次的 `t02/independent/spec-issues.md` |

之后执行人把规范与工具逐条对了一遍，又修了工具的八处缺陷，例如语义维度判为失败时被误报、外部故障核对错了对象、用量残缺时崩溃、脱敏扫描漏掉脚本和页面。每处都有测试，清单在规范第 12 节。三条样例的 `results.csv` 逐字节不变。

**这一节不等于人工复核。** 子 Agent 与执行人出自同一次会话、同一家模型，「没有使用仓库工具」靠任务约束保证，无法从技术上隔离。独立复现仍待复核人完成。

## 4. 交付物

| 路径 | 内容 | 怎么验证 |
|---|---|---|
| [`t00-baseline-fingerprint.md`](t00-baseline-fingerprint.md) | 根仓、前端输入、受保护文件、已安装内容、工具与宿主版本、测试历史 | 第 9 节的只读命令 |
| [`t00-permissions-recovery.md`](t00-permissions-recovery.md) | 权限清单、上限提案、保留件、恢复演练记录 | `recovery-drill.sh` |
| [`t02-evidence-format.md`](t02-evidence-format.md) | 时钟起点、字段、缺失值、费用口径、失败分类、脱敏规则、手工重算步骤、独立重算记录 | 第 8 节 |
| [`scripts/evidence-batch.mjs`](../../../scripts/evidence-batch.mjs) | `derive`、`check`、`aggregate`、`checksums` | `node scripts/evidence-batch.mjs check test/fixtures/evidence-batch --allow-synthetic` |
| [`test/evidence-batch.test.js`](../../../test/evidence-batch.test.js) | 23 项测试：重算、计费时段、缺失值、评阅与事件交叉核对、截图、脱敏扫描及其覆盖范围、校验和、汇总、真实批次路径 | `npm test`。其中 1 项要读 vendor 源码，未准备 vendor 时跳过 |
| [`test/fixtures/evidence-batch/`](../../../test/fixtures/evidence-batch/) | 虚构样例批，可直接复制为模板 | 同上，末行是「check 通过：3 行与重算结果逐字段一致」 |
| 证据批次 `~/Documents/gptchat-intelligent-ui-evidence/p0-zcode-20261213/`，不入库 | `t00/` 指纹、保留件、恢复演练；`t02/` 样例生成工具与独立重算材料；`SYN/` 样例批副本；`handoff/` 交接单 | `node scripts/evidence-batch.mjs check <batch-dir> --allow-synthetic` |
| [`docs/README.md`](../../README.md)、[`docs/testing.md`](../../testing.md#证据批次) | 索引与测试清单的入口 | — |

新增的脚本、测试、样例和文档都不在发布包里：`npm pack --dry-run` 仍是 189 项，大小、shasum 与完整性都与基线相同。

## 5. 需要用户或协调人决定

1. **证据根的位置**。现在是 `~/Documents/gptchat-intelligent-ui-evidence/`，批次 `p0-zcode-20261213`。整棵目录可以搬移。
2. **成本与时延上限**。[第 2 节](t00-permissions-recovery.md#2-成本与时延上限登记提案)的五项是未经校准的提案，确认后才冻结。
3. **引擎授权**。T30、T31、T32 需要用户明确指定可改模块，否则保持阻塞。
4. **真实请求与样本预算**。T50 没有授权，账户额度也没有核实。
5. **评阅人**。T51 需要两位评阅人和第三人裁决。
6. **回放运行时**。PATH 上的 `dsh` 是 `0.2.1-alpha.2`，Desktop 是 `0.3.0-rc.1`，T11 开始前要先选。
7. **规范里的约定**。它们是对计划 8.4 节的补充，已登记在批次的 `decisions.md`：
   - `synthetic` 模式与 `--allow-synthetic`；
   - `results.csv` 是派生文件，不得手改；
   - 缺失值记 `null` 并带原因码，每个空值列一条，按列名排序；
   - `pricing_period` 的字面量是 `peak` / `offPeak`，跨时段用 `+` 连接；
   - `send_wall_time` 写到毫秒；
   - 费用三列共用同一个原因码；
   - 四个旧模型名称按宿主白名单转发后的模型计价。
8. **T01 何时领取**。P0 的通过条件缺它无法闭合。

## 6. 复核人的第一步

在指派的工作树里执行，全部只读。三个摘要应与下表相同，`git diff --stat` 应没有任何输出。

```bash
git status --short --branch
git log --oneline 003303ab..HEAD                                              # 应只有 P0 交接的提交
git diff --stat 003303ab HEAD -- webview client.js src index.js package.json  # 期望为空
shasum -a 256 webview/patches/0001-dsh-integration.patch \
  webview/dist/static/js/main.45ff65ac.js
node scripts/evidence-batch.mjs check test/fixtures/evidence-batch --allow-synthetic
npm test
npm pack --dry-run --json | jq '.[0] | {entryCount, size, shasum}'
```

| 项 | 期望值 |
|---|---|
| 基线提交 | `003303ab3c63ceb9e005e3e7526e32fe7db7468a` |
| P0 提交 | 开头三个是 `80441ce`、`6b2a360`、`bb1ea33`，其后的提交只改 `docs/plans/p0/` 下的文档。除一个脚本、一个测试文件和虚构样例外，全部是文档 |
| 补丁 | `cce2683ac2ef16c0cffef7fa7c83be8252c6072cbb0f23c8db7f6aa79899077a` |
| 主文件 | `a49fbbea3e7e7adcdd2c45f86ac25f5f92465c5655fad782614884703f7b93d4` |
| `check` | 末行「check 通过：3 行与重算结果逐字段一致」，另有一条 `W_SYNTHETIC` 提示 |
| `npm test`，未准备 vendor | 159 项：126 通过、0 失败、33 跳过 |
| `npm test`，已准备 vendor | 159 项：154 通过、0 失败、5 跳过。准备工作只在隔离副本里做 |
| `npm pack --dry-run` | 189 项，`size` 2861832，shasum `d80fcf9cf87ed1a3eccfea1acda1f0add74975f7` |

停下来的条件：任一摘要不同；`check` 报出任何 `E_` 开头的错误；测试有失败。未准备 vendor 时 `npm test` 全绿不代表前端逻辑被测过，33 项跳过里有 27 项是基线就有的前端测试，复核前要在隔离副本里准备 vendor 再跑一遍。要复跑恢复演练或核对已安装内容，接着做[版本指纹第 9 节](t00-baseline-fingerprint.md#9-复核命令)后面的步骤。

## 7. 已知缺口

- pnpm 没有全局安装，干净机器上 `npm run prepare:webview` 会失败。
- 基线和新增测试都只在 Node 26.8.1 上验证过，CI 用 Node 22。
- 4 项 Python 沙箱测试需要受管运行时，本次没有验收。
- 基线没有真实生成的时延与用量分布，上限提案因此未经校准。
- 真实调用的可用预算未核实。账户额度、官方速率限制、单次请求的最大输出 tokens、模型版本能否固定，都要凭据或真实请求才能查。计划第 5 节要求 T02 核对可用预算后再排真实实验，这一半没有完成。
- `live` 与 `live-replay` 模式的 `events.json` 还没有真实来源。采集时延和请求事件需要在前端或宿主侧加观测点，属于引擎改动，未获授权。
- 独立重算不是人类第二复核人做的。
- 样例只保留关键状态的截图。真实批次每个被评阅的状态都要有四个环境的截图，采集脚本尚未编写。
- 截图里有没有账号、会话标题等信息靠人工检查项，工具识别不了画面内容。
- 节假日表只到 2027 年，跨年前要更新前端和工具两处。定价页的现行价格本次没有重新核对，依据的是前端源码里的核对记录。
- 前端只把两个旧模型名称当作 `deepseek-flash` 估价，宿主白名单接受四个。旧面板保存了另外两个名称时，界面不显示费用估算。这是现有行为，本次只记录。
