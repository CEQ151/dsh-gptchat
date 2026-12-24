# T02 证据格式、脱敏与重算规范

> **待复核 · 2026-12-13 · GPTChat 3.0.0 候选**
>
> 执行：Zcode（T00 / T02）。复核人：待指派。基线 `003303ab`，分支 `codex/intelligent-ui-zcode`。
>
> 本文是证据批次的唯一字段口径。可执行的校验与重算工具是 [`scripts/evidence-batch.mjs`](../../../scripts/evidence-batch.mjs)，可以直接复制的样例批在 [`test/fixtures/evidence-batch/`](../../../test/fixtures/evidence-batch/)。样例全部是虚构数据，没有发起过任何模型请求。
>
> 规范做过一次独立重算，结果与修订见[第 12 节](#12-独立重算记录)。

## 1. 证据根与批次目录

| 项 | 约定 |
|---|---|
| 证据根 | 仓库之外。本次建在 `~/Documents/gptchat-intelligent-ui-evidence/`，**位置待协调人确认**。整棵目录可以搬移，批次内只用相对路径 |
| 批次 | `<证据根>/<run-id>/`。本次为 `p0-zcode-20261213`。`run-id` 建议 `<阶段>-<执行人>-<日期>`，每个批次独立保留 |
| 入库与不入库 | 模板、规范、工具和虚构样例入库。真实生成的原文、截图、日志、保留包都留在证据根。原始会话、临时登录地址、凭据和未脱敏截图既不入库，也不进证据根 |
| 批次内追加目录 | 计划 8.4 节的布局之外，本批加了 `t00/` 与 `t02/`。真实生成批次不需要这两个目录 |

```text
<run-id>/
  manifest.json          基线、配置、权限范围、价目来源和环境
  assignments.md         领取与状态，协调人按时间追加
  decisions.md           路线决定、口径变更、作废批次与复核
  checksums.sha256       批次内全部文件的摘要，不含本文件
  results.csv            一条逻辑样本一行，完全由样本目录重算得到
  <组>/<case-id>/<attempt>/
    input.json           样本身份与冻结题设
    events.json          请求、时刻、操作、状态与错误
    output.txt           原始回答，保持围栏；没有收到回答时不生成
    screens/index.json   截图索引、裁剪范围与脱敏检查项
    screens/*.png        宽度-主题-状态.png
    review.json          五个维度、四个环境、阻断项与下一项检查
  handoff/<任务>.md      每个任务最后一次可继续的状态
```

`<组>` 在真实批次里只取 `A`、`B`、`C`、`D`（计划 7.1 节）。`<case-id>` 用计划第 6 节的编号，`<attempt>` 从 1 起；重试另起一个目录，不覆盖首次结果。

每个 JSON 文件都带 `schema` 版本号：批次是 `iui-manifest/1`，四个样本文件分别是 `iui-input/1`、`iui-events/1`、`iui-review/1`、`iui-screens/1`。工具目前不核对这个字段；改动字段时升版本号，避免新旧样本混在一批里。

虚构样例批用三个名字指同一件事：组目录叫 `SYN`，编号用 `S` 前缀，领域名是 `synthetic`。它们不参与任何计分。

## 2. 时钟起点

- **起点是 `send` 事件**：读者按下发送、浏览器为该逻辑样本发出第一个请求的时刻。它必须是 `events.json` 的第一个事件，且 `t_ms = 0`。
- 所有 `t_ms` 都是相对起点的整数毫秒，按 `seq` 递增且单调不减。
- 每个样本在自己的 `events.json` 里记一次 `send_wall_time`，格式 `YYYY-MM-DDTHH:mm:ss.sss+HH:MM`：**毫秒精度，必须带时区偏移**。其他地方不记绝对时间。精度必须到毫秒，因为请求的开始时刻等于 `send_wall_time` 加 `t_ms`，而计费时段以整点为界；只到分钟时，整点前后一分钟内开始的请求会判错时段。
- 两段式出图沿用同一个起点。`final_ms` 是样本最终稳定的时刻：正常回答取稳定显示，失败取错误提示稳定显示。
- 读者的操作发生在 `final` 之后，使用同一时钟。

## 3. 文件与字段

### input.json

| 字段 | 必填 | 说明 |
|---|---|---|
| `task_id`、`group`、`case_id`、`attempt` | 是 | 与目录一致，工具会核对 |
| `mode` | 是 | `prototype` 手写原型、`replay` 固定回放、`live` 真实生成、`live-replay` 真实生成后重放、`synthetic` 虚构样例 |
| `retry_of` | 是 | 重试行填首次结果的 `attempt`，首次结果为 `null` |
| `case_type` | 是 | `I` 必须联动，`S` 静态足够。必须与 `review.json` 里的一致 |
| `build_sha` | 是 | 产生该样本的前端所属根仓提交，40 位。虚构批固定写 `synthetic` |
| `model` | 是 | 请求实际使用的模型标识，计价用 |
| `question`、`materials` | 是 | 冻结后的题干与固定资料。题设先脱敏再冻结 |
| `frozen_input_sha256` | 是 | `sha256(`规范化 JSON`)`，对象是 `{question, materials}`，规则见第 8 节。工具会重算，题设有任何改动都必须同步更新 |
| `switches` | 是 | 思考、交互视图、搜索、Python 的开关，以及提示词是默认值还是自定义值 |
| `served_model` | 否 | 响应里返回的模型名与版本。定价页列出的当前版本会随官方更新而变化，记下来才能在揭盲后解释漂移 |
| `domain`、`note` | 否 | 领域名与备注 |

### events.json

| 事件类型 | 必填字段 | 说明 |
|---|---|---|
| `send` | `t_ms = 0` | 时钟起点，全程只能有一个 |
| `request_start` | `id`、`kind` | `kind` 只能是 `main`、`tool_round`、`visual_phase`、`refine`、`search`、`title` |
| `request_end` | `id`、`kind`、`http_status`、`finish_reason` | `kind` 必须与同 id 的 `request_start` 一致。`usage` 里 `input_tokens` 与 `output_tokens` 必填，`cache_creation_input_tokens` 与 `cache_read_input_tokens` 可省略、按 0 计，都是非负整数。流被中断时可以没有 `usage` 或 `finish_reason`，对应的原因码见第 4 节 |
| `first_readable` | `what` | 第一段可读正文或第一张有意义的图 |
| `body_complete` | — | 正文完成 |
| `first_interactive` | `what` | 第一张可操作的图 |
| `action` | `control`、`from`、`to`、`observed`、`truth`、`matches_truth` | 读者的一次操作。`truth` 来自独立真值，不取自画面。该状态有截图时用 `shots` 列出文件名。可选的 `first_failure: true` 标出第一次出现不匹配的操作，`blockers` 的 `evidence` 引用它 |
| `reset` | `observed`、`truth`、`matches_truth` | 复位或回到初始选项，`shots` 同上 |
| `error` | `class`、`stage`、`external` | `external` 必须明确写 `true` 或 `false`，`true` 表示服务或宿主的外部故障。`http_status` 可选。自动重试后成功的错误加 `recovered: true` |
| `final` | — | 最终稳定。`what` 与 `shots` 可选 |

`matches_truth` 在每条 `action` 与 `reset` 上都必须明确写出，缺字段不算匹配。

### review.json

`case_type`（`I` 或 `S`）必须与 `input.json` 的一致。`reviewers` 列出评阅人，每人写 `id`、是否盲评 `blinded`、是否见过同题 `seen_case_before`。两位评阅人的分数、分歧和裁决分别记在 `scores`、`disagreement`、`adjudication`；本次样例只有一位虚构评阅人，这三项为空。

五个维度对应计划 7.2 节，每项写 `pass`（`true`、`false` 或 `null`）。`stage` 只在 `pass = false` 时必填，其余情况可以省略，写了也不参与判定。

| 维度 id | 名称 | 附加要求 |
|---|---|---|
| `coverage` | 信息覆盖 | 只能是 `true` 或 `false` |
| `readable` | 核心视图可读 | 只能是 `true` 或 `false`。`environments` 每项写 `width`、`theme`（`light` / `dark`）与 `pass`，恰好列出 360 / 666 × 明 / 暗，整体 `pass` 取四者最差，每个环境都要有对应截图。没有交付图文时 `environments` 为空数组，`pass` 必须是 `false` |
| `linked` | 有效联动 | 只对 `I` 题取布尔值，其他题必须是 `null`。记 `true` 需要事件里有可操作图、至少两次匹配真值的状态变化和一次复位；记 `false` 需要至少一次不匹配真值的操作，或者没有交付可操作图 |
| `semantic` | 语义正确 | 可以是 `null`，表示无内容可评 |
| `isolation` | 恢复与隔离 | 同上 |

`blockers` 是确认的、会阻断交付的缺陷，每项有 `category`、`stage` 和 `evidence`。类别只有六种：`key_label_lost`、`state_contradiction`、`hard_constraint_error`、`fabricated_live_data`、`data_corruption`、`isolation_violation`。外部故障不是阻断项。`next_check` 写出能够推翻当前判断的下一项检查，计划 7.3 节要求任何一类失败都要给出。

### screens/index.json

每个样本一份。`shots` 列出每张截图的 `file`、`css_width`、`theme`（`light` / `dark`）、`state`、`t_ms` 与 `sha256`；`pixel_width` 可选，写了就必须等于 `css_width × device_scale_factor`。`checks` 逐项声明画面与文件里没有下列内容，五项都必须明确写出且全部为 `false`；可以增加自定义项，但同样只能是 `false`：`account_visible`、`sidebar_visible`、`url_bar_visible`、`real_conversation_visible`、`metadata_chunks`。

每张登记的截图都必须被某个事件的 `shots` 引用，且登记的 `t_ms` 等于该事件的 `t_ms`。这样截图和它描绘的状态才能互相印证。

### results.csv

表头固定如下，顺序不变。空单元格表示 `null`，布尔值写 `true` / `false`。**不要手改这个文件**，它由 `derive` 生成，`check` 逐字段比对。

| 列 | 重算规则 |
|---|---|
| `run_id`、`task_id`、`group`、`case_id`、`attempt`、`mode`、`build_sha`、`model` | 取自 `manifest.json` 与 `input.json` |
| `config_hash` | `sha256(manifest.config 的规范化 JSON)`。虚构批写 `synthetic` |
| `finish_reason` | 最后一个 `kind = main` 的 `request_end` 的 `finish_reason`，没有则为 `null` |
| `request_count` | `request_start` 的个数。发出即计数，即使请求没有结束。含工具轮、分段出图、搜索、标题与精修 |
| `input_tokens` | Σ(`input_tokens` + `cache_creation_input_tokens`)，即未命中缓存的输入 |
| `cache_hit_tokens` | Σ `cache_read_input_tokens` |
| `output_tokens` | Σ `output_tokens` |
| `first_readable_ms`、`first_interactive_ms`、`final_ms` | 对应事件的第一个 `t_ms` |
| `cost_cny`、`cost_source`、`pricing_period` | 见第 5 节 |
| `coverage`、`readable`、`linked` | 取自 `review.json` |
| `hard_failure` | `blockers` 非空。维度失败但没有阻断项时为 `false` |
| `failure_stage` | 见第 6 节，通过时为空 |
| `external_fault` | 存在 `external = true` 且未标 `recovered` 的 `error` 事件 |
| `retry_of` | 取自 `input.json` |
| `null_reasons` | 见第 4 节，没有缺失值时为空 |
| `evidence_ref` | 相对批次目录的样本路径 |
| `reviewer` | `reviewers` 的 id，用 `|` 连接 |

三项 tokens 对**所有**拿到用量的请求求和，包括 `search`、`title` 和工具轮。

## 4. 缺失值

缺指标一律记 `null` 并写原因码，**不能记零**。`null_reasons` 为每个取值为 `null` 的列各写一条 `列名=原因码`，按列名的码位顺序排序，用 `;` 连接，分号两侧没有空格；没有缺失值时为空。例如 S03 的一条：

```text
cache_hit_tokens=usage_missing:r1;cost_cny=usage_missing:r1;cost_source=usage_missing:r1;finish_reason=no_finish:upstream_5xx;first_interactive_ms=no_mark:first_interactive;first_readable_ms=no_mark:first_readable;input_tokens=usage_missing:r1;output_tokens=usage_missing:r1;pricing_period=usage_missing:r1
```

| 原因码 | 含义 |
|---|---|
| `usage_missing:<请求 id,…>` | 这些请求没有拿到用量：没有 `request_end`，或 `request_end` 没有 `usage`。缺用量的请求全部列出。此时三项 tokens 与费用三列都为 `null`，不做部分求和 |
| `price_unavailable:<模型>` | 模型不在价目表里 |
| `no_request` | 一次请求都没有发出。此时三项 tokens 为 `0`（确实没有消耗），`cost_cny`、`cost_source`、`pricing_period` 为 `null` |
| `no_finish:<错误类别>` | 没有 `finish_reason`。错误类别取最后一个 `error` 事件的 `class`，没有 `error` 事件时为 `none` |
| `no_mark:<事件类型>` | 对应的时刻事件没有出现，例如没有可操作图 |

`aggregate` 统计时延与费用时只用非空值，同时报出已知条数与缺失条数。

## 5. 费用口径

费用是**本地估算**，不是账单。口径与前端 `usageBreakdown.ts` 一致，工具里的价目表和节假日表各有一项测试对着这份源码核对。2026-12-13 又对照了[官方定价页](https://api-docs.deepseek.com/zh-cn/quick_start/pricing/)：价目、时段规则、搜索工具计费都与下面的口径逐项一致。

- 单价单位是分 / 百万 tokens，`[空闲, 高峰]`。

  | 模型 | 缓存命中 | 缓存未命中 | 输出 |
  |---|---|---|---|
  | `deepseek-flash` | `[2, 4]` | `[100, 200]` | `[400, 800]` |
  | `deepseek-v4-pro` | `[15, 30]` | `[450, 900]` | `[1350, 2700]` |

- 宿主白名单（`src/models.js`）把 `deepseek-chat`、`deepseek-reasoner`、`deepseek-v4-flash`、`deepseek-v4-flash-vision-exp` 四个旧名称转发为 `deepseek-flash`，上游收到的是后者。工具按转发后的模型计价；其他模型记 `price_unavailable`。
- 时段按**每个请求自己的开始时刻**、北京时间判定，起点含、终点不含：高峰是周一至周五（不含法定节假日）`[9:00, 12:00)` 与 `[14:00, 18:00)`；周末（包括调休上班的周末）、其余时段和节假日都是空闲。
- `pricing_period` 的字面量是 `peak` 或 `offPeak`。一次样本的请求跨时段时去重，按字母序用 `+` 连接，例如 `offPeak+peak`。
- 金额 = Σ(tokens × 单价)，以 1e-8 元的整数累加，不做四舍五入；`cost_cny` 写成最短十进制，最多 8 位小数。用量全为零的请求费用是已知的 `0`，不是缺失。
- `cost_source` 目前只有 `estimated_local`。`cost_cny` 为 `null` 时，`cost_source` 与 `pricing_period` 也为 `null`，三者共用同一个原因码。
- 不包含：搜索工具本身（据 `src/web-search.js` 的注释，2026-11-18 起不计费，结果 token 已计入请求用量）、本地 Python、没有用量的请求。

法定节假日如下。2026-12-13 对照过两年的通知原文：国办发明电〔2025〕7 号与国办发明电〔2026〕10 号，逐段一致。通知里的调休上班日落在周末的，按官方定价规则仍然计空闲。

```text
2026-01-01 … 01-03   2026-02-15 … 02-23   2026-04-04 … 04-06   2026-05-01 … 05-05
2026-06-19 … 06-21   2026-09-25 … 09-27   2026-10-01 … 10-07
2027-01-01 … 01-03   2027-02-05 … 02-13   2027-04-03 … 04-05   2027-05-01 … 05-05
2027-06-09           2027-09-15           2027-10-01 … 10-07
```

表里只收录到 2027 年。2028 年起的节假日按工作日高峰计，与前端当前的行为相同；跨年之前要更新前端、工具两处的表，否则节假日当天的费用会高估一倍。

## 6. 失败分类与首个失败环节

`failure_stage` 取最早出问题的环节，次序固定为：

```text
request → selection → schema → runtime → layout → state → meaning → host → unknown
```

候选来自三处：`review.json` 里 `pass = false` 的维度的 `stage`、`blockers` 的 `stage`、未恢复的 `error` 事件的 `stage`。全部通过时为空。`unknown` 不会自动出现，只在评阅人因为缺关键证据而明确写下它时出现；写了上表以外的环节名是错误。

结果必须自洽：有失败的维度、阻断项或未恢复的错误，就必须有失败环节，反之必须为空。因此**存在未恢复的 `error` 事件时，各维度不能全部通过**；自动重试后成功的错误要标 `recovered: true`。

外部故障（`error` 事件 `external = true`，结果列 `external_fault = true`）只能出自 `request` 或 `host` 环节，工具按每个事件自己的 `stage` 核对。它仍然进入分母，`aggregate` 另外给出剔除后的计数，两种都要报告。外部故障不算 `hard_failure`，可以和产品缺陷同时出现在一个样本里，此时首个失败环节取次序最靠前的那个。

## 7. 脱敏

工具扫描批次内全部文本文件与 PNG，命中即 `check` 失败。文本与二进制按内容区分：开头 8 KiB 内有 NUL 字节的不扫，图片与归档另按扩展名跳过；脚本、页面和无扩展名的笔记都会被扫到。报错只给规则编号和行号，不回显内容。

| 规则 | 拦截对象 |
|---|---|
| `api_key`、`bearer`、`private_key` | 密钥与私钥 |
| `auth_header`、`secret_field` | 带值的认证头、令牌与口令字段 |
| `login_url`、`local_query_url` | 带登录参数的地址、带查询串的本机地址 |
| `home_path` | `/Users/<名字>/` 一类的个人绝对路径，改写为 `~` |
| `email`、`cn_phone` | 邮箱与手机号。手机号两侧不能是十六进制字符，避免把 SHA-256 里的数字串误报 |
| PNG 元数据块 | `tEXt`、`iTXt`、`zTXt`、`eXIf` |

工具查不到的内容靠人工检查项，写在 `screens/index.json` 的 `checks` 里：

- 截图只截消息容器，不带头像、账号、侧栏会话标题和浏览器地址栏。
- 不使用真实会话。需要复现时用合成数据重建最小复现。
- 用图像工具裁剪后要复查元数据。实测 `sips` 裁剪会写入 `sRGB` 与 `eXIf` 块。
- 工具的原始日志也会命中规则。本批有两份日志做了脱敏改写，登记在批次的 `decisions.md`。

## 8. 复核人手工重算

不需要运行仓库里的工具，只需要样本目录和本文。

1. **身份**：核对 `input.json` 的 `group`、`case_id`、`attempt` 与目录一致。`frozen_input_sha256` 等于 `sha256(`规范化 JSON`)`。规范化规则与 JavaScript 的 `JSON.stringify` 相同：键按 UTF-16 码位顺序排列，没有空白，非 ASCII 字符原样输出、不转义成 `\uXXXX`。对象内容是 `{question, materials}`。
2. **时钟**：确认第一个事件是 `t_ms = 0` 的 `send`，其后 `t_ms` 单调不减。三个时延直接取对应事件的第一个 `t_ms`。
3. **请求数**：数 `request_start`。
4. **用量**：逐个请求把 `input_tokens + cache_creation_input_tokens`、`cache_read_input_tokens`、`output_tokens` 分别相加。只要有一个请求没有 `request_end` 或没有 `usage`，三项都写 `null`。
5. **费用**：对每个有 `usage` 的请求，用它的开始时刻（`send_wall_time` + `t_ms`，换算到北京时间）选高峰或空闲单价，按第 5 节相乘相加。全部用整数，最后除以 1e8。
6. **评阅**：从 `review.json` 读出三个布尔值与阻断项，按第 6 节定 `failure_stage`。打开 `screens/` 里对应状态的截图，核对画面与 `observed` 一致。
7. **对照**：把重算结果与 `results.csv` 的同一行逐列比较。任何一列不同都记为差异，先查样本文件，再查口径，最后才怀疑工具。

以 S01 为例：两次请求都在周一 10:02 之后，属于高峰。

```text
r1  17890×4 + 6120×200 + 1240×800 = 2 287 560
r2  14200×4 + 9450×200 + 1860×800 = 3 434 800
合计 5 722 360 ÷ 1e8 = 0.0572236 元
```

## 9. 工具

```bash
node scripts/evidence-batch.mjs derive   <batch-dir> > <batch-dir>/results.csv
node scripts/evidence-batch.mjs checksums <batch-dir> > <batch-dir>/checksums.sha256
node scripts/evidence-batch.mjs check    <batch-dir>
node scripts/evidence-batch.mjs aggregate <batch-dir>
```

`check` 做四件事：重算并逐字段比对 `results.csv`，核对评阅、事件与截图是否自洽，扫描脱敏规则，校验批次内每个文件的摘要。虚构批必须加 `--allow-synthetic`，否则直接拒绝，提示不得计分。`aggregate` 按「组 / 领域」给出计数、时延统计与费用合计；是否达到计划 7.2 节的放行线由协调人判定，工具不下结论。

交叉核对按本文各节执行，凡写明「必须」的都有对应的检查，例如：固定资料指纹、两处题型一致、`send` 只有一个、`request_end` 与 `request_start` 的 `kind` 首尾一致、`linked` 的结论要有操作记录支撑、被评阅的四个环境都有截图、每张登记的截图都被某个事件引用且时刻相同、五项脱敏检查逐项为 `false`。报错只给规则编号、文件和原因，不回显内容。任何 `E_` 开头的错误都意味着这一批不能作为证据使用。

统计口径写死如下，手工重算时照此执行：

- 领域由 `case_id` 的字母前缀决定：`C` 化学、`B` 生物、`E` 经济、`T` 旅行、`H` 迁移、`N` 负例、`R` 数理回归、`S` 虚构样例。
- 分母是首次结果行（`retry_of` 为空）的全部样本。`coverage` 与 `readable` 的分母是这些行的全部；`linked` 只统计 `linked` 非空的行，也就是 `I` 题。
- 「剔除外部故障」只针对上面三组计数：把 `external_fault = true` 的行从分子和分母里同时去掉。时延与费用始终按全部首次结果行统计。
- 时延只取非空值，升序排列后：奇数个取正中间一个，偶数个取中间两个的平均，结果可以是 `.5`；P90 取第 ⌈0.9 × n⌉ 个；最差值取最后一个。
- 费用合计只累加已知值，同时报出缺失条数。

## 10. 样例批

样例批在 `test/fixtures/evidence-batch/`，证据根里有一份逐字节相同的副本。三条数据都来自计划 4.3 节的虚构行程：17:00 闭馆、参观 60 分钟、到达时刻与排队时间可切换，结束时刻 = 到达 + 排队 + 60，不晚于 17:00 才可完成。

| 样本 | 结果 | 演示的点 |
|---|---|---|
| `S01-visit-window` | 通过 | 两段式生成共 2 次请求；两次状态变化与一次复位都匹配真值；高峰计价 |
| `S02-visit-window-stale` | 硬阻断 | 排队切到 15 分钟后读数停在 `17:00 / 可完成`，真值是 `17:15 / 超时`；`linked = false`，`failure_stage = state`；周六空闲计价 |
| `S03-visit-window-upstream-error` | 外部故障 | 上游 502；tokens、费用、`first_readable_ms` 与 `first_interactive_ms` 为 `null` 并带原因码，`final_ms` 是错误提示稳定显示的时刻；仍进入分母 |

截图是静态 HTML 的模拟渲染，画面顶部有「虚构样例」横幅，只用来演示命名、裁剪范围与元数据规则。`output.txt` 里的围栏是显式标注的占位，故意不可执行。

下面两张是 S02 的失败现场：排队已经切到 15 分钟，读数却停在 `17:00 / 可完成`。两张都只截了消息容器，没有账号、侧栏或地址栏。

| 360 px · 浅色 | 666 px · 深色 |
|---|---|
| ![360 浅色](../../../test/fixtures/evidence-batch/SYN/S02-visit-window-stale/1/screens/360-light-s2-queue-15.png) | ![666 深色](../../../test/fixtures/evidence-batch/SYN/S02-visit-window-stale/1/screens/666-dark-s2-queue-15.png) |

## 11. 真实调用前的核对

以下数值取自基线补丁后的源码、宿主代码或官方公开文档，只读核对，没有发起真实请求。前端路径相对于 vendor 的 `src/`。官方页面的读取结果连同出处记在证据批次的 `t02/real-call/public-facts.md`。

| 项 | 值 | 出处 |
|---|---|---|
| 可用模型 | `deepseek-flash`、`deepseek-v4-pro`；四个旧名称转发为 `deepseek-flash` | `src/models.js` |
| 客户端工具 | 搜索、Python。每轮工具调用都多一次 Messages 请求 | `services/chat/requestTools.ts`、`services/chat/store.ts:1879` |
| 搜索 | 宿主另发一次 Messages 请求，思考关闭，`max_tokens` 4096，`max_uses` 5 | `src/web-search.js` |
| 工具轮上限 | `MAX_TOOL_ROUNDS = 100` | `services/chat/pythonSandbox.ts:9` |
| 分段出图预算 | 8192 tokens、总超时 120 s、空闲 45 s、最多 4 项、每项 32768 字节 | `services/chat/progressiveVisual.ts:86–90` |
| 分段出图的思考 | 默认关闭。请求构造函数默认 `effort = 'off'`，store 的三处调用也都传 `off` | `services/chat/progressiveVisual.ts:472`、`services/chat/store.ts:2032,2048,2394` |
| 原生图文卡片 | 基线每答最多 4 张（后续已取消数量限制），每张 8192 UTF-8 字节 | `services/markdown/visualCard.ts:2,100` |
| Python 沙箱 | 默认 8 s、上限 15 s、代码 64 KiB、输出 16 KiB | `src/sandbox.js:8–12` |
| 正文请求的输出上限 | 前端和宿主都不设 `max_tokens`。上游在缺省时采用的上限没有核实，官方公布的最大输出是 384K | `services/api/types.ts:210`（可选字段）、`services/chat/store.ts`（未设置）、`src/webview.js`（原样转发） |
| 当前模型版本 | `deepseek-flash` 是 DeepSeek-V4.1-Flash-1017，`deepseek-v4-pro` 是 DeepSeek-V4-Pro-0813 | [官方定价页](https://api-docs.deepseek.com/zh-cn/quick_start/pricing/)，2026-12-13 读取 |
| 上下文与最大输出 | 上下文 1M，最大输出 384K tokens | 同上 |
| 并发限制 | 按账号计，与 API Key 无关：`deepseek-flash` 2500，`deepseek-v4-pro` 500。超出返回 HTTP 429 | [官方限速与隔离页](https://api-docs.deepseek.com/zh-cn/quick_start/rate_limit/)，2026-12-13 读取 |
| 服务端保活 | 请求发出后 10 分钟仍未开始推理，服务端关闭连接 | 同上 |

正文请求不带输出上限这件事直接影响预算：最坏情况下一次回答可以输出到官方的 384K tokens，按高峰价 `deepseek-flash` 约 3 元、`deepseek-v4-pro` 约 10 元。等待上限因此不只是时延指标，也是费用的兜底。

**仍未核实**，都需要账户凭据、真实请求或授权：

- 账户余额。官方说明费用从充值余额或赠送余额扣减，余额要登录控制台才能看到。它是「可用预算」里唯一没有公开来源的一项。
- DSH 登录凭据对应的账户是否适用上面公开的并发限制。公开数字是写给 API 账号的。
- 模型版本能否固定。定价页只写了当前版本，没有承诺；响应里返回的模型名要等真实请求才能看到。
- 输出速度与真实时延，没有实测。

因此在用户确认预算之前，真实生成保持未运行。关闭这一项最快的办法是用户在控制台查看余额并告知，或者直接给出批次的预算上限。

按样例的虚构用量粗算（**未经校准**，只用于量级）：`deepseek-flash` 高峰价下一次生成约 0.014–0.057 元，R1 的 192 次约 3–11 元，R2 的 384 次约 5–22 元，不含工具轮与重试。第一批开发题跑完后用实测值替换。

## 12. 独立重算记录

**做法**。2026-12-13，另起一个没有本会话上下文的子 Agent。它只拿到本规范当时的副本（SHA-256 `9ed15dd45c8d5edb21a56ec178e599f4534f7d67f498aa53855de59b185a7ac0`）和三条样本的原始文件，没有 `results.csv`、校验和，也没有本仓库的工具。它用 Python 标准库独立实现，另写一份 Node 实现交叉核对，九张截图逐张打开看过。材料在证据根的 `t02/independent/`。

**结果**。三条样本的 17 个派生字段、汇总计数、最终稳定与首个可操作的时延统计、费用合计全部相同；`null_reasons` 的内容相同，只在写法上不同（见下）。九张截图的 SHA-256、像素宽度、元数据块、逐块 CRC 与画面内容也都核对无误。

| 样本 | 费用（元） | 时段 | 汇总 |
|---|---|---|---|
| S01 | `0.0572236` | 高峰 | 覆盖 2/3，可读 2/3，联动 1/3 |
| S02 | `0.013712` | 空闲 | 剔除外部故障后 2/2、2/2、1/2 |
| S03 | `null` | `null` | 费用合计 `0.0709356`，1 条缺失 |

逐列比对的记录是 `t02/independent/compare.json`：3 条样本 × 18 列，50 列相同，4 列只是写法不同，0 列不同。它由同一目录的 `compare.mjs` 生成，可以复跑；比较的是修正之后的工具与独立重算的原始产出。

**写法上有三处不同**，都是规范当时没有定义造成的，数值没有差异：

| 项 | 工具输出 | 独立重算 | 处理 |
|---|---|---|---|
| `pricing_period` 的字面量 | `offPeak` | `off_peak` | 规范没有给出字面量。已定为 `peak` / `offPeak` |
| `null_reasons` 的顺序 | 按列名 | 按表头顺序 | 规范没有定义顺序。已定为按列名的码位顺序 |
| `null_reasons` 没有缺失值时 | 空 | 空字符串 | CSV 里都是空单元格，已写明 |

**独立重算查出的问题**：

1. **样例数据自相矛盾**。S01 的截图索引把四张截图记在 `t_ms = 24410`，而 S01 自己的排队切换发生在 `27940`，相差 3,530 ms。画面内容是对的，时刻是执行人生成样例时错抄了 S02 的数值。已改为 `27940`，并给工具新增一项核对：每张登记的截图必须被某个事件引用，且时刻等于该事件。
2. **时间精度不够**。`send_wall_time` 原先只到分钟，整点前后一分钟内开始的请求可能判错计费时段。已改为毫秒精度。
3. **22 条规范含糊之处**。包括 `pricing_period` 字面量、`null_reasons` 格式、时段端点与节假日日历、`request_end` 的 `kind`、`usage_missing` 的触发条件、`hard_failure` 与外部故障的关系、统计口径的分母、规范化 JSON 是否转义等。已逐条写入本规范的对应章节，逐条处理见 `t02/independent/spec-issues.md`，原文在 `t02/independent/work/notes.json`。

**独立重算之后**，执行人把规范与工具逐条对了一遍，又修了工具的八处缺陷。每处都有测试，三条样例的 `results.csv` 逐字节不变：

1. `semantic` 或 `isolation` 判为失败时，工具误报「失败环节与各维度结果不一致」。
2. 外部故障核对的是样本的首个失败环节，而不是该事件自己的环节；宿主故障与产品缺陷并存时会被误拒。
3. `usage` 缺 `input_tokens` 时工具崩溃，还把原因说成文件「不是合法 JSON」。现在给出准确原因。用量全为零的请求被记成「价目缺失」，现在记已知的 `0`。
4. 四个旧模型名称没有按宿主白名单归一，会误报 `price_unavailable`。
5. `null_reasons` 的排序依赖运行环境的区域设置，P90 的下标用浮点计算。两处都改成整数运算。
6. 脱敏检查项不写全也能通过。现在五项必须逐项写明。
7. 固定资料指纹、两处题型是否一致、请求类别、`send` 的个数、截图主题都没有核对。现在都会核对。
8. 脱敏扫描只覆盖固定扩展名，脚本和页面不在其中。手写原型恰恰常是 `.html` 或 `.js` 文件。现在按内容覆盖所有文本文件。

这一遍是执行人自查，不替代复核人的独立复现。

**局限**。子 Agent 与执行人出自同一次会话、同一家模型，不是人类第二复核人。「没有使用仓库工具」靠任务约束保证，无法从技术上隔离。人工复核仍为待复核。

## 13. 缺口与未验证

- 独立重算不是人类第二复核人做的。人工复核仍为待复核。
- 样例只保留了关键状态的截图。真实批次需要每个被评阅状态都有四个环境的截图，采集脚本尚未编写。
- `live` 与 `live-replay` 两种模式的 `events.json` 还没有真实来源。采集时延与请求事件需要在前端或宿主侧加观测点，这属于引擎改动，**未获授权**；此前只能靠浏览器开发者工具的人工记录，覆盖率与时延精度会偏低。
- 截图里的账号、会话标题等靠人工检查项，工具无法识别画面内容。
- 费用口径随前端价目表变化。工具里的价目表与源码不一致时测试会失败，但官方调价后两者需要一起更新。
- 节假日表只到 2027 年，2028 年起按工作日高峰计，跨年前要更新。
- 前端 `usageBreakdown.ts` 只把 `deepseek-v4-flash` 的两个旧名称当作 `deepseek-flash` 计价，宿主白名单还接受 `deepseek-chat` 与 `deepseek-reasoner`。旧面板若保存的是后两个名称，界面不显示费用估算。这是现有行为，本次只记录，没有改动。
- 定价页的价目与时段规则已于 2026-12-13 对照原文；官方注明价格可能变动，长期评测前要再看一次。
- 账户余额没有核实，需要用户登录控制台。DSH 登录凭据是否适用公开的 API 并发限制、模型版本能否固定，也都没有核实。
- 工具不核对各文件的 `schema` 版本号。
- 本规范引用了[计划](../intelligent-ui-generalization.md)的 4.3、6、7.1、7.2、7.3、8.4 节。交给独立复核人时要一并附上计划文档，规范本身不自足。
