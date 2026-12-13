# T00 版本指纹与安装内容核对

> **待复核 · 2026-12-13 · GPTChat 3.0.0 候选**
>
> 执行：Zcode。复核人：待指派。全部为只读核对，没有改动仓库、引擎、提示词或已安装的插件。
>
> 机器可读的完整输出保存在证据根批次的 `t00/fingerprint/`，路径与摘要见 [t00-permissions-recovery.md](t00-permissions-recovery.md)。

## 1. 结论

- 开工基线与指派一致：`003303ab`，工作区干净，没有被忽略的残留输入。
- 调研基线 `e76831b` 到开工 SHA 只有一个文档提交，受保护文件、引擎、补丁和构建产物都没有变化。
- 前端输入闭环：已提交的补丁，与「上游 + 该补丁 → 干净副本里的 vendor 源码 → 反向生成补丁」得到的结果字节相同。
- 已安装的插件就是基线包：Desktop 配置里的 `dsh-gptchat@3.0.0` 与基线源码 189 个打包文件逐一相同，在基线上重新 `npm pack` 得到的 tarball 与当初安装用的 tarball 字节相同。
- 基线可以重建：在隔离副本里从固定上游和已提交补丁构建，得到的 `webview/dist` 与已提交产物 165 个文件逐一相同。

## 2. 根仓

| 项 | 值 |
|---|---|
| 工作树 | `~/.codex/worktrees/intelligent-ui-zcode/chat-in-dsh`（共享仓库在 `~/Documents/chat-in-dsh`） |
| 分支 | `codex/intelligent-ui-zcode` |
| HEAD | `003303ab3c63ceb9e005e3e7526e32fe7db7468a` |
| tree | `ed98448ed919ab1e29e4b98020f1a2842c34e3e3` |
| 包版本 | `3.0.0`；`CHANGELOG.md` 记为「未发布 — 3.0.0 候选」 |
| 已跟踪文件 | 251 个 |
| 未提交改动 | 无 |
| 未跟踪与被忽略文件 | 无。工作树里没有 `node_modules`、`vendor` 或构建残留 |
| 已跟踪文件清单摘要 | `t00/fingerprint/root-tracked-files.sha256` |

`e76831b..003303a` 的差异是 1 个提交、13 个文件（+563 / −33），全部在 `AGENTS.md` 与 `docs/` 下。对 `webview`、`client.js`、`src`、`index.js`、`package.json`、`test`、`scripts` 取差异，结果为空。

同一仓库里还有其他工作树（`intelligent-ui-grok`、`intelligent-ui-visuals` 同在 `003303a`，主检出在 `codex/dsh-030-compat` 的 `95e486a`）。本任务只读自己的工作树，没有进入其他工作树。

## 3. 前端输入

| 项 | 值 |
|---|---|
| 上游 HEAD | `cdf9617c5f265d58e0e1805635b2c10a3d41284d`（chat-demo v0.1.4） |
| 集成补丁 | `webview/patches/0001-dsh-integration.patch`，2,697,408 字节 |
| 补丁 SHA-256 | `cce2683ac2ef16c0cffef7fa7c83be8252c6072cbb0f23c8db7f6aa79899077a` |
| 补丁 patch-id | `95a8a5afd21d3572989a9c3aa33c69941d0d8ddc` |
| 前端主文件 | `webview/dist/static/js/main.45ff65ac.js`，1,164,094 字节 |
| 主文件 SHA-256 | `a49fbbea3e7e7adcdd2c45f86ac25f5f92465c5655fad782614884703f7b93d4` |
| `webview/dist` | 165 个文件，清单摘要 `aaebda85f973b881375f51648b83f6e5ad8ead726558cb096cc2646903afccf6` |
| 应用补丁后的 vendor 源码 | 221 个文件，清单摘要 `c6c67536598fa4b868b67a61706b0b0fd6c0cce7f47c1b6c5a1d403821b82fd2` |
| 补丁触及的文件 | 126 个（75 个修改，51 个新增） |

主文件摘要与计划 2.1 节记录的调研值相同。vendor 清单不含 `.git`、`node_modules` 与 `dist`，各执行人交付差异时以它为快照。

**闭环核对**：在隔离副本里 `git add -A` 后执行 `git diff --cached --binary`，输出与已提交补丁字节相同，再 `git reset`。因此「上游 + 已提交补丁」与 vendor 实际状态之间没有未登记的差异。

## 4. 受保护文件与引擎文件指纹

以下摘自应用基线补丁后的 vendor 源码。输出风格提示词分布在 `systemPrompts.ts`、`generativeUi.ts` 与 `progressiveVisual.ts`，任何任务交付后这 12 个文件的摘要都应保持不变，除非用户明确授权。

