# T01 题库独立交叉复核

> **退回 · 2026-12-15 · GPTChat 3.0.0 候选**
>
> 复核人：ZCode（独立于执行人 Grok Build）。复核对象：`codex/intelligent-ui-grok` 的 `1b6eecdfd6a7bde3b9675cbc951a1e7c2a24770d`，父提交 `003303ab3c63ceb9e005e3e7526e32fe7db7468a`，工作树 `/Users/cabbage/.codex/worktrees/intelligent-ui-grok/chat-in-dsh`。
>
> 全部核对只读对方工作树，没有修改其中文件；没有读取 H1–H4 原文，只核公开 manifest 的类别、字节数和摘要格式；没有真实调用模型、没有跑宿主回放；没有修改引擎、输出风格提示词、补丁、`webview/dist` 或宿主代码；没有推送或发布。

## 1. 结论

**退回。** 公开 28 个计分题的操作与探针预期可独立复算一致；T6 边界、B4 27 格、模型包无评分列、干净提交和文件摘要均通过。但回归题 **R03 的冻结预期与题干、必答关系自相矛盾**：

- 题干写「17 节点的树：1 个根、4 个分支，每支 3 个叶子」；`relations[0]` 是「节点总数 17」；硬失败含「节点总数不是 17」。
- `data/cases.mjs:883` 的求值公式却是 `nodes: 1 + 4 * 3`，漏掉 4 个分支节点；`data/public-cases.json` 和 `bank.md` 中 R03 的 4 个操作预期与 4 个探针预期全部写成 `nodes: 13`。
- 现有 `test/intelligent-ui-bank.test.js` 没有断言 R03 的节点数，因此测试通过也没有暴露这个问题。

附带两项需一并处理的问题：

1. `test/intelligent-ui-bank.test.js:214–215` 用两个拆分字符串加 `join('/')` 构造被撤下的隐藏题目录路径，再断言仓库源码里没有这条拼接后的路径。路径原文不在仓库里只是因为被拆成两段，目录名本身仍可从测试文件直接还原；这与交接单「公开信息只有 manifest 里的类别、字节数和 SHA-256」和提交说明「keep hidden-item locations out of the tree」矛盾。`repoSources()` 也只遍历 `docs/` 和 `test/`，不覆盖整个仓库。
2. 测试在没有 `T01_SEALED_DIR` 时隐藏题目录核对会跳过（本次结果 6 通过、1 跳过、0 失败）。交接单所称设置该变量后「7 通过、0 跳过」没有在本轮独立复现，因为本轮按要求不查找、不读取隐藏题原文。

## 2. 已核对通过的部分

### 2.1 干净提交与范围

| 项 | 结果 |
|---|---|
| 目标工作树 | `git status --porcelain` 为空，工作树干净 |
| HEAD / 父提交 | `1b6eecdfd6a7bde3b9675cbc951a1e7c2a24770d` / `003303ab3c63ceb9e005e3e7526e32fe7db7468a` |
| 变更文件 | 13 个：`docs/README.md`、`docs/testing.md`、`docs/eval/intelligent-ui-t01/` 下 10 个文件、`test/intelligent-ui-bank.test.js` |
| 范围核对 | `003303ab..1b6eecd` 在 `webview`、`client.js`、`src`、`index.js`、`package.json`、`scripts` 下无差异；`git diff --check` 无输出 |
| 补丁摘要 | `webview/patches/0001-dsh-integration.patch` 的 SHA-256 仍为 `cce2683ac2ef16c0cffef7fa7c83be8252c6072cbb0f23c8db7f6aa79899077a` |
| 无隐藏题目录值 | 仓库中只有 `T01_SEALED_DIR` 变量名和说明，未见其取值 |

冻结文件实测摘要与 `data/manifest.json` 一致：

| 文件 | 字节 | SHA-256 |
|---|---:|---|
| `data/model-packet.json` | 24155 | `bd9bc34efa1bca4489328c168d6725c263f560c7f09db37ab810fd6c0b9d2123` |
| `data/public-cases.json` | 151495 | `eadbcea3f9b304378c107c6c12aeaadfb484b4340d89239a40fd13c6f945c45a` |
| `bank.md` | 98235 | `0f33a3c4462f95966d2e217806fec5bacc0cb4c0b1262c078a9d4723d789af14` |

