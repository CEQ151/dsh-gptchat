# T40 普通路径接口说明复核

> **2026-12-15 · 独立复核 · 退回**
>
> 审核人：Grok Build。只读 `codex/intelligent-ui-integration` 的 `c5d7061d26d0781dfedff4add624622bf0e0e3d3`。产品变更为 `e62efa495efddd4d672b0990a14b80535f9229ca`，基线为 `1152dd21c0c25e1912e053078672ce896ce0c3de`。候选记录是 `docs/plans/t40-candidate.md`。在该工作树执行 `node scripts/p1-t11/check-prompts.mjs`，退出码 0。没有改产品、引擎或提示词，没有查看隐藏题，没有发起真实模型请求，没有推送，也没有安装到用户环境。没有重跑浏览器回放和 `npm test`。

## 1. 结论

**退回。** 新增句子只进入普通生成的默认说明，表达风格、公式排版和首要策略的原文未改，精修与补图的默认回退也不含这句。退回原因是这句和同一条普通说明里的既有 `ui` 铁律冲突：一边禁止 HTML 与 `<script>`，一边要求先写 `<section>` 和 `<script>`。

## 2. 已核对并且成立的部分

补丁 SHA-256 为 `f13870589e00ac46de1bfc5d9b9d3379a89f0c4a0a811ca3674a38f1e571421e`。`webview/dist/static/js/main.ba07c663.js` 为 `76ba0624bb4785a8295570dbb426343ac4eb65162f00ab19f32e96e8660d057d`。两枚都与候选记录相同。相对基线补丁，新增文件只有 `src/services/chat/directUiPrompt.ts`。`【表达风格】`、`【首要输出策略`、`【公式排版】` 和 ` ```ui ` 铁律正文在两份补丁中的对应片段逐字相同。构建产物里新句子和铁律各出现 1 次。

普通路径的默认值改为 `DIRECT_UI_PROMPT`（`store.ts` 1874 行）。它等于原 `GENERATIVE_UI_SYSTEM_PROMPT` 再加一句话（`directUiPrompt.ts` 4–5 行）：

```text
自定义交互用 ui 围栏。纯 JS 取 document.getElementById("dsui-root")；HTML 片段先写 <section id="card"></section>，再在 <script> 中取该元素。用同一状态更新按钮 aria-pressed、SVG 和读数；读数用 DSUI.readout(独立子元素,[{value:"结果"}])，勿传整卡。
```

设置页交互项展示的就是这份普通默认值（`SettingsDialog.tsx` 604 行）。保存时若正文与该默认值相同，则删除本地键（634 行）。显式保存的其他文本，包括空串，仍写在共用的 `interactive` 键上。

`check-prompts.mjs` 用内存存储依次覆盖默认、`LOCAL_TEST_ONLY`、空串和删除恢复，四行均为 OK。断言包括：

- 新句子只在「交互打开、非分段、本地键为空」的普通构造里出现（34 行）。
- 精修组合、补图 `system`、只重试第二个目标的 `system`、分段规划和禁用构造都不含这句（35–36 行）。
- 补图与这次重试的 `system` 相同；重试用户消息只有 `second`。
- 本地键有值时，普通路径和补图路径都改用该值，不再使用各自默认。空串同样覆盖。

精修默认回退仍是 `readPrompt('interactive', GENERATIVE_UI_SYSTEM_PROMPT)`（`store.ts` 2435 行）。补图默认回退仍是 `GENERATIVE_UI_RENDERING_PROMPT`（`progressiveVisual.ts` 490 行）。分段仍读 `visualPlanning`。这三处默认值都不含新句子。脚本没有发请求，也没有调用真实的精修请求函数；它核对的是与 `refineSystemPrompt` 相同的 `appendGenerativeUiPrompt` 组合。

## 3. 退回原因：新旧指令冲突

普通默认说明先整段包含 `generativeUi.ts` 91–92 行，再接新句子。同一条发给模型的说明里有两套相反写法：

| 位置 | 对 ```ui``` 的要求 |
|---|---|
| 91 行铁律 | 免 HTML、CSS 和 `<script>`，直接写合法 ES6 |
| 92 行 | 交互用 `DSUI.lab`，或 `DSUI.controls` 加 `DSUI.readout([{eq}])` |
| `directUiPrompt.ts` 5 行 | 自定义交互仍用 `ui` 围栏；HTML 片段先写 `<section id="card">`，再写 `<script>`；读数是 `DSUI.readout(独立子元素,[{value:"结果"}])`，不要把整卡传进去 |

铁律覆盖所有 `ui` 围栏，新句子也覆盖自定义交互的 `ui` 围栏。HTML 入口无法同时遵守「不要写 `<script>`」和「先写 `<section>` 与 `<script>`」。读数也有两种形状：只传 `[{eq}]`，或把 `{value}` 写到独立子元素。候选记录已写明回放不能判断模型会选哪一套。本次没有新的模型输出可以消解这处冲突。

纯 JS 的 `getElementById("dsui-root")` 与「直接写 ES6」可以同时成立。冲突集中在 HTML 片段和两种 `readout` 调用。

## 4. 不构成退回的共享行为

用户若把设置里看到的普通默认说明改一字再保存，保存的是整段本地值，补图、重试和精修都会读到这段，其中可以含有新句子。这是原有的同键覆盖，候选说明和设置提示已经写明。未保存时，这三路默认值仍然没有新句子。关闭交互后，普通构造不读取该键。

表达风格仍由 `RESPONSE_STYLE_PROMPT` 单独拼接，本次片段与基线相同。没有改输出风格提示词的正文。

## 5. 交给下一份修订

先让普通说明里的 `ui` 铁律和新增句子对 HTML、`<script>`、读数参数使用同一套规则，再重新跑 `check-prompts.mjs`。隔离、风格原文和默认值哈希不必为此重做。修订前不要把候选记成 T40 通过。