| 文件（`webview/vendor/chat-demo/` 下） | SHA-256 |
|---|---|
| `src/services/chat/systemPrompts.ts` | `265253b8a604ceaa32a700c22980ed3c14e791ffd3592071bc1e1899c00d481c` |
| `src/services/chat/generativeUi.ts` | `45ba26fd031937043621d9be2b0fd85a5c3bf65c9f77f474731b2f0a224e4a37` |
| `src/services/chat/progressiveVisual.ts` | `321ab17a1850872ee114b4c1858c803b738e6de71e78815e1b6c1eea68fa2295` |
| `src/services/chat/customInstructions.ts` | `c059889ecee7fcc6a1952a730d26349a7dc0d39e4055d284a59de7d36689f84a` |
| `src/services/chat/pythonSandbox.ts` | `4a1fbfbcadff977b2a82b9eacdf82c86575f757d071c73221110f2433c95e606` |
| `src/services/chat/requestTools.ts` | `80127b49bbf6f25d3d0e81b84c34b05b67b1c036ea0de9f1aa3b323db38c7a2d` |
| `src/services/chat/progressiveVisualRunner.ts` | `79a3649c39a6a1ceee6d22632dfd355b16866b6af166a8e3866e408f88497ddc` |
| `src/services/chat/store.ts` | `f6e97dc699a1bf6426415deeb88c26ff14626134d2d61f226d12b96cdd961da3` |
| `src/services/markdown/generativeUiRunner.ts` | `ecd4970dd3adf91772a9d15e32373bede9eb768e54c8f888aeba753f98b10c54` |
| `src/services/markdown/visualCard.ts` | `386273bcf93c01a4ebf9a66c7ef79617a9b68e1eb003c51aa80a0dee9bc56c42` |
| `src/services/markdown/parse.ts` | `8dc78c76485c645835e0bedb3bb08322f5d0492c3448617cf5585f43d2dab790` |
| `src/services/markdown/normalizeMath.ts` | `82225965cef2ac2d80c6c69c0128280b6af1501456a5f1a2266296e8cc482434` |

价目表所在的 `src/services/chat/usageBreakdown.ts` 为 `d4e5eeb054caeeae2f88d125fd1becff7b7399c0632b7a99994f8ab2219d460b`。

## 5. 已安装内容对源码

| 项 | 值 |
|---|---|
| 宿主 | DSH Desktop `0.3.0-rc.1`（`/Applications/DeepSeek Harness.app`） |
| 已安装插件 | `~/.dsh/profiles/desktop/node_modules/dsh-gptchat`，版本 `3.0.0`，189 个文件 |
| 安装来源 | 本地 tarball `dsh-gptchat-3.0.0-intelligent-ui.tgz`，2,861,832 字节 |
| 原包 SHA-256 | `a2c6b402dc91581340e893bb4298cbb90fc9fe3afe435711f7e40f7c4a7a0961` |
| 基线重新打包 | `npm pack` 于 `003303a`：189 项，2,861,832 字节，SHA-256 与原包相同 |
| 逐文件比较 | 基线源码、已安装目录、原包解包结果三方 189 个文件全部相同；安装目录没有清单以外的文件 |

核对范围只有 Desktop 配置。`web` 与 `headless` 配置没有安装本插件。Desktop 配置里另有 8 个其他插件，名称没有写进仓库，只说明一点：实验必须使用全新创建的隔离配置，不要复制真实 Desktop 配置。

核对过程中只读取了插件目录与版本信息，没有读取会话、附件、凭据或官网登录态。

## 6. 工具与宿主版本

| 项 | 值 | 备注 |
|---|---|---|
| Node | `v26.8.1`（`/opt/homebrew/bin/node`） | CI 用 Node 22，`engines` 要求 ≥ 22.15 |
| npm | `11.19.0` | |
| pnpm | `11.25.0` | **本机没有全局安装**，也没有 `corepack`。本次装在临时目录后加入 `PATH` |
| git | `2.54.0`（Apple Git-157） | |
| rspack | `@rspack/core`、`@rspack/cli` 均为 `2.0.2` | 来自 vendor 锁定依赖 |
| TypeScript | `7.0.2` | 同上 |
| 系统 | macOS 27.3（26C60），arm64 | |
| Chrome | `159.0.8154.58` | 截图与界面冒烟用 |
| DSH Desktop | `0.3.0-rc.1` | 宿主运行时在 `Resources/app/dsh`，包名 `@deepseek-ai/dsh-desktop-runtime` |
| Desktop 自带 Node / pnpm | `24.22.3` / `11.28.5` | 在 `Resources/runtime/` |
| Cordis | `4.2.0` | Desktop 随附 |
| PATH 上的 `dsh` | `0.2.1-alpha.2` | 全局 npm 安装，**比 Desktop 旧** |

## 7. 重建探针与基线测试历史

