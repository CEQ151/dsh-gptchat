# T00 权限清单、预算登记与恢复演练

> **待复核 · 2026-12-13 · GPTChat 3.0.0 候选**
>
> 执行：Zcode。复核人、决策人：待指派。版本指纹见 [t00-baseline-fingerprint.md](t00-baseline-fingerprint.md)。
>
> 本文登记的上限都是**提案**，经用户或协调人确认后才冻结。在此之前它们不构成任何真实请求的授权。

## 1. 权限清单与阻塞项

依据是 [AGENTS.md](../../../AGENTS.md) 的 Intelligent UI 修改边界与计划第 1 节的权限边界。计划本身不授予引擎修改、真实请求、发版或推送权限。

| 任务 | 需要的权限或输入 | 当前状态 | 结论 |
|---|---|---|---|
| T10 四个跨学科原型 | 读补丁后源码，在隔离副本构建，本地浏览器运行 | 具备 | P0 复核后可开始 |
| T11 回放与失败分类 | 隔离的 DSH 测试配置；需要决定回放用哪个运行时 | **部分具备**：PATH 上的 `dsh` 是 `0.2.1-alpha.2`，Desktop 是 `0.3.0-rc.1`；隔离测试档尚未创建 | 可开始，先登记运行时选择 |
| T12 接口对照稿 | 离线撰写，不写入产品 | 具备 | 可开始 |
| T20 路线决定与契约冻结 | 离线评审 | 具备 | 可开始 |
| T30、T31、T32 引擎实施 | 修改 Runner、渲染器、DSUI、解析、校验、容错、`store.ts`、`progressiveVisual.ts` | **未授权** | **阻塞**。需用户明确指定可改模块，并在授权记录里写清 |
| T40 接口说明与样例 | R1 路径可写；R2 扩展路径依赖 T30 | 部分具备 | R1 部分可开始，R2 部分阻塞 |
| T41 补丁、构建与兼容回放 | 只有集成人可以写补丁文件与生成 dist | 具备，不推送 | 依赖 T40 |
| T50 真实生成与配对重放 | 真实 DeepSeek 请求、费用、样本预算 | **未授权**。预算未确认；账户余额未核实 | **阻塞**。需用户确认预算与第 2 节的上限 |
| T51 盲评 | 两位评阅人与第三人裁决 | 人员未指派 | **阻塞**。需指派评阅人；隐藏题由评测人保管 |
| T60 宿主验证与回滚 | 隔离档可做；`GET /webchat/api/self-test` 含一次真实生成 | 部分具备 | 隔离档部分可做，真实生成部分阻塞 |
| 全部任务 | `push`、`npm publish`、tag、Release | **未授权** | 禁止 |
| 全部任务 | 输出风格提示词 | 冻结。12 个文件的摘要已登记 | 禁止修改；交付后复核摘要 |

T01 不在本次指派范围内。P0 通过条件里的「32 个唯一编号和 4 个独立回归编号齐备」属于 T01，**未运行**。

**禁止自动开展**的任务：T30、T31、T32、T50、T51，以及 T60 中的真实生成。其余任务也要等 P0 复核后由协调人放行。

## 2. 成本与时延上限登记（提案）

计划 7.1 节要求上限在开跑前由 T00 登记，事后不得放宽。基线没有真实生成的时延与用量实测，下面的数值只有量级依据，**未经校准**。请在确认前修改；确认后写入批次的 `decisions.md` 冻结。

| 项 | 提案上限 | 依据 | 触发后 |
|---|---|---|---|
| 单样本请求数 | 8 次 | 正文 1、工具轮 3、分段出图 1、精修 1、搜索 1、标题 1。引擎的 `MAX_TOOL_ROUNDS = 100` 是兜底，不是实验预算 | 记 `request` 异常，不自动重试，退回协调人 |
| 单样本等待 | 300 秒 | 分段出图自身总超时 120 秒，另留正文阶段余量。正文请求不带输出上限，这个上限同时约束费用；官方在请求 10 分钟未开始推理时会断开连接，300 秒留有余量 | 停止等待，记 `request` 或 `host` 超时，样本仍进分母 |
| 单批次估算费用 | 30 元 | 按虚构用量粗算，384 次约 5–22 元（`deepseek-flash`，高峰价），加约三分之一余量；不含工具轮与重试 | 暂停批次并报告，不自动续跑 |
| 首个可读 P90 | 15 秒 | 无实测 | 超出须退回决策 |
| 最终稳定 P90 | 单阶段 180 秒，两段式 240 秒 | 无实测 | 同上 |

