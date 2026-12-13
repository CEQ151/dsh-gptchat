# v3 技术设计与代码草案

> **已废弃 · 原址归档**（2026-12-13）。旧字段与限额不可作为模型或实现契约。现行协议范围见[架构](../architecture.md#原生图文卡片)。 新任务统一从[跨学科调研与实施计划](intelligent-ui-generalization.md)领取。以下内容仅作历史记录。

这是[实施计划](./v3-rendering-implementation.md)的技术草案。字段、预算和门槛均为候选实现，冻结后再用于回放和模型保留集。

## 同一条回复的渲染路径

```mermaid
flowchart LR
  A["DeepSeek Messages SSE"] --> B["现有回复存储与 Markdown 解析"]
  B --> C["正文及 KaTeX"]
  B --> D["已闭合的 dsh-visual 数据块"]
  B --> E["SVG 与 Mermaid"]
  B --> F["现有图规与复杂图槽位"]
  D --> G["校验后挂载原生矩阵卡片"]
  D --> H["无效卡片保留相邻文字"]
  F --> I["最多一次自动出图请求"]
  I --> J["已有 SVG、Mermaid 或 DSUI 渲染"]
```

普通正文和行内公式继续用现有 Markdown 树。矩阵卡片作为同级块挂载。链图复用 SVG 图片，流程采用现有 Mermaid。连续模拟沿用 `DSUI.lab` 及 iframe。先让原生卡片直接随正文到达。需要很多数据或独立计算的复杂图才写现有交接图规。

## 模型输出协议

首个版本只定义一种原生卡片 `matrix`。矩阵右侧的指标与说明属于同一状态快照，适用于 Jordan 块、幂次累加和其他矩阵比较。基础模板采用深浅主题变量和现有对话排版。模型控制数据与顺序。组件控制布局和交互。

下面展示「固定 AM = 3」的模型输出示例。三个选项可一次性校验，客户端只维护当前选项 ID。矩阵格的字符串为不带分隔符的 LaTeX。标题、指标名称、值与说明为普通文本。

~~~markdown
固定 AM = 3，GM 决定 Jordan 块数。选不同的 GM，观察超对角线的 1 在哪里消失。

```dsh-visual
{
  "v": 1,
  "id": "jordan-gm",
  "kind": "matrix",
  "title": "固定 AM = 3，切换 GM",
  "defaultId": "gm2",
  "options": [
    {
      "id": "gm1",
      "label": "GM = 1",
      "rows": [["\\lambda", "1", "0"], ["0", "\\lambda", "1"], ["0", "0", "\\lambda"]],
      "diagonalBlocks": [3],
      "metrics": [{"label": "广义特征向量缺额", "value": "2"}],
      "note": "一个大小为 3 的块。"
    },
    {
      "id": "gm2",
      "label": "GM = 2",
      "rows": [["\\lambda", "1", "0"], ["0", "\\lambda", "0"], ["0", "0", "\\lambda"]],
      "diagonalBlocks": [2, 1],
      "metrics": [{"label": "广义特征向量缺额", "value": "1"}],
      "note": "两个块，大小分别为 2 和 1。"
    },
    {
      "id": "gm3",
      "label": "GM = 3",
      "rows": [["\\lambda", "0", "0"], ["0", "\\lambda", "0"], ["0", "0", "\\lambda"]],
      "diagonalBlocks": [1, 1, 1],
      "metrics": [{"label": "广义特征向量缺额", "value": "0"}],
      "note": "三个大小为 1 的块。"
    }
  ]
}
```

上面对角块之间的超对角线项为零。普通特征向量的数量等于 GM。
~~~

初始白名单与限制如下。

- 仅在助手回复的正文识别新格式。每条回复最多 4 个新格式卡片。外层使用不缩进的顶级三反引号围栏，语言标识须精确匹配 `dsh-visual`。版本为整数 `1`，未知字段拒绝，卡片 ID 在回复内唯一。ID 必须匹配 `^[a-z][a-z0-9-]{0,47}$`。重复 ID 只保留第一个已验收块。
- 每块最多 8 KiB UTF-8。先测长度再 JSON 解析，随后从固定字段构造新的类型对象。矩阵为非空矩形，同一卡片的档位尺寸相同，最多 6×6、4 个档位和 4 条指标。选项 ID 不重复，`defaultId` 必须存在。有 `diagonalBlocks` 时矩阵须为方阵，正整数块大小之和等于阶数。每条标题或控件标签最多 80 个字符，每条说明最多 400 个字符，每个 LaTeX 单元格最多 128 个字符。预算成为边界测试的一部分。
- `kind: "comparison"` 仅接受 `v`、`id`、`kind`、`title`、`layout`、`items`。`layout` 为 `rows` 或 `grid`，`items` 含 2–4 项。每项含 `label`（最多 80 字符），并至少提供 `note`（最多 280 字符）或 `math`（1–2 条不带美元符的 LaTeX，每条最多 400 字符）。普通解释可以使用静态比较，纯文字与源代码请求沿用原始文本路径。复制和常规历史投影保留标签、说明和公式。
- `kind: "flow"` 仅接受 `v`、`id`、`kind`、`title`、`stages`。层数 2–10，每层 1–3 个节点；首层为单节点，多节点层之间需要单节点层过渡。多节点层表示分支，下一个单节点表示合流。节点复用 `label`、`note` 与 `math` 字段约束，允许仅有 `label`。公式由 KaTeX 排版，SVG 只承载宽屏连接线。复制与常规历史投影保留层序和分支。
- 文本通过 React 文本节点显示，公式复用 KaTeX，关闭信任并设置展开上限，保留普通文本回退。协议没有 HTML、JavaScript、CSS、URL、事件处理器和模型提供的表达式执行入口。块数和大小按原始数据计数，失败后不会进入第二轮自动修补。
- 卡片默认状态来自 `defaultId`。分段控件用原生 radio、可见焦点和读屏标签。渲染键使用回复 ID 与卡片 ID。主题、其他块到达和重复渲染保留已选档位。如需跨重开恢复档位，复用现有的本地视图状态约定，只存选项 ID。恢复值失效时使用默认项。正文始终包含关键结果和解释。

## 代码入口与实现顺序

以下前端路径均相对 `webview/vendor/chat-demo`。仓库中的持久源码交付为[集成补丁](../../webview/patches/0001-dsh-integration.patch)。

| 入口 | 实施要点 |
|---|---|
| 回复到 Markdown AST，`AssistantMessage.tsx` 与 `MarkdownAstRenderer.tsx` | 在根级 Markdown code node 中识别精确语言与原始闭合位置。优先复用已有源位置或围栏判定。在不完整输出中，掩去仍在到达的该块数据，降低对正文的影响。使用原始字符确认关闭围栏，防止流式补全的临时闭合被误认为实际交付。 |
| 新的矩阵 schema 与卡片，位于现有 markdown 服务和组件旁 | 将 `parseVisualCard(raw)` 做成小型纯函数并返回具体错误类别。只有校验成功的块能进入 `VisualMatrixCard`。用现有 MathFormula 及 CSS grid，控件选中值走 React state。组件只接触校验后的类型。 |
| `generativeUi.ts`、`systemPrompts.ts`、`progressiveVisual.ts` | 从共享协议生成最小提示词，按现有交互开关、正文请求与出图请求分流。扩展当前首阶段允许的类型列表。原位图已经交付且没有复杂图规时，以首轮完成收尾，跳过阶段二，也不提示图规缺失。有合法图规时只请求清单中的复杂图。出现但无法解析的图规沿用现有失败分支。SVG 与 Mermaid 继续走各自的现有解析和渲染器。 |
| `generativeUiRunner.ts` 与 `GenerativeUiWidget.tsx` | 用最小沙箱 fixture 验证公开 API 示例。无效控件参数给出稳定诊断，推荐 `DSUI.lab({ controls, render })`。继续验证 iframe 来源与消息 ID。单独记录桥接启动和可验证的组件输出。已有兼容 HTML 保持原有生命周期，新验收以实际节点或可操作控件确认。 |
| `reply.ts`、`store.ts` 与历史／备份相关代码 | 把已交付数据留在原始消息。复制与普通历史投影使用正文和可读摘要，定点操作才引用目标源。工具续轮保留原始 API 协议块。复用现有图规 ID、尝试所有权、组件级失败和 Web Lock。IndexedDB 保持 v11。 |

核心分支的实现草图如下。解析发生在真实的关闭边界。最终结束时残缺或无效数据转为局部简要状态，已交付正文保持可读。

```ts
if (isTopLevelCode(node) && node.lang === 'dsh-visual') {
  if (!hasRealClosingFence(node, source, isStreaming)) {
    return isStreaming ? hidePendingBlock() : renderUnavailable('truncated')
  }

  const result = parseVisualCard(node.value)
  if (!result.ok) return renderUnavailable(result.reason)
  if (!claimFirstValidCardId(result.card.id)) return renderUnavailable('duplicate_id')

  return <VisualMatrixCard key={messageId + ':' + result.card.id} card={result.card} />
}
```

最终实现避免在 React render 中写入持久状态。断流收到的完整卡片与未闭合的卡片分别处理。保留断流前已经验收的卡片，未闭合的卡片只显示局部降级。重复 ID 与条数上限在当前消息 Markdown 投影中一次确定。重试口径沿用旧图规则，但新数据块失败初期优先显示相邻正文，后续依据失败分布决定是否为该类型提供定点恢复。无效数据不作为模型后续指令投影。

## 提示词与模型评估

以实际通过的 mock 为例压缩系统提示。保留现有 Markdown、工具和思考设置。候选约束可以写成以下几句。

> 先在正文说清图形帮助读者理解的关系。把图放在对应解释后。
>
> 对有限档位的矩阵比较使用 `dsh-visual`，每一档给完整矩阵与读法。每个图应有唯一 ID。方阵分块之和须等于阶数。关键结论同时写在围栏外。
>
> 对普通流程使用 Mermaid。对有精确几何或箭头布局的静态图使用 SVG。需要连续调参时采用已列出的 DSUI 组合。控件与计算放在同一 `DSUI.lab` 配置中。
>
> 如果无法确定公式、数值或图的关系，保留已有依据的正文。只有确需复杂出图时才附交接清单。未获准的字段与 API 不属于候选协议。

提示词选择要覆盖交互开关、仅给代码的要求、只要文字和否定配图。现有触发器对深度思考的要求继续用于自动追加请求。首轮原生卡片另用配图意图和功能开关判定，使普通思考下的显式图文请求也可以得到卡片。深度思考的强度保持当前设置。DeepSeek Messages 的 `output_config` 只支持 `effort`，结构约束由提示、解析和测试共同保证。 [DeepSeek Messages 字段支持](https://api-docs.deepseek.com/guides/anthropic_api/#simple-fields)

为了区分提示问题与客户端问题，每次生成保留脱敏记录。依次评估是否选对类型、是否出现完整闭合、是否通过 schema、是否成功挂载、操作后是否与数理预期一致。冻结提示版本、模型、输入题和思考参数。记录从派发到首个可独立阅读段落、首个可用图、全部预期图可用的时间，并标记无结果样本。使用服务提供的实际用量。固定 mock 和较小的真实模型保留集分别报告。

## 真机回放与可交接证据

从 [Messages 路由](../../src/webview.js)（`POST /webchat/anthropic/v1/messages`）进入，隔离测试包才把实际代理调用替换为固定 SSE。保留 DSH 入口、路由前置检查、前端解码和页面代码。mock 预期使用相同内容的包边界组合，覆盖公式、围栏开始和结束、UTF-8 多字节边界。流内发送真实协议所需的开始、正文 delta、关闭及消息终止事件。提前断开用单独 fixture。 [DeepSeek 流式协议](https://api-docs.deepseek.com/guides/anthropic_api/#streaming-and-token-usage)

每个 fixture 使用固定题目及稳定断点，可以暂停在卡片已闭合和整条回复未结束之间。用例控制释放下一段，取得 DOM 和交互断言。截图在看到控件的预期选中值、KaTeX 节点及相邻正文后采集。重复录制使用同一版本和 viewport。ZIP 合成备份用于保存后历史或候选包兼容检查，其证据范围为重开渲染。

候选实施应保留三个可重复运行的用例、视觉截图索引、真实模型的结构化结果和回退检查。现有 `scripts/smoke-webview.mjs` 含正常发送流程与固定等待，可参考 Chrome 调试连接，实际由受控输入与状态断言重新组织。