全部在隔离副本里执行，副本由保留的 git bundle 克隆而来，见 [恢复演练](t00-permissions-recovery.md#4-恢复演练记录)。

| 步骤 | 结果 |
|---|---|
| `npm run prepare:webview` | 退出 0，2 秒；vendor HEAD 为 `cdf9617c`，120 条状态记录（75 修改、45 个未跟踪条目） |
| `npm run build:webview` | 退出 0，1 秒；pdf.js 动态依赖 1 条警告；构建后副本 `git status` 为空 |
| `pnpm --dir webview/vendor/chat-demo type` | 退出 0 |
| `npm pack --dry-run` | 189 项；tarball 完整性 `sha512-Q985X2N+k0mGPAfBQyAJHbGNYyCSUbSUSA5cJJcoFuU4G2XWoi/DJxtvBG78a5MT5Be602E6zwjTKIjLmN/s+g==`，与工作树相同 |
| `npm test`，vendor 已准备 | 136 项：131 通过、0 失败、5 跳过 |
| `npm test`，未准备 vendor | 136 项：104 通过、0 失败、32 跳过 |
| `npm test` 含本次新增测试，vendor 已准备 | 158 项：153 通过、0 失败、5 跳过，跳过项同上 |
| `npm test` 含本次新增测试，未准备 vendor | 158 项：125 通过、0 失败、33 跳过 |
| 真实宿主集成测试 | 通过。`DSH_GPTCHAT_HOST_ROOT` 指向 Desktop 的 `Resources/app/dsh`，Desktop 自带 Node 与 PATH Node 各跑一次 |

跳过的 5 项是 1 项真实宿主集成（未设环境变量时跳过）和 4 项需要受管 Python 运行时的沙箱测试。未准备 vendor 时另有 28 项跳过：27 项是基线就有的，原因是「vendor 源码不存在」或「需要 `npm run prepare:webview`」；1 项是本次新增的价目表核对，它要读 vendor 里的 `usageBreakdown.ts`。因此**在全新工作树里直接跑 `npm test` 全绿并不代表前端逻辑被测过**，复核前必须先准备 vendor。

含新增测试的两行是 2026-12-13 交接前的最后一次运行，日志在证据批次 `t00/fingerprint/` 的 `npm-test.p0-iso.log` 与 `npm-test.worktree-p0-novendor.log`。新增的 22 项全部属于 `test/evidence-batch.test.js`。同一时刻的 `npm pack --dry-run` 仍是 189 项，大小、shasum 与完整性都与基线相同，新增的脚本、测试、样例和文档都不在发布包里。

作为对照，[2.0.1 适配记录](../dsh-030-compat.md) 当时是 125 项、121 通过、4 跳过；基线不同，两次数字不能互相替代。

## 8. 已提交、未提交和未跟踪的输入

| 类别 | 内容 |
|---|---|
| 已提交 | `003303a` 的全部 251 个已跟踪文件，含补丁、`webview/dist`、宿主代码与测试 |
| 未提交 | 无 |
| 未跟踪（含被忽略） | 无 |
| 仓库之外、会影响重建的输入 | 上游提交 `cdf9617c` 的 Git 对象（GitHub）；vendor 锁定依赖（npm registry）；构建用的 pnpm 11.25.0（临时目录）；宿主集成测试用到的 Desktop 运行时 |

## 9. 复核命令

在工作树根目录执行，全部只读：

```bash
git status --short --branch
git rev-parse HEAD 'HEAD^{tree}'
git status --porcelain --ignored | wc -l                        # 期望 0
shasum -a 256 webview/patches/0001-dsh-integration.patch \
  webview/dist/static/js/main.45ff65ac.js
git diff --stat e76831b 003303a -- webview client.js src index.js package.json test scripts   # 期望为空
npm pack --dry-run --json | jq '.[0] | {entryCount, size, integrity}'
```

准备上游与构建只在隔离副本里做，不要在共用的工作树里留下 vendor：

```bash
npm run prepare:webview
git -C webview/vendor/chat-demo rev-parse HEAD                   # 期望 cdf9617c…
(cd webview/vendor/chat-demo && find . -type f \
  -not -path './.git/*' -not -path './node_modules/*' -not -path './dist/*' -print0 |
  LC_ALL=C sort -z | xargs -0 shasum -a 256) > vendor-patched-files.sha256
shasum -a 256 vendor-patched-files.sha256                        # 期望 c6c67536…
npm run build:webview && git status --porcelain | wc -l          # 期望 0
```

## 10. 缺口

- **pnpm 没有全局安装**。`prepare:webview` 直接调用 `pnpm`，新 Agent 在干净机器上会卡在第一步。本次的绕法是装到临时目录再加 `PATH`，没有改用户环境，也没有改构建脚本。
- **PATH 上的 `dsh` 是旧版** `0.2.1-alpha.2`，Desktop 是 `0.3.0-rc.1`。[混合图文宿主回放](../../testing.md#混合图文宿主回放)用的 `dsh plugin --profile web add` 与 `dsh web` 会走 PATH 上的旧版。T11 开始前要先决定回放用哪个运行时。
- **Node 版本与 CI 不同**：本机 26.8.1，CI 22。基线测试在 26 上通过，没有在 22 上重跑。
- **4 项 Python 沙箱测试未验收**：需要受管运行时，本次没有准备。沿用 2.0.1 记录的说法，这些能力在 3.0.0 基线上未重新验收。
- **基线没有时延分布**。测试历史只有通过与否，没有真实生成的首屏与稳定时延，第 7.1 节的时延上限只能先登记提案值。
