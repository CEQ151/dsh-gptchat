# T20 契约复核与 T40 路径准备

> **2026-12-15 · 交叉复核 · 冻结稿退回**
>
> 审核人：Grok Build。只读 `codex/intelligent-ui-integration` 的 `fa56578b5252c20fc5f2b3b707605fad0c3197d2`，以及已打补丁的 `webview/vendor/chat-demo`。上游提交是 `cdf9617c5f265d58e0e1805635b2c10a3d41284d`，补丁 `cce2683ac2ef16c0cffef7fa7c83be8252c6072cbb0f23c8db7f6aa79899077a`。接口说明所在文件在准备后的工作树里，其中 `systemPrompts.ts`、`generativeUi.ts`、`progressiveVisual.ts`、`visualCard.ts`、`generativeUiRunner.ts` 相对上游是未跟踪文件，`store.ts`、`reply.ts`、`parse.ts` 有本地修改。行号以这次读到的工作树为准。
>
> 对照文档是 [T20 路线](t20-route.md) 和 [总计划 P2、P4](intelligent-ui-generalization.md)。没有改产品、引擎或提示词，没有查看隐藏题，没有发起真实模型请求，也没有推送。没有重开键盘回放目录。

## 1. 结论

**退回 `t20-route.md` 里的 R1 冻结稿。** 不因此改走 R2。四个读者动作的缺口都随示例修正消失，没有两个领域共用的引擎缺口，P3 仍没有实施项。

退回的是准备交给 P4 的那份接口子集。它要求动态文本用 `textContent`、SVG 只拼固定数据，但留下的 E、T 把算出来的数拼进 `innerHTML`。这份子集也没有出现在任一请求路径实际发送的系统说明里。旧客户端打开新回复、新客户端打开旧回复、用户自定义提示，路线稿写明尚未用回放验证；后两种在源码里会改变模型看到的说明，还不能算已经评估完毕。

下面第 3 节是只读核对的路径差异。第 4 节是可以按行号复现的差别。第 5 节是下一稿可以使用的最短契约，仍不要写入产品。

## 2. 为什么退回冻结稿

路线表本身成立。图层、周期、数量、约束分别对应 C、B、E、T。首轮退回的是符号、闭环和标注位置，修订后的图和句子已经对齐，见 [二审](t10-second-review.md)。场景点的历史失败是对象键：`generativeUiRunner.ts` 的 `normPoint`（2387–2400 行）只读对象的 `at` 和 `symbol`。数组写法 `[[坐标, 符号, 标签, …]]` 会被拆开，提示里的 `p` 在这里是坐标占位，不是被拒绝的键名 `{p, type}`。

冻结稿第 16 行与留下的示例不一致。E 的 `view` 把收入、成本和金额拼进 SVG 字符串（`docs/eval/p1-t10/E.md` 第 14 行）。T 把停留分钟拼进条宽和 `<text>`（`T.md` 第 16 行）。两例的读数字符串也由同一次计算拼出，再交给 `DSUI.readout`。它们没有使用 `textContent`。把这条写成已冻结契约，会把已经回放通过的 E、T 标成违规。

冻结稿第 14 行把最小集收成 E 和 T，C、B 改为回归样例。二审引用的是四段完整围栏。本篇没有重开 `keysrc1`、`keysrc2`，不把那 32 格当作本次新证据。即便那次回放通过，也不能补上「动态文本必须用 textContent」这一条，因为回放的正文就是现在的 E 和 T。

三种兼容情况还没有同一组样例：

| 情况 | 这次能从源码确定的事 | 仍缺的证据 |
|---|---|---|
| 旧客户端打开新回复 | 未读旧构建 | 旧包打开 E、T 围栏的结果 |
| 新客户端打开旧回复 | 后续请求按第 3 节重新拼系统说明；历史助手块按 `reply.ts` 投影 | 一份真实旧会话的请求体 |
| 用户自定义提示 | 普通、阶段一、禁用、重新生成走 `resolveSystemPrompt`；阶段二、重试、精修不走 | 设置里改过 `interactive` 后的三路原文对照 |

## 3. 各路径实际发给模型的说明

交互开关来自 `store.ts` 1814–1821 行：`loadGenerativeUi().enabled && allowsInlineVisual(问题)`。分段还要求深度思考、`navigator.locks`、问题同时像在求解和在要求配图，并且不是纯出图、续写或否定出图（`progressiveVisual.ts` 155–167 行）。`allowsInlineVisual`（136–139 行）只排除原始代码、围栏示例和明确不要图的说法；其余问题在开关打开时都会带上接口说明。

