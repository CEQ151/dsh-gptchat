# T40 / T41 普通路径候选

基线 1152dd2，候选 e62efa4。T20 的冻结范围见[复审](t20-contract-recheck.md)。这份记录描述冻结后的实现。普通路径使用 DIRECT_UI_PROMPT，追加容器、读数和状态同步说明。设置页展示普通默认值，显式保存的自定义值依旧跨路径共享，空串也覆盖默认。原有共享常量、输出风格和引擎不变。

## 2026-12-15 离线证据

- 独立本地克隆，固定上游 cdf9617，npm run build:webview 成功，重新生成的 dist 无差异。PDF.js 构建警告 1 条。
- 补丁 SHA-256 为 f13870589e00ac46de1bfc5d9b9d3379a89f0c4a0a811ca3674a38f1e571421e。main.ba07c663.js 为 76ba0624bb4785a8295570dbb426343ac4eb65162f00ab19f32e96e8660d057d。
- node scripts/p1-t11/check-prompts.mjs 的默认、自定义、空串、恢复四组通过。精修仅模拟调用组合，历史未做浏览器重放。
- npm test 161 通过、0 失败、6 跳过，涉及宿主安装卸载、隐藏题摘要、四项受管 Python 测试。界面和分段相关 39 项无跳过。
- 按[回放说明](../../scripts/p1-t11/README.md)运行，模式 t12，环境变量 CHECK_DIRECT_UI=1。DSH Web rc.1、rc.2 各 8 次拦截的普通请求含新说明，E、T 各版本合计每版 32 个状态通过 verify。证据在 gptchat-intelligent-ui-evidence/p1-revised-20261215 下的 directrc1 和 directrc2。
- 无真实生成。尚需复核默认说明与既有 API 指引是否冲突，不能据此判断模型选型或调用成功率。未安装到用户环境，未发布。
