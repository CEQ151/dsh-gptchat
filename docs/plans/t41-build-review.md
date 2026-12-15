# T41 构建、包内容与离线回放独立复核

> **退回（保护文件授权与回滚证据） · 2026-12-15 · GPTChat 3.0.0 候选**
>
> 复核人：ZCode。只读 `codex/intelligent-ui-integration` 的 `c5d7061`、基线 `1152dd2`、产品变更 `e62efa4`、已准备的 `webview/vendor/chat-demo`，以及证据目录 `/Users/cabbage/Documents/gptchat-intelligent-ui-evidence/p1-revised-20261215`。未修改产品、引擎、提示词或补丁；未查看隐藏题；未发真实模型请求；未安装到用户环境；未推送。

## 1. 结论

**退回。** 构建、包内容和离线回放本身通过，但最终验收被两个问题阻断：

1. **受保护文件被修改，缺少授权记录。** `e62efa4` 修改了 `webview/vendor/chat-demo/src/services/chat/store.ts`。该文件属于 P0 的 12 个受保护文件；实测 SHA-256 从 T00 登记的 `f6e97dc…` 变为 `f1da5773…`，差异仅为导入 `DIRECT_UI_PROMPT` 并把普通构造的 `interactive` 默认值从 `GENERATIVE_UI_SYSTEM_PROMPT` 换成 `DIRECT_UI_PROMPT`（两处）。其余 11 个受保护文件摘要未变。当前 `t40-candidate.md` 没有用户明确授权此文件的记录，且 `t20-contract-recheck.md` 第 62 行明确写“不要写入上述两个共享常量，也不要写入产品”；`t40-candidate.md` 的“引擎不变”与实测不符。若 e62efa4 是用户明确授权的产品变更，应在复核记录中补授权依据；否则这项不能通过 P4 的“受保护提示文本及跨路径实际拼接无未授权变化”门槛。
2. **候选回滚没有证据。** 本批只有候选包，没有候选包→基线包的隔离档恢复、旧对话读取或卸载/回装记录；T00 的基线包仍在保留件中，但候选回滚属于 T60 的演练，当前不能记为通过。用户要求的“回滚”核对应保持未验证/阻塞，而不是通过。

## 2. 构建与包内容（通过）

- 独立在临时副本重跑 `npm run build:webview`（使用 DSH 自带 pnpm `11.28.5`），退出码 0；只有 PDF.js 的 1 条既有构建警告。临时构建产出的 `webview/dist` 与 `c5d7061` 工作树逐文件无差异，补丁仍为：
  - patch SHA-256 `f13870589e00ac46de1bfc5d9b9d3379a89f0c4a0a811ca3674a38f1e571421e`
  - `main.ba07c663.js` SHA-256 `76ba0624bb4785a8295570dbb426343ac4eb65162f00ab19f32e96e8660d057d`
  - `webview/dist/index.html` SHA-256 `11b5d3dbc30872ee162c090bc94f37cc955cf811f6033f8fec53be52aad5e34e`
- `dsh-gptchat-3.0.0.tgz`：189 项，2,862,086 字节；SHA-256 `043f54c8ed603cb52599198f481a139e7e28da37e563976140bd585562ef8400`，SHA-1 `46a06681f399be4ee3350c826d11dab21c0d4f50`。当前工作树 `npm pack --dry-run --json` 的条目数、大小、SHA-1 与 tarball 完全一致；tarball 文件清单与 dry-run 一致，包内 `main.ba07c663.js`、`index.html`、`package.json`、`index.js`、`client.js` 均与候选工作树相同。
- 包包含 `LICENSE`、`webview/dist/LICENSE`、Inter/KaTeX/pdf.js 许可证和 `src/python-requirements.txt`；版本仍为 `3.0.0`。包内主文件包含新增说明字符串及 `dsui-root`，说明候选构建确实包含 e62efa4 的产品变更。
- 与 P0 基线包对比：条目数同为 189，包内只有前端主文件从 `main.45ff65ac.js` 换成 `main.ba07c663.js`（其余清单相同）；大小从 2,861,832 变为 2,862,086 字节。

## 3. 离线回放（通过）

`directrc1` / `directrc2` 各 67 个文件：32 PNG + 33 JSON（含 manifest）+ 2 个 `output.txt`；manifest 分别为 DSH `0.3.0-rc.1`/`0.3.0-rc.2`，Chrome `159.0.8154.59`，`head=e62efa4…`，patch `f138705…`，`mode=t12`。

- `node scripts/p1-t11/verify.mjs directrc1` 与 `directrc2` 均退出码 0，分别报告 `t12 32`。
- E/T 的 `output.txt` 与 `9d089f6`/当前候选的 `docs/eval/p1-t10/E.md`、`T.md` 逐字节一致（1479 / 1684 字节）；两版输出相同。
- 独立逐格复算 64 格：读数、标题、按钮、主题、内容宽 320/626、`scroll <= viewport`、PNG 尺寸与状态变化通过。`reset.json` 8/8 与 initial 深相等；`reset.png` 与 initial.png 非逐字节相同，但差异只在按钮行的键盘焦点环（与上一批 T12 键盘结果一致），不是读数或图形未复位。
- 固定 SSE 使用 0 token，未发真实模型请求；`CHECK_DIRECT_UI=1` 的断言在 `replay.mjs` 中检查拦截的普通请求 `system` 包含新说明和 `dsui-root`，但证据目录不保存该请求原文，只能由脚本和运行结果共同证明，不能当作真实生成证据。

## 4. 测试与跳过

在候选工作树运行 `npm test`：**167 项，161 通过、0 失败、6 跳过**。跳过项：

1. 真实 DSH 0.3 运行时挂载、授权、HTTP 认证与卸载（未提供宿主运行时条件）；
2. 隐藏题摘要与封存核对（未设置 `T01_SEALED_DIR`，按设计跳过）；
3–6. 四项受管 Python/沙箱测试（需要 `DSH_GPTCHAT_TEST_HOME` 或 `DSH_GPTCHAT_TEST_PROVISION=1`）。

界面和分段相关的 39 项无跳过；这与 `t40-candidate.md` 的“161 通过、0 失败、6 跳过”一致。6 项跳过不能写成通过；其中宿主安装卸载、隐藏题和受管沙箱未验收，真实宿主行为仍属 T60 范围。

## 5. 回滚与待补证据

- T00 保留的基线包仍可用：`p0-zcode-20261213/t00/preserved/dsh-gptchat-3.0.0.tgz`，189 项，2,861,832 字节，SHA-256 `a2c6b402…`，主文件 `main.45ff65ac.js`。
- 本批未提供候选包回滚到基线包的隔离档演练、旧对话读取或安装/卸载记录；`t40-candidate.md` 没有回滚步骤。按计划这属于 T60，不能在 T41 中记为通过；用户要求的“回滚”核对应保持未验证。

## 6. 验收结论

- **构建、包内容、`directrc` 离线回放：通过**，证据为独立临时构建逐文件相同、`npm pack` 与 tarball 的 189 项/大小/SHA 一致、两版 `directrc` 各 32 格 `verify` 通过。
- **T41 整体：退回**，阻塞项为受保护文件 `store.ts` 的修改缺少明确授权记录（且与 T40 文档“引擎不变”及 T20“不要写入产品”冲突），以及候选回滚未演练。若用户确认 e62efa4 是明确授权的产品变更，应在 `t40-candidate.md` 或交接记录中补上授权依据，再单独复评该条与 T60 回滚；技术构建/包/回放证据本身无需重跑。