默认且本地没有改过提示时，系统说明按下表拼接。`readPrompt` 在 `systemPrompts.ts` 27–32 行：本地有同名条目就整段替换默认值。

| 路径 | 系统说明顺序 | 用户消息里的接口材料 |
|---|---|---|
| 普通生成 | 身份或自定义指令；首要输出策略；`interactive` 默认是原生卡加绘图说明；公式排版；表达风格；按开关加 Python、搜索 | 当前问题与历史投影。无单独出图框架 |
| 分段规划 | 同上，但用 `visualPlanning` 替换 `interactive` | 同上。阶段一要求本轮不写 `ui` 代码 |
| 分段补图 | 只有身份；`interactive` 的默认值改成绘图说明，不含原生卡；再加阶段二交付 | 原题截到 2000 字，正文经卡片摘要后截到 6000 字，加图规 JSON 和 ID 框架 |
| 手动重试出图 | 与补图相同 | 图规只留未完成 ID，框架也只留这些 ID |
| 重新生成回答 | 重新进入普通或分段规划，不走补图函数 | 原问题之前的历史，加上原问题 |
| 精修 | 身份加完整的原生卡与绘图说明，再加精修句。不看交互开关 | 单独一条用户消息：重绘规则、原题最多 600 字、正文最多 1200 字、当前代码 |
| 禁用 | 身份或自定义指令、公式排版、表达风格，以及仍打开的 Python 或搜索 | 无 Intelligent UI 说明 |
| 历史后续 | 系统说明按本轮问题重算，不回放旧的系统说明 | 旧助手正文见下一节 |

普通生成的拼接在 `systemPrompts.ts` 47–62 行，调用点是 `store.ts` 1869–1890 行。默认交互正文是 `generativeUi.ts` 100–101 行：`VISUAL_CARD_PROMPT`（`visualCard.ts` 150–158 行）接 `GENERATIVE_UI_RENDERING_PROMPT`（`generativeUi.ts` 82–98 行）。绘图说明教的是 `dsh-visual`、`DSUI.scene`、`DSUI.plot`、`DSUI.diagram`、`DSUI.lab`、`DSUI.controls` 和 `DSUI.readout([{eq}])`，以及 ` ```svg `。

阶段一默认是 `PHASE1_PROGRESSIVE_PROMPT`（`progressiveVisual.ts` 170–185 行）。它自带原生卡规则，允许当场交付 matrix、comparison、flow、mermaid 和 svg，并写明函数图、知识树和连续交互本轮不写 `ui`，只留槽位和图规。

补图和重试都调用 `buildVisualPhaseRequest`（`progressiveVisual.ts` 465–514 行）。自动补图的调用在 `store.ts` 2042–2049 行，手动重试在 2387–2395 行。两处的 `baseSystem` 都是 `getSystemPrompt()`，不含自定义指令、首要策略、公式排版和表达风格。第二参数 `readPrompt('interactive', GENERATIVE_UI_RENDERING_PROMPT)` 与普通路径共用键名 `interactive`，默认值却少了原生卡说明。

精修系统说明在 `store.ts` 2433–2436 行，请求在 2460–2467 行和 2536–2544 行。`appendGenerativeUiPrompt` 被写成 `enabled: true`。用户侧 `buildRefineWidgetPrompt`（`generativeUi.ts` 123–151 行）要求只输出一个围栏；不是 svg 时，第 139 行要求优先用 `DSUI.scene`、`lab`、`plot`、`diagram` 重写。用它精修 E 或 T，模型收到的指示是换成这些 API，而不是保持按钮、`#note` 和 `[{value}]`。

禁用时 `composeChatSystemPrompt` 不推入首要策略和交互说明（`systemPrompts.ts` 53–58 行）。提问里的否定或原始格式由 `allowsInlineVisual` 把同一次请求的 `interactive` 置为 false，即使设置仍是打开。

历史投影在 `reply.ts` 的 `toAssistantParam`（309–390 行），由 `toRequestMessages`（461–517 行）调用：