用量粗算的来源是 [t02-evidence-format.md](t02-evidence-format.md#11-真实调用前的核对) 第 11 节。第一批不计分的开发题跑完后，应用实测值替换依据，但已确认的上限本身不放宽。

价目已于 2026-12-13 对照官方定价页，逐项一致。另有一个与上限直接相关的事实：前端和宿主都不给正文请求设 `max_tokens`，最坏可到官方的 384K tokens，约 3 元（`deepseek-flash` 高峰价）。费用没有硬上限，只能靠上面的等待上限间接约束。

## 3. 保留件

位置：`~/Documents/gptchat-intelligent-ui-evidence/p0-zcode-20261213/t00/preserved/`（证据根位置待确认）。`PACKAGES.sha256` 登记了全部四项。

| 文件 | 字节 | SHA-256 | 用途 |
|---|---|---:|---|
| `baseline-codex-intelligent-ui-zcode.bundle` | 10,911,343 | `172acf7a4fec61e78962d9b800026b407c47f9c3d227ee81ca1bf562e686c161` | 基线源码与完整历史。内含的 `refs/heads/codex/intelligent-ui-zcode` 在 P0 提交之前捕获，指向 `003303ab` |
| `dsh-gptchat-3.0.0.tgz` | 2,861,832 | `a2c6b402dc91581340e893bb4298cbb90fc9fe3afe435711f7e40f7c4a7a0961` | 基线包，在 `003303a` 上 `npm pack` 得到 |
| `original/dsh-gptchat-3.0.0-intelligent-ui.tgz` | 2,861,832 | 同上 | Desktop 实际安装用的原包副本 |
| `vendor-patched-src-upstream-cdf9617c-patch-cce2683a.tgz` | 1,002,783 | `0940c624bbf60a4b9231e12c89e840eb5bdba4a4b5364d9a53dd716089face7f` | 应用基线补丁后的 vendor 源码，不含 `.git`、`node_modules`、`dist` |

逐文件清单一并保留在 `t00/fingerprint/`：根仓 251 个已跟踪文件、打包 189 个文件、vendor 221 个文件、`webview/dist` 165 个文件，各一份 SHA-256 清单。

## 4. 恢复演练记录

**问题**：另一位 Agent 只凭保留件，能否在不访问个人会话、不依赖共享仓库当前状态的前提下，恢复出 P0 起点？

**做法**：演练脚本 `t00/recovery/recovery-drill.sh`（SHA-256 `fab1efe0345c0971b4e2c479c7b14563e2e12f4fd03c41a9390e0f5c8d4119e0`）在一个全新的临时目录里依次执行六步，预期值全部写死为登记值。带 DSH Desktop 参数时共 26 项核对，不带时 25 项。

| 步骤 | 操作 | 核对点 |
|---|---|---|
| 0 | `shasum -c PACKAGES.sha256` | 四个保留件摘要 |
| 1 | `git clone` bundle | HEAD、tree、工作区差异、251 个已跟踪文件、补丁与主文件摘要 |
| 2 | 解包基线包与原包 | 与打包清单比较；再直接对恢复出的源码逐文件比较 |
| 3 | 解包 vendor 源码快照 | 与 221 个文件的清单比较（离线路径） |
| 4 | `prepare:webview` 与 `build:webview` | 上游 HEAD、重新准备后的 vendor、反向生成的补丁、重建后工作区差异 |
| 5 | `npm test`、可选的真实宿主集成测试，读取三份测试历史日志 | 136 项、0 失败；宿主测试退出 0；隔离的 `DSH_HOME` 仍为空；日志可读 |

**结果**：2026-12-13 用当前脚本带 Desktop 参数完整执行两次，退出码均为 0，各 **26 项 PASS、0 项 FAIL**，耗时 9 秒与 10 秒，两份日志逐字节相同。不带参数另执行一次，**25 项 PASS、0 项 FAIL**，耗时 8 秒，与前者只差两行：宿主测试那一行换成 `SKIP`，汇总行少一项。两份日志登记在 `t00/recovery/`，文件名是 `recovery-drill.log` 和 `recovery-drill.no-desktop.log`。

当天早些时候首次执行时，脚本自身有一处缺陷：macOS 自带的 bash 3.2 把 `$f（` 里的多字节括号并进了变量名，`set -u` 因此报错。改成 `${f}` 后完整重跑。

**脚本的修订。** 早些时候的两次演练和一次冷跟随检查用的是 25 项的旧版，测试直接在默认环境下运行。读代码可以确认它们碰不到主目录：插件只在官网同步、导入和 Python 沙箱三类路由里用到主目录，基线测试里只有宿主集成测试会加载插件入口，它请求的路由都到不了这三类，测试加载的四个 Desktop 模块里也没有涉及主目录的代码。但这只是读代码得来的保证。冷跟随检查指出了这一点，脚本因此把第 5 步的 `DSH_HOME` 指到临时目录里的空文件夹，`npm test` 和宿主集成测试都在其中运行，并新增一项核对它在这一步之后仍为空。脚本也不再需要 `jq`。旧版脚本和旧日志保留在 `t00/recovery/`，文件名带 `before-dsh-home-isolation`；旧版脚本的摘要与当时登记的值相同。

```bash
bash <run-dir>/t00/recovery/recovery-drill.sh <run-dir> <scratch> <pnpm 所在的 bin 目录> \
  "/Applications/DeepSeek Harness.app/Contents/Resources/app/dsh" \
  "/Applications/DeepSeek Harness.app/Contents/Resources/runtime/primary-runtime/dependencies/node/bin/node"
```

后两个参数可以省略，省略时跳过真实宿主集成测试，结果是 25 项。

**指引的冷跟随检查。** 2026-12-13，另起一个没有执行人会话上下文的子 Agent，只拿到下一节指引当时的文字和批次目录，照做一遍：25 项 PASS、0 项 FAIL，整份日志与当时的登记日志逐字节相同，手工抽查三项相符。它对指引提了 14 条意见，都已改进下一节。其中两条要紧：一处引用在单独拿出的指引里落空；指引要求不读写 `~/.dsh`，却没有说明演练靠什么保证。它自述在跑脚本之前额外查看了脚本里的危险模式，所以不算完全「冷」。这次检查只说明指引能照着走通，不是第二人复跑。修订后的指引和 26 项的脚本还没有再做过冷跟随，也没有被第二人复跑。材料在 `t00/recovery/cold-follow/`。

### 第二人独立复跑

**状态：待第二人。** 第 4 节记录的执行和那次冷跟随检查都出自执行人一侧，不能替代执行人以外的人独立复跑。复跑只需要本小节和证据批次目录，约十分钟。

**要回答的问题**：只凭批次里的四个保留件，换一个人、换一套缓存，能否恢复出 P0 起点，并且与执行人登记的结果一致。

**前提**

- macOS，装有 bash、Node、npm、git、tar，能访问 `github.com` 和 `registry.npmjs.org`。项目要求 Node 22.15 及以上；演练只在 Node 26.8.1、npm 11.19.0、git 2.54.0 上跑过。
- DSH Desktop 可选。装了就带上它，多核对一项真实宿主集成测试，共 26 项；不带时共 25 项。
- 证据批次目录由协调人提供，放在任意位置。对它只读：不改任何已有文件，不推送。

**脚本会做什么**

- 只往 `<SCRATCH>/recovery/` 写文件，并且会先删除再重建这个目录，所以 `<SCRATCH>` 必须是全新的临时目录。连临时工具和抽查用的副本算在内，跑完后约 350 MB。
- 不读写 `~/.dsh`。恢复、解包、重建几步不涉及 DSH。第 5 步会加载真正的插件入口，它用环境变量 `DSH_HOME` 定位主目录，没设时才用 `~/.dsh`；脚本把这一步的 `DSH_HOME` 指到 `<SCRATCH>/recovery/dsh-home` 这个空目录，最后核对它仍是空的。脚本约一百行，建议先读一遍。
- npm 和 pnpm 照常写各自的用户级缓存（`~/.npm`、`~/Library/pnpm`、`~/Library/Caches/pnpm`），用的是你本机的 git 和 npm 配置。

**步骤**

所有命令在同一个终端窗口里执行，后面几步要用到前面定义的变量。在哪个目录执行都可以。

第 1 步，核对批次自身：

```bash
RUN="$(cd <批次目录> && pwd)"; echo "$RUN"          # 绝对路径，交回时附上
SCRATCH="$(mktemp -d)"; echo "$SCRATCH"
(cd "$RUN" && shasum -a 256 -c checksums.sha256 --status); echo "exit=$?"     # exit=0
```

第 2 步，把固定版本的 pnpm 装进临时目录，不改全局环境。执行人的机器没有全局 pnpm；你的机器有没有都按这一步来，版本才一致：

```bash
npm install --prefix "$SCRATCH/tools" pnpm@11.25.0; echo "exit=$?"     # exit=0
"$SCRATCH/tools/node_modules/.bin/pnpm" -v                              # 11.25.0
```

第 3 步，先看装没装 DSH Desktop：

```bash
DESKTOP_DSH="/Applications/DeepSeek Harness.app/Contents/Resources/app/dsh"
DESKTOP_NODE="/Applications/DeepSeek Harness.app/Contents/Resources/runtime/primary-runtime/dependencies/node/bin/node"
ls "$DESKTOP_DSH/package.json" "$DESKTOP_NODE"
```

两个文件都列出来了，就带着它们运行，结果是 26 项：

```bash
T0=$(date +%s)
bash "$RUN/t00/recovery/recovery-drill.sh" "$RUN" "$SCRATCH" "$SCRATCH/tools/node_modules/.bin" \
  "$DESKTOP_DSH" "$DESKTOP_NODE" > "$SCRATCH/recovery-drill.review.log" 2>&1
echo "exit=$?"
echo "seconds=$(( $(date +%s) - T0 ))"
```

提示找不到文件，就去掉最后两个参数运行，结果是 25 项：

```bash
T0=$(date +%s)
bash "$RUN/t00/recovery/recovery-drill.sh" "$RUN" "$SCRATCH" "$SCRATCH/tools/node_modules/.bin" \
  > "$SCRATCH/recovery-drill.review.log" 2>&1
echo "exit=$?"
echo "seconds=$(( $(date +%s) - T0 ))"
```

Desktop 装在别的位置就换成实际路径。版本不是 `0.3.0-rc.1` 也可以带着运行：宿主那一项的结果可能不同，原样记录并交回，不要改脚本。

第 4 步，读结果：

```bash
grep -c '^PASS' "$SCRATCH/recovery-drill.review.log"     # 26；不带 Desktop 时是 25
grep -c '^FAIL' "$SCRATCH/recovery-drill.review.log"     # 0
tail -n 1 "$SCRATCH/recovery-drill.review.log"           # SUMMARY pass=26 fail=0
```

`grep -c` 找不到匹配时退出码是 1。第二条打印 `0`、退出码是 1，正是想要的结果。

再与执行人登记的日志逐行比较，用得上的是其中一条，`diff` 应当没有输出：

```bash
diff "$RUN/t00/recovery/recovery-drill.log" "$SCRATCH/recovery-drill.review.log"             # 带 Desktop 时
diff "$RUN/t00/recovery/recovery-drill.no-desktop.log" "$SCRATCH/recovery-drill.review.log"   # 不带时
```

带 Desktop 时只允许一处不同：`PASS  真实宿主集成测试退出码（…）` 这一行括号里的名称和版本，它取决于你装的 Desktop。

脚本中途会打印一行 `ℹ tests 136 ℹ pass 131 ℹ fail 0 ℹ skipped 5`，是它内部跑测试的汇总，不是核对项。5 项跳过是预期的：1 项是宿主集成测试，带 Desktop 时脚本随后单独运行它；4 项是 Python 沙箱测试，需要另行准备受管的 Python 运行时，演练不准备。

**不依赖执行人的脚本，做一次手工抽查**

```bash
git clone --quiet --branch codex/intelligent-ui-zcode \
  "$RUN/t00/preserved/baseline-codex-intelligent-ui-zcode.bundle" "$SCRATCH/manual"
git -C "$SCRATCH/manual" rev-parse HEAD
shasum -a 256 "$SCRATCH/manual/webview/patches/0001-dsh-integration.patch" \
  "$SCRATCH/manual/webview/dist/static/js/main.45ff65ac.js"
```

| 项 | 期望值 |
|---|---|
| HEAD | `003303ab3c63ceb9e005e3e7526e32fe7db7468a` |
| 集成补丁 | `cce2683ac2ef16c0cffef7fa7c83be8252c6072cbb0f23c8db7f6aa79899077a` |
| 前端主文件 | `a49fbbea3e7e7adcdd2c45f86ac25f5f92465c5655fad782614884703f7b93d4` |

**交回给协调人**

- `recovery-drill.review.log` 全文，第 3 步打印的 `exit=` 和 `seconds=`。`seconds=` 只是演练本身的秒数，不含第 1、2 步。执行人的机器缓存是热的，每次约 10 秒；缓存冷时估计要几分钟，没有实测。
- `node -v`、`npm -v`、`git --version`、`sw_vers -productVersion`，以及第 2 步打印的 pnpm 版本。带 Desktop 时再加上 `"$DESKTOP_NODE" -p "require('$DESKTOP_DSH/package.json').version"` 的输出，执行人是 `0.3.0-rc.1`。
- 手工抽查的三个值。

出现任何 `FAIL`，`exit=` 不是 0，或 `diff` 有上面说的以外的输出：保留临时目录和日志，不要修改脚本或保留件，把日志原样退回执行人。全部相符并交回之后，可以删除第 1 步打印的临时目录。

**这次演练证明了什么**：保留件足以恢复基线源码、基线包和补丁后的 vendor 源码，并且重建出的 `webview/dist` 逐字节相同。

**没有演练的部分**：

- 从候选包回滚到旧包的 DSH 隔离档恢复，以及含图对话历史的恢复。这两项属于 T60，目前也还没有隔离测试档。
- 真实 Desktop 配置的备份与恢复。本次不允许触碰该配置。
- 完全离线的重建。vendor 源码快照离线可验，但 `pnpm install --frozen-lockfile` 仍需要 npm registry 或本地缓存。
- macOS 以外的平台。

## 5. 后续任务如何创建隔离副本

依据计划 8.3 节，各任务不共享可写的 vendor、构建目录、真实账户或测试档。

1. 由协调人从同一批准的基线创建工作树，分支用 `codex/` 前缀，路径遵循 `~/.codex/worktrees/<任务名>/chat-in-dsh`。也可以从 bundle 克隆：`git clone --branch codex/intelligent-ui-zcode <bundle> <目录>`。
2. 先按 [复核命令](t00-baseline-fingerprint.md#9-复核命令) 核对 HEAD、补丁与主文件摘要。指纹不一致先查差异，不要继续。
3. 在副本里运行 `npm run prepare:webview`，然后记录目标文件的 SHA-256，与 `vendor-patched-files.sha256` 对照。交付时只交相对这份快照的指定文件差异，新增与删除也列出。
4. 需要留两份目录做前后比较时，放在工作树之外。不要为了制造共同基线去改动 vendor 的上游 HEAD。

## 6. 缺口

- 证据根的位置是执行人选的默认值，需要协调人确认或改指。
- 恢复演练只由执行人在本机跑过，另有一次子 Agent 的冷跟随检查，不算第二人。第二人独立复跑尚未进行，步骤见第 4 节。
- 成本与时延上限未经校准，等待确认。
- 真实请求与样本预算未授权，账户余额未核实，引擎修改、评阅人指派都还没有着落，对应任务已列为阻塞。公开的价目、并发限制和输出上限已对照官方文档，见 [t02-evidence-format.md 第 11 节](t02-evidence-format.md#11-真实调用前的核对)。
- T01 的题集、隐藏题与编号不在本次范围，P0 的通过条件因此还不完整。
