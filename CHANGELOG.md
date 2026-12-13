# Changelog

All notable changes to **GPTChat (`dsh-gptchat`)** are documented in this file.

## 未发布 — 2.0.1 候选

- 适配 DSH 0.3.0-rc.1 的统一 DeepSeek 授权和 HTTP 身份校验，保留旧宿主接口回退。
- 账号退出时中止在途 DeepSeek 请求；HTTP 401 交由宿主使凭据失效。
- 会话导入优先读取宿主查询服务，避免启用 SQLite 后继续读取过时的 JSONL 文件。

## v2.0.0 - 2026-12-07

> 正式上架 npm，支持在 DSH 中输入 `dsh-gptchat` 一键安装与更新，同时打磨了 DSUI 交互视图与分段出图体验。

### ✨ 新功能
- 正式发布至公共 npm（`dsh-gptchat`），在 DSH 插件页输入包名即可一键安装并接收后续版本更新
- 深度思考下支持分段出图：明确要求配图时先送出文字解答，再异步生成交互图，支持原位精修与失败重试
- 支持在 GPTChat 标题栏区域直接拖动原生桌面窗口
- 完善官方 API 路由（`deepseek-flash`）与系统提示词可视化查看、编辑

### 🐛 修复
- 保持交互视图在拖动滑块与播放动画时的坐标原点、投影视角和组件画幅稳定
- 完整排版交互卡片中的复杂数学公式（分式、向量、帽号等）
- 稳定分段出图的会话锁、并发重试与中断恢复逻辑

## v1.7.0-rc.1 - 2026-12-06

> 补齐 Windows 本地 Python 沙箱支持，并将联网搜索与 Python 演算统一为客户端工具。

### ✨ 新功能
- 本地 Python 3.13 科学计算沙箱新增 Windows 10/11（x64 / ARM64）支持，使用 AppContainer + Job Object 隔离
- 联网搜索与 Python 计算改为客户端工具，支持多轮工具调用与安装进度分阶段展示

### 🐛 修复
- 修复 Windows 运行时路径解析问题，校验隔离边界并在取消任务时正确保留状态

## v1.6.0 - 2026-12-04

> GPTChat 首个独立发布版：引入 DSUI 交互视图、本地 Python 计算与可复现的前端构建链路。

### ✨ 新功能
- 基于 `chat-in-dsh` 推出独立插件 `dsh-gptchat`，建立可复现的前端补丁与构建脚本
- 新增实验性 Generative UI（交互式视图）与流式 SVG 矢量图渲染，内置自研 **DSUI** 绘图引擎
- 新增 Apple Silicon macOS 本地受管 Python 3.13 环境（含 NumPy / SciPy / SymPy / mpmath），通过 Seatbelt 沙箱隔离
- 新增实验性自定义指令，优化 macOS 顶栏动画

### 🐛 修复
- 修复块级公式渲染边界与嵌套 SVG / PDF 预览降级问题，加固安装与重试稳定性