- 有 `visualPhase` 时去掉图规和槽位标记。
- 该轮原问题允许出图、且后续问题不像是在改图时，`summarizeVisualCards`（`parse.ts` 193–223 行）只替换 ` ```dsh-visual `。`ui`、`svg`、`mermaid` 源码留在助手正文里。
- 后续问题命中改图表达式（`reply.ts` 21–22 行）时，最后一条已交付的阶段二组件会附上完整源码（24–36 行、376–385 行）。否则只附种类、标题、id 和 goal。
- 原问题当时不允许出图时，不做 `dsh-visual` 摘要，正文原样进入请求。

`progressiveVisual.ts` 840 行的 `buildVisualHistoryProjection` 与上面逻辑重复，请求路径使用的是 `reply.ts` 里的私有函数。

## 4. 可复现差异

1. **同一个 `interactive` 键，三套默认正文。** 本地没有 `chat-demo:system-prompt:interactive` 时，普通和精修的默认是原生卡加绘图（`generativeUi.ts` 100–101 行，`store.ts` 2434 行），补图和重试的默认只有绘图（`progressiveVisual.ts` 490 行）。一旦设置里保存了这个键，三条路径都会换成同一段本地文本。
2. **阶段一禁止本轮写 `ui`，普通路径却用整段绘图说明鼓励写 `ui`。** 比较 `progressiveVisual.ts` 180 行和 `generativeUi.ts` 86–92 行。E、T 这种手写按钮围栏只可能出现在普通路径的模型输出里；阶段一的指令要求把它留到槽位。
3. **补图、重试不带原生卡说明，精修却带，并且用户消息另要求 scene/lab/plot/diagram。** 比较 `progressiveVisual.ts` 488–491 行、`store.ts` 2433–2436 行和 `generativeUi.ts` 136–139 行。
4. **自定义指令只进入 `composeChatSystemPrompt`。** `customInstructions.ts` 149–166 行的 `resolveSystemPrompt` 只在 `store.ts` 1870 行使用。补图、重试、精修的系统说明从 `getSystemPrompt()` 起头，不含昵称、职业和自定义指令块。
5. **首要策略、公式排版、表达风格只跟随普通、阶段一、禁用和重新生成。** 它们在 `systemPrompts.ts` 54–59 行。补图、重试、精修的系统数组里没有这三段。
6. **历史不重发接口说明。** 后续轮的系统说明按新问题现算。旧的 `ui` 源码会留在助手消息里，旧的阶段二源码默认不留，只留一行摘要。
7. **重新生成回答不是重试出图。** `regenerateReply`（`store.ts` 1219–1245 行）再次调用 `streamReply`。只有 `retryVisualPhase`（2317 行起）走补图请求，并且只补未完成 ID。图规无效时，`buildFallbackVisualSpec`（404–445 行）会把目标写成 scene、diagram 或 plot。

这些差异都在当前准备树上，不需要发模型请求。复现方式是沿上表的函数读拼接结果：普通和阶段一读 `composeChatSystemPrompt` 的 `parts`，补图和重试读 `buildVisualPhaseRequest` 返回值的 `system` 与 `messages`，精修读 `refineSystemPrompt()` 和 `buildRefineWidgetPrompt`，历史读 `toRequestMessages` 里助手块的 `text`。

## 5. 最短契约建议

下一份冻结稿只保留 E、T 已经回放通过的调用，并写明它目前只描述普通路径里手写 `ui` 围栏，不描述场景、函数图和原生卡：

1. 围栏语言是 `ui`。
2. 纯 JS 取 `dsui-root`。HTML 先写 `<section id="card">`，再在脚本里取这个元素。
3. 用独立的 `#note` 调用 `DSUI.readout(元素, [{value: 字符串}])`。读数元素不是整张卡。
4. 一个整数下标同时写按钮的 `aria-pressed`、图形和这句 `value`。句中的数来自同一次计算。

删掉「动态文本用 textContent、SVG 只拼固定数据」。E 和 T 没有这样做。若要加这条，先改示例并重新回放。

不要把这四条写进阶段一、补图、重试或精修的现有说明。阶段一写明本轮不写 `ui`。补图和重试教的是绘图 API 加 ID 框架。精修的用户消息要求优先改成 `DSUI.scene`、`lab`、`plot`、`diagram`。在授权改提示之前，示例集不能写成「这些路径都会看到 E 和 T」。

场景点继续沿用运行时：对象用 `at` 和 `symbol`；紧凑数组按 `normPoint` 的位置拆。不要把提示里的坐标占位 `p` 改成对象键。

关闭交互视图、用户要求纯文字或原始围栏时，不附加这四条。这与 `systemPrompts.ts` 53–58 行和 `allowsInlineVisual` 一致。

## 6. 交给下一份任务

修订冻结稿后再进入 P4 的示例写入。P3 保持不适用。T41 的浏览器执行、真实生成、旧客户端和改过本地提示后的三路原文，这次都没有跑。键盘证据维持路线稿自己的限制：只记录了聚焦后的 Enter、Space、Enter。