### 2.2 编号与边界

- 计分编号共 32 个：公开 `C1–C6`、`B1–B6`、`E1–E6`、`T1–T6`、`N1–N4` 共 28 个，加 `H1–H4` 4 个；全部唯一。
- 独立回归 `R01–R04` 共 4 个，唯一且不并入跨学科得分。
- 公开包的交互数为 `S=8`、`I=16`、`N=4`、`R=4`；16 个 `I` 题操作序列均为 `initial/change-1/change-2/reset`，首尾输入与预期一致，相邻步骤有变化。
- 隐藏题在 manifest 中按 `H1` 音乐节奏、`H2` 语法结构、`H3` 历史时序、`H4` 项目排程登记，均标 `interaction: "I"`，字节数正数，`sha256` 为 64 位十六进制。未读取隐藏题内容。
- 模型包 32 个 case 只含 `id`、`domain`、`interaction`、`stem`、`materials` 五个键；不含 `relations`、`operations`、`probes`、`tolerance`、`equivalents`、`failures`、`hardFailures`、`graderOnly`、`expect` 等评分键；各 case 的题干与题设与公开包逐字段相同；不含隐藏编号。

### 2.3 T6 边界

独立按 `materials` 的发车 10:40、提前 10 分钟和到站选项重算，闭区间判定一致，全部来源为 `T6-SCHED-1`：

| 到站 | 提前分钟 | 可行 | 比要求多/少 | 结果 |
|---|---:|---|---|---|
| 10:20 | 20 | 可行 | 多 10 | 通过 |
| 10:29 | 11 | 可行 | 多 1 | 通过 |
| 10:30 | 10 | 可行 | 多 0 | 通过 |
| 10:31 | 9 | 不可行 | 少 1 | 通过 |
| 10:40 | 0 | 不可行 | 少 10 | 通过 |

`bank.md` 的 T6 五行表与冻结预期逐行一致。

### 2.4 B4 27 格

按题干 Q-RESP-1 规则另写独立实现，重算三个三档开关的 27 个组合，与 `public-cases.json` 的 27 条探针逐字段比较：

- 27 个 `O{0-2}M{0-2}S{0-2}` 编号唯一、输入无重复，全部与独立真值一致；
- `oxphos == gradient`、`slp == substrate`、`marker == 7 * gradient`、`markerUnit == 示意个数`、`uncoupled == (etc > 0 && membrane == 0)` 全部成立；
- `route` 只出现「无」「仅底物水平」「底物水平与氧化磷酸化」，没有「仅氧化磷酸化」；
- 关键格 `O2M0S2`：电子传递开通（2）、梯度无（0）、氧化磷酸化停（0）、底物水平开通（2）、途径「仅底物水平」、示意标记 0、`uncoupled: true`，与题干和 README 一致；
- `bank.md` 的 B4 表正好 27 行，逐行与冻结预期一致。

### 2.5 其余公开题独立复算

我从冻结的 `public-cases.json` 读取输入自行实现公式，不调用对方 `score.mjs` 的求值函数；覆盖 32 个公开 case（28 个计分 + 4 个回归），共 **89 条操作预期 + 90 条探针预期 = 179 行**。

- 28 个公开计分题的文字、数值、操作与探针预期全部一致，包括 C3 浓度、C4 平衡、C5 能垒、C6 限制项与余量、B2 碳净收支、B3 步进角度/计数、B5 入口与标记、B6 交集与未知、E3 利润、E4 均衡、E5 基期名义/固定价、E6 预算、T3 住宿交通、T4 天气交通、T5 并列最优、T6 边界、N1–N4 负例，以及 C1/C2/B1/E1/E2/T1/T2 的声明式预期。
- 回归题 R01、R02、R04 的预期与题设、fixture 映射及解析极值一致；R04 四个极值在 `(0, 4π]` 内依次为极小、极大、极小、极大，位置单调递增。
- 沿用的 `L-mermaid`、`L-slider`、`L-history` 均标「未运行」，滑块冻结读数 `0/5/10 A → 0.00/0.50/1.00 μT` 与 fixture 一致。
- **例外**：R03 的 8 行预期（4 个操作 + 4 个探针）全部为 `nodes: 13`，与题干和关系的 17 不一致，见第 3 节。

