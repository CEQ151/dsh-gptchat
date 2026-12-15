# T40 / T41 普通路径候选

基线 1152dd2，候选 e62efa4。T20 的冻结范围见[复审](t20-contract-recheck.md)。这份记录描述冻结后的实现。普通路径使用 DIRECT_UI_PROMPT，追加容器、读数和状态同步说明。设置页展示普通默认值，显式保存的自定义值依旧跨路径共享，空串也覆盖默认。原有共享常量、输出风格和引擎不变。

## 2026-12-15 离线证据

- 独立本地克隆，固定上游 cdf9617，npm run build:webview 成功，重新生成的 dist 无差异。PDF.js 构建警告 1 条。
- 补丁 SHA-256 为 f13870589e00ac46de1bfc5d9b9d3379a89f0c4a0a811ca3674a38f1e571421e。main.ba07c663.js 为 76ba0624bb4785a8295570dbb426343ac4eb65162f00ab19f32e96e8660d057d。
- node scripts/p1-t11/check-prompts.mjs 的默认、自定义、空串、恢复四组通过。精修仅模拟调用组合，历史未做浏览器重放。
- npm test 161 通过、0 失败、6 跳过，涉及宿主安装卸载、隐藏题摘要、四项受管 Python 测试。界面和分段相关 39 项无跳过。
- 按[回放说明](../../scripts/p1-t11/README.md)运行，模式 t12，环境变量 CHECK_DIRECT_UI=1。DSH Web rc.1、rc.2 各 8 次拦截的普通请求含新说明，E、T 各版本合计每版 32 个状态通过 verify。证据在 gptchat-intelligent-ui-evidence/p1-revised-20261215 下的 directrc1 和 directrc2。
- 无真实生成。尚需复核默认说明与既有 API 指引是否冲突，不能据此判断模型选型或调用成功率。未安装到用户环境，未发布。

## 首轮退回及隔离复测

**e62efa4 不通过，不交付。** 见 [Grok Build](t40-contract-review.md) 和 [ZCode](t41-build-review.md)。此前的“引擎不变”没有完整交代文件边界。普通请求修改了受保护的 store.ts 两处（导入与默认引用）。R1 接口文案许可不能直接视为该文件授权。待明确确认，集成分支暂停纳入修订。

隔离克隆 af77648（父 e62efa4）去掉 HTML 与 script 示例，仅补充直接写 JS、自定义控件状态和独立读数容器。共享说明、输出风格与渲染逻辑未改。check-prompts 增加冲突检查，四组通过。npm test 161 通过、6 跳过、0 失败。两版 DSH Web 的 t12 回放各 32 格通过。T 仍是旧 HTML 兼容样例，不能证明模型会按新指令生成 JS。未真实生成，未盲评。

本机证据目录为原证据根下的 r2，含 isolated.patch、base.tgz、修订包、checksums.sha256、rc1、rc2 和 rollback.log。修订包 SHA-256 为 06d6c6e99fb3890880940b133273c277ca4fb09debec95ef5379dea74408f838。

在 rc.2 临时档用基线包解压目录 link 挂载，保持同源和同一浏览器上下文，切换两包唯一有差异的 webview/dist 并重载。依次检查 45ff65ac → 2b27ee35 → 45ff65ac。每次打开同一历史会话，经济卡片利润切换到 12 元和 -12 元。修订版在该会话追加旅游卡片，回退前后均可切到停留 35 分。rollback.mjs 为当次实验脚本，依赖独立临时目录 live、new、base 和源码工作目录，不能指向用户安装。未覆盖单独新建会话、完整卸载重装、配置恢复、冷启动或 Desktop，T60 保持待验收。
