# 文档索引

仓库文档按读者和用途分层，避免把产品说明、工程约定和功能验收混在一个文件里。

## 版本边界

已发布基线为 v2.0.0；本地 v2.0.1 候选增加 DSH 0.3.0-rc.1 适配，验证范围见 [适配记录](plans/dsh-030-compat.md)。产品与架构文档随当前源码维护。其他分支或工作树中的候选改动，以对应提交和验收记录为准；合入主分支时同步更新文档。`codex/v3-hybrid-explanations` 中的原生公式卡片和输出策略已进入本实验分支，未发布。已发布功能与修复记录见 `CHANGELOG.md`。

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
| [release.md](release.md) | 维护者 | 版本策略、发布前门槛、发布步骤 |

## 设计与历史记录

| 文档 | 状态 | 内容 |
|---|---|---|
| [plans/dsh-030-compat.md](plans/dsh-030-compat.md) | 本地候选 | DSH 0.3.0-rc.1 接口核查、适配范围与验证记录 |
| [plans/dsh-gptchat-release.md](plans/dsh-gptchat-release.md) | 历史计划 | 首次发布的实施顺序与验收记录 |
| [plans/progressive-thinking-output.md](plans/progressive-thinking-output.md) | 设计讨论稿 | 两阶段出图的请求拆分、交接格式、状态与验收指标 |
| [plans/progressive-thinking-recovery.md](plans/progressive-thinking-recovery.md) | 设计讨论稿 | 阶段切换、停止/派发竞态与组件级恢复 |
| [v3.0.0 混合图文讲解](plans/v3-hybrid-explanations.md) | 产品 / 开发 | Jordan 故障基线、混合渲染设计与验收 |
| [v3 混合渲染实施与真机验收](plans/v3-rendering-implementation.md) | 开发 / 测试 | 分阶段任务、模型协议与三个宿主回放样例 |
| [v3 卡片协议](plans/v3-rendering-protocol.md) | 开发 | 原生图文协议 |

设计稿描述的是讨论时的目标与取舍，不保证与当前实现逐条一致；现行行为以 [architecture.md](architecture.md) 为准。

## 维护规则

- `AGENTS.md` 只放长期有效的工程约定，不堆功能验收细节。
- 可自动化的行为写成测试；测试命令、分层和人工 gate 写入 `testing.md`。
- 架构或数据流变化写入 `architecture.md`。
- 发布流程、版本策略变化写入 `release.md`；用户可见的功能与修复写入 `CHANGELOG.md`。
- 用户可见说明只写 `README.md` / `README.en.md`，不展开内部实现。
- 设计稿保留原始讨论与决策背景；实施后若与现状分叉，在文首标注状态并指向 `architecture.md`，不要把它改写成另一份架构文档。