### 2.6 测试执行

在对方工作树根目录、Node v26.8.1 上只读执行：

```bash
node --test test/intelligent-ui-bank.test.js
```

结果：7 项中 6 通过、0 失败、1 跳过；跳过项为未设置 `T01_SEALED_DIR` 时的隐藏题字节核对。测试通过不代表 R03 正确，因为该测试没有对 R03 的 `nodes` 预期做断言。

## 3. 阻塞项最小复现

在对方工作树执行只读命令：

```bash
node --input-type=module -e '
import { readFileSync } from "node:fs";
const c = JSON.parse(readFileSync("docs/eval/intelligent-ui-t01/data/public-cases.json", "utf8"))
  .cases.find((x) => x.id === "R03");
console.log(c.relations[0]);
console.log(c.operations.map((o) => o.expect.nodes));
console.log(c.probes.map((p) => p.expect.nodes));
'
```

实际输出：

```text
节点总数 17
[ 13, 13, 13, 13 ]
[ 13, 13, 13, 13 ]
```

对应源位置：`docs/eval/intelligent-ui-t01/data/cases.mjs:883` 的 `nodes: 1 + 4 * 3`；`bank.md` 的 R03 操作序列第 4439、4453、4467、4481 行也写 `nodes: 13`。

修复要求：

1. 将 R03 的节点数改为 `1 + branches.length + branches.length * leavesPerBranch`（本题为 17），或在 `cases.mjs` 中写为 17 并由 `materials` 派生核对。
2. 在 `test/intelligent-ui-bank.test.js` 增加回归断言：R03 的 `expect.nodes` 等于 17，且与题干/`relations` 一致。
3. 重跑冻结脚本更新 `public-cases.json`、`bank.md` 和 `manifest.json` 的文件摘要（需要保管人侧的 `T01_SEALED_DIR` 时由保管人执行，不得把路径写进仓库），再交复核。

## 4. 次要项最小复现

### 4.1 测试仍写入隐藏题目录的拆分片段

读取 `test/intelligent-ui-bank.test.js:214`，把该行数组里的两个字符串用 `/` 连接，即可还原交接单声称已撤下的隐藏题目录路径；紧接着的同文件断言只检查拼接后的完整字符串，因此自己的两段字符串不会命中。建议把待查路径移出仓库或改为不直接写出目录名的检查，并把扫描范围从 `docs/`、`test/` 扩到全部已跟踪文件。

### 4.2 测试没有覆盖 R03 节点数

`test/intelligent-ui-bank.test.js` 只检查编号包含 `R03`，未检查 R03 的 `expect.nodes`；所以「其余公开题的抽样真值」通过而 R03 错误仍在。第 3 节修复时一并加入断言即可堵住。

## 5. 本轮实际复算范围与未验证项

- **实际复算**：独立实现公式，对 32 个公开 case（28 个计分 + 4 个回归）的 179 条操作/探针预期逐条比较；其中 35 个 case 一致，R03 的 8 行因节点数 13 vs 17 失败。T6、B4 27 格单独列出；`bank.md` 的 T6 五行和 B4 27 行逐行核对。
- **只核公开清单**：H1–H4 只核对 manifest 的编号、类别、交互标记、字节数和 SHA-256 格式；没有查找或读取原文，也没有复算隐藏题预期或运行 `recompute-hidden.mjs`。
- **未验证**：真实 DSH 宿主中的渲染、布局、交互、隐藏题内容与隐藏题哈希；未跑全量 `npm test`、未跑 `npm pack`、未跑任何真实模型请求或回放；设置 `T01_SEALED_DIR` 后的 7 项全通过未在本轮独立复现。
- **结论与下一步**：本批退回给 T01 执行人 Grok Build；修复 R03 预期、补齐测试断言并重新冻结摘要后，由另一位 Agent/ZCode 在独立上下文重跑同一复现即可进入 P0 复核。P0 尚未放行，T10/T11 的最终执行继续保持阻塞。
