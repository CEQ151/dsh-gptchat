# T20 契约复审

> **2026-12-15 · 复审 · 可以冻结**
>
> 审核人：Grok Build。只读 `codex/intelligent-ui-integration` 的 `42371acd0f01ce7c39d129cf59b941ad5955b0c6`，文件是 `docs/plans/t20-route.md`。在该工作树执行 `node scripts/p1-t11/check-prompts.mjs`，退出码 0。没有改产品、引擎或提示词，没有查看隐藏题，没有发起真实模型请求，也没有推送。

## 1. 结论

**T20 可以冻结。** 范围是修订稿写明的那一份：普通回答里手写的 `ui` 围栏，入口只保留已回放的 E 和 T。不引入新字段，P3 仍无实施项。这份约定不是现有系统提示，也不写入产品。

上次退回的两项已经关上。修订稿改为写明 E、T 用 `innerHTML` 拼入计算结果，不再要求 `textContent` 或固定数据。它同时把约定限在普通路径，并写明规划、补图、重试、精修、函数图和原生卡不采用这套示例。

脚本输出四行，依次是 `default OK`、`LOCAL_TEST_ONLY OK`、空标签的 `OK`、再一次 `default OK`。对应默认、自定义、空串、删除后恢复。

## 2. 脚本实际核对了什么

`scripts/p1-t11/check-prompts.mjs` 用内存里的 `localStorage`，没有读浏览器存储，也没有发请求。它对 `interactive` 依次保存 `null`、`LOCAL_TEST_ONLY`、空串、再 `null`。

每一组都检查：

- 普通构造 `composeChatSystemPrompt(..., { interactive: true, staged: false })` 是否含整段默认说明、绘图说明或 `LOCAL_TEST_ONLY`，结果与「自定义值 ?? 完整默认说明」一致。
- 补图 `buildVisualPhaseRequest` 的 `system` 用同一标准，对照的是「自定义值 ?? 仅绘图说明」。
- 只重试 `second` 时，`system` 与整份补图相同；用户消息含 `DS_VISUAL_ITEM: second`，不含 `first`。
- 规划构造含阶段一默认说明，且不含 `LOCAL_TEST_ONLY`。
- 禁用构造 `interactive: false` 不含上述三段文字。

因此，同名本地值会整段换掉普通路径和补图路径各自的默认说明，空串也算一份本地值。删除该键后，两路回到不同默认：普通是原生卡加绘图，补图只有绘图。阶段一不读这个键。

脚本把开关直接传进构造函数，没有跑用户意图识别。它没有调用精修函数，也没有组装历史消息。路线稿把这两项留给上次路径审计，本次脚本不能把它们记成已测。

## 3. 原退回项

**示例与契约不一致。** `t20-route.md` 现在写：E 把按销量算出的金额和条宽拼进 SVG，T 把停留分钟、条宽和标签位置拼进去，输入来自预设选项。这与 `docs/eval/p1-t10/E.md` 第 14 行、`T.md` 第 16 行的 `innerHTML` 一致。外部字符串仍未测试，冻结范围就停在预设选项。

**约定被当成已发送的系统提示。** 修订稿写明它只描述普通回答中的手写 `ui`，不是系统提示原文。场景点仍是单独的故障对照：对象用 `at` 和 `symbol`。提示里的坐标占位 `p` 不是被拒绝的对象键。

**三种兼容只有结论、没有边界。** 修订稿把边界写进了表：

| 情形 | 冻结时采纳的判断 | 不纳入冻结的部分 |
|---|---|---|
| 旧客户端读新回复 | 仍是现有 `ui` 围栏，没有新字段。正文保留关键结果 | rc.1 与 rc.2 只说明宿主版本，不同插件版本未测 |
| 新客户端读旧回复 | 不改存储。后续请求按本轮重新拼接；`ui` 源码可以留在历史正文里 | 尚未做跨版本导入 |
| 用户自定义 | 脚本证实 `interactive` 覆盖普通与补图两套默认，含空串；删除后各自恢复。阶段一读 `visualPlanning` | 精修也读这个键，但本次脚本未调用精修 |

## 4. 共享提示对普通路径的影响

普通路径在交互打开且本地没有 `interactive` 时，发送身份或自定义指令、首要策略、`GENERATIVE_UI_SYSTEM_PROMPT`、公式排版和表达风格。`systemPrompts.ts` 57 行的回退是这份完整说明。

同一个键还有两处不同回退：

- 补图和手动重试，`progressiveVisual.ts` 490 行，回退只有 `GENERATIVE_UI_RENDERING_PROMPT`。
- 精修，`store.ts` 2434 行，回退又是完整的 `GENERATIVE_UI_SYSTEM_PROMPT`，并且 `enabled` 固定为 true，不跟随普通开关。

所以：

- 把最短约定写进 `GENERATIVE_UI_SYSTEM_PROMPT` 或 `GENERATIVE_UI_RENDERING_PROMPT`，会在未改本地值时进入精修，后者还会进入补图和重试。这超出普通路径。
- 本地只要保存了 `interactive`，包括空串，普通路径整段改用本地值，默认说明里的新句子不会出现。阶段一仍然不受这个键影响，脚本已看到规划文本不含 `LOCAL_TEST_ONLY`。
- 关闭交互后，普通构造不读取该键。不能用普通开关推断精修是否仍带接口说明。

## 5. T40 最短技术契约草案

只给普通路径，供以后写入普通构造的 `staged === false` 分支。不要写入上述两个共享常量，也不要写入产品。

```text
手写 ```ui``` 时：纯 JS 取 dsui-root；HTML 先写 section，再在 script 中取该元素。对独立子节点调用 DSUI.readout(element, [{value: string}])，不要把整卡当作读数容器。同一个下标同时更新 aria-pressed、innerHTML 中的图形和 value。金额、条宽、停留分钟和标签位置来自该下标的预设计算。
```

这段只在交互开关打开、且本地没有 `interactive` 覆盖时，跟在现有普通说明之后。有本地值或空串时不追加。规划、补图、重试、精修、禁用和历史投影都不使用这段。用户要求纯文字或原始格式时，沿用现有的跳过规则。

## 6. 冻结之后仍分开记录

键盘仍只覆盖聚焦后的 Enter、Space、Enter。固定回放不是真实生成。旧插件版本和跨版本导入没有这次的新证据。意图识别、精修调用和历史消息组装不在 `check-prompts.mjs` 的断言里。
