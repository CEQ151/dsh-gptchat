# GPTChat 文档索引

**接手 Intelligent UI 请从[跨学科调研报告与实施计划](plans/intelligent-ui-generalization.md)开始。** 这是唯一的在用派工文档，包含证据、技术方案、任务依赖、验收与交接。计划中的候选方案尚未实现，不代表已授权修改引擎。

## 版本边界

本工作树使用 `3.0.0` 候选版本，调研源码基线为 `e76831b`。`2.0.1` 是 `2.0.0` 的宿主适配线，其 DSH 0.3.0-rc.1 适配已合入本工作树。已发布内容以[变更记录](../CHANGELOG.md)为准。不同构建的验收记录不能互相替代。

## 面向用户

| 文档 | 内容 |
|---|---|
| [README.md](../README.md) | 安装、更新、核心体验与本地开发入口 |
| [README.en.md](../README.en.md) | 英文版用户说明 |
| [CHANGELOG.md](../CHANGELOG.md) | 已发布版本的功能与修复记录 |

## 面向开发与维护

| 文档 | 读者 | 内容 |
|---|---|---|
| [AGENTS.md](../AGENTS.md) | 开发 Agent / 贡献者 | 仓库结构、命令、工作约定、硬约束、验证入口 |
| [product.md](product.md) | 产品 / 开发 | 产品定位、能力分层、非目标、官方网页版对齐原则 |
| [architecture.md](architecture.md) | 开发 | 宿主/前端/补丁/存储/导入/同步/Python/转发链路 |
| [testing.md](testing.md) | 开发 / 测试 | 自动化测试、CI、系统自检、人工 gate |
| [eval/intelligent-ui-t01/README.md](eval/intelligent-ui-t01/README.md) | 评测 | 3.0.0 Intelligent UI 冻结题库、真值与隐藏题摘要 |
| [plans/p0/t00-t02-cross-review.md](plans/p0/t00-t02-cross-review.md) | 复核 | T00/T02 的 Agent 交叉复核、复跑命令与未闭合项 |
| [plans/t10-content-review.md](plans/t10-content-review.md) | 内容 | T10 四原型的计算、画面与误导审核，以及通过项的 T12 草稿 |
| [plans/t10-second-review.md](plans/t10-second-review.md) | 复核 | T10 三项修订的二审，以及按完整回放围栏写成的 T12 接口指南 |
| [plans/t20-contract-review.md](plans/t20-contract-review.md) | 复核 | T20 冻结稿退回，以及各请求路径实际接口说明的只读差异 |
| [release.md](release.md) | 维护者 | 版本策略、发布前门槛、发布步骤 |
| [plans/p0/](plans/p0/README.md) | 开发 / 复核 | P0 交接索引：T00 版本指纹、权限清单、预算登记与恢复演练；T02 证据格式、脱敏与重算 |

## 历史归档

为兼容旧任务中的链接，以下文件保留原路径。已废弃的方案不再分派工作，也不提供当前接口、默认值或验收依据。

| 历史材料 | 状态 | 当前入口 |
|---|---|---|
| [DSH 0.3 适配](plans/dsh-030-compat.md) | 已归档，仅限 2.0.1 当时的证据 | [宿主验证](testing.md#安装与宿主兼容) |
| [首次发布](plans/dsh-gptchat-release.md) | 已废弃 | [发布流程](release.md) |
| [分段思考](plans/progressive-thinking-output.md)、[异常恢复](plans/progressive-thinking-recovery.md) | 已废弃 | [分段出图](architecture.md#分段出图) |
| [混合讲解](plans/v3-hybrid-explanations.md)、[早期实施](plans/v3-rendering-implementation.md) | 已废弃 | [当前计划](plans/intelligent-ui-generalization.md)、[宿主回放](testing.md#混合图文宿主回放) |
| [卡片协议草案](plans/v3-rendering-protocol.md) | 已废弃 | [原生图文卡片](architecture.md#原生图文卡片) |

## 维护规则

- `AGENTS.md` 只放长期有效的工程约定，不堆功能验收细节。
- 可自动化的行为写成测试；测试命令、分层和人工 gate 写入 `testing.md`。
- 架构或数据流变化写入 `architecture.md`。
- 发布流程、版本策略变化写入 `release.md`；用户可见的功能与修复写入 `CHANGELOG.md`。
- 用户可见说明只写 `README.md` / `README.en.md`，不展开内部实现。
- 设计稿保留原始讨论与决策背景；实施后若与现状分叉，在文首标注状态并指向 `architecture.md`，不要把它改写成另一份架构文档。
