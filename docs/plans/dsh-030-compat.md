# DSH 0.3.0-rc.1 宿主适配记录

> **已归档 · 仅作兼容性证据**（2026-12-13）。下文的分支、版本和测试结果均属当时的 2.0.1 候选。适配已合入 3.0.0 工作树，不能据此认定新构建通过验收。现行要求见[兼容性](../architecture.md#兼容性)和[测试](../testing.md)。

状态：基于已发布 GPTChat 2.0.0 的本地 2.0.1 候选；未发布。
核查日期：2026-12-13。

## 已核实的版本与来源

- npm `dsh-gptchat` 的 `latest` 为 2.0.0。当前分支在该 tag 之后的原有差异仅为文档，不包含其他候选分支的实现。
- 官方最新发布为 [DSH 0.3.0-rc.1](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.1)，2026-12-12 发布，属于候选版。npm `@deepseek-ai/dsh` 的 `next` 指向此版，`latest` 仍为 0.2.2-rc.5。
- 核对官方 tag 源码 `bb6cdc38265d7e445b9ae6e18ff025cc918a9b87`，以及本机 Desktop 0.3.0-rc.1 随附的实际运行时（Node 24.22.3、Cordis 4.2.0）。发布说明所述 Cordis 上游 rc 版本不等同于随包分发的版本号。

## 宿主更新概要与影响

新版新增代码审阅页、连接器管理、远程配对、会话状态和未读状态、官网会话导入与聊天模式，以及实验性的朗读、侧栏对话等功能；还改进了插件管理、性能和工作树体验。GPTChat 继续保留独立存储与唯一侧栏入口，不因宿主新增聊天模式而迁移用户数据。

| 变化 | 核对结果与处理 |
|---|---|
| DeepSeek 请求改用统一授权 | 使用 `deepseekAuth.authorize()`，保留服务返回的全部授权头、`reject()` 和 `revoked`。服务存在但无授权或报错时不绕过服务回读旧凭据；无服务的旧宿主保持旧路径。固定官方目的地，不跟随自定义第三方网关。按宿主 `auto` 与 `deepseek-account` 路由规则选择计费凭据。 |
| HTTP 身份与来源校验改用 Peer | 路由显式要求 `auth: required`，接受 WebServer 已认证的所有者 Peer；直接调用时使用 `connection.admit()`。旧宿主保留 `requestRejection()`。Python 继续额外要求页面运行标记。 |
| 账户退出与凭据失效 | 聊天、搜索、附件、语音、自检均在完整响应消费期间监听退登信号；HTTP 401 正文处理后调用 `reject()`。移除语音请求中浏览器 Authorization 对宿主授权的覆盖。 |
| 可选 SQLite 与会话查询 API | 导入优先调用 `sessionQuery.readSession()`，读取逻辑日志并复用现有转换；查询失败不退回可能过时的文件。旧宿主继续读 v4 JSONL。 |
| React 19、动态 UI 包与 slot DOM 包裹 | 客户端从共享模块表读取 React；没有被移除的 ReactDOM API。官方保留 UI 包根 require 兼容；现用面板与菜单 API 仍在。没有依赖 hoc 直接子元素的查询，无需修改客户端或捆绑新的 React。 |
| Node 最低版本提升 | 新宿主的运行时要求由宿主负责；插件继续兼容旧宿主与 Node 22.15+，验证同时使用本机 Node 26 和 Desktop 自带 Node 24。 |
| Agent、工具注册表、PTC 等接口调整 | 插件没有使用这些宿主接口；本地受管 Python 为独立实现，无需迁移到宿主 PTC。 |

接口依据：官方[统一授权迁移指南](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/docs/upgrade-guide/v0.2.2-rc.3/deepseek-request-auth/guide.zh.md)、[授权接口](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/packages/account/deepseek-auth/src/types.ts)、[HTTP admission](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/packages/client/connection/src/rpc-host.ts)、[会话查询](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/packages/session-query/session-query/src/index.ts)、[UI 包兼容承诺](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/docs/upgrade-guide/v0.2.3-alpha.2/client-packages-dynamic-plugins/guide.zh.md)。

## 验证与交付

1. 补充统一授权、401、退登取消、新旧 HTTP 认证、Python 页面标记和查询服务导入测试。
2. 使用 Desktop 自带真实服务，在隔离的 Cordis Context 中验证挂载、资源读取、认证、授权与卸载；凭据为测试替身，不读取真实账号。集成测试支持 `DSH_GPTCHAT_HOST_ROOT` 指定安装目录。
3. 重建固定 chat-demo 前端，检查类型、运行全量测试和打包检查；从候选 tarball 解包后复跑真实宿主集成。
4. 提交本地改动，不 push、打 tag 或发布 npm / GitHub Release。

服务集成不等于已完成 Desktop 人工验收；真实生成、麦克风、窗口拖动、升级后 IndexedDB 保留，以及真实 SQLite 后端的会话导入需另行验收。本次不修改输出风格提示词、Runner 或 DSUI 引擎。


## 本次执行结果

- 固定上游前端重建通过，`webview/dist` 与原有分发产物无差异；补丁未修改。构建保留 pdf.js 动态依赖的 1 条警告。
- 前端 `tsc` 类型检查、入口与宿主语法检查、`git diff --check` 通过。
- 使用 Desktop 自带 Node 24.22.3，设置真实宿主集成目录后运行全套测试：125 项，121 通过、0 失败、4 跳过。跳过的是需要另行准备受管 Python 运行时的真实计算、隔离、Windows Job Object、超时/取消测试；本次未重新验收这些能力。
- `npm pack --dry-run` 检查 189 个文件；入口、客户端、前端、MIT/Inter 许可证与 Python 依赖清单齐全。
- 本地候选包 `dsh-gptchat-2.0.1.tgz` 解包后，真实 0.3 宿主服务集成测试再次通过。使用测试凭据，未发起真实 DeepSeek 生成。
- 候选包 SHA-256：`44206c37967badca8a640eab4402a48664e8782572eaff416bcedd8343d515f2`。
- 未安装到用户正在使用的 Desktop 配置，未 push、打 tag 或发布。正式版 npm `latest` 未改动。
