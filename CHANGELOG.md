# Changelog

All notable changes to **GPTChat (`dsh-gptchat`)** are documented in this file.

## v3.0.1 - 2026-12-25

> Windows 沙盒与跨平台稳定性补丁版：修复 Windows 端产物目录变量注入、补齐 Windows 系统代理自动探测，并修正新手引导与代理设置弹窗按钮样式及 TypeScript 类型检查。

### ✨ 改进
- **Windows 系统代理自动探测**：无手动代理与环境变量时自动读取 Windows 注册表 `Internet Settings` 系统代理（支持全局 `host:port` 与分协议 `http=/https=/socks=` 格式），与 macOS 体验对齐

### 🐛 修复
- **Windows Python 沙盒**：修复 Windows AppContainer 执行分支未注入 `INPUT_DIR` / `OUTPUT_DIR` 全局变量导致保存产物报 `NameError` 的问题
- **前端按钮类型与样式**：修正 `OnboardingModal` 与 `SettingsDialog` 中无效的 `Button` `variant` 属性，修复按钮样式并恢复 `tsc` 零报错通过

## v3.0.0 - 2026-12-25

> 升级为「轻量 Chat Agent 沙盒 + Intelligent UI 跨学科交互视图」大版本：原生支持会话级文件处理（PDF / Word / Excel / PPT / 统计图）、网页与论文 PDF 直读、通用声明式交互卡 `explorer`、ChatGPT 级阅读排版与零代理新手引导。

### ✨ 新功能
- **会话级 Python 文档与数据沙盒（-r4）**：
  - 按对话隔离 `input/`（只读附件）、`work/`（跨轮保留）与 `output/`（产物输出），支持自动挂载聊天附件、空闲 TTL/LRU 清理与磁盘配额控制
  - 扩展预装依赖包（31 个全量 SHA-256 校验）：支持 `pandas`、`matplotlib`（自动预配中文字体）、`pypdf`、`pdfplumber`、`openpyxl`、`python-docx`、`python-pptx`（PPT 生成）、`reportlab`（中文 PDF 排版）与 `pillow`
  - 回复正文底部常驻文件下载卡片与静态图内联预览，支持正文 `[文件名](sandbox:output/...)` 直接点击下载
  - 左侧会话 `...` 菜单新增「打开工作目录」，一键在访达 / 资源管理器中查看并复制所有产出文件；设置页支持查看工作区占用与一键清理
- **网页与 PDF 链接直读（`read_url`）**：
  - 宿主侧带 SSRF 防护抓取公开网页与 PDF 论文链接（如 arXiv PDF），支持长文 48k 分页续读，PDF 自动挂载到沙盒并按页抽取文本，不触发官方 32k 上下文限制
- **Intelligent UI 跨学科与视觉升级**：
  - 原生卡片 `dsh-visual` 新增通用声明式交互原语 `explorer`（1–3 组条件控件、通配匹配、状态徽标、指标读数、比例条、KaTeX 公式与同步解释），同时取消每条回答最多 4 张卡片的上限
  - 解耦分段出图的关键词正则限制，深度思考下模型可按需自主输出视觉槽位触发阶段二专注出图
  - 升级出版级现代卡片 SVG 视觉规范（宽幅 640 画布、柔和语义色变量、8 大跨领域构图原型），允许用带角注的假设示例将抽象概念具象化
  - 函数图支持屏幕投影误差自适应细分、断点与空心端点；知识树支持窄屏自适应与 KaTeX 节点
- **新手友好与零代理开箱体验**：
  - 新增 3 步首次使用新手引导弹窗（不增加常驻聊天 UI，设置页可随时重看）
  - 无代理时 Python 沙盒与 PyPI 自动回退国内镜像并保持 SHA-256 强校验；设置页新增可选「网络代理」轻配置并自动探测 macOS 系统代理
  - 动态注入实时运行环境与能力自知清单，模型准确知晓自身可生成下载文件与工具开关状态
- **ChatGPT 级阅读排版与宿主兼容**：
  - 调整正文字号（16px/29px）、段落/列表/标题与公式块留白，强化短段呼吸感与公式独立成块
  - 兼容 DSH Desktop 0.4.0-alpha.1 运行时，同时保留 0.1.7-alpha.1 起旧版本兼容

### 🐛 修复
- 增强 `dsh-visual` 卡片解析容错：自动修复 JSON 内 LaTeX 单反斜杠、尾随逗号、末尾缺失数组右括号、大小写/下划线 ID 与可选空字段，大幅减少「此卡片暂不可用」误报
- 兼容 `DSUI.scene` 点对象 `{p, type, sub}` 别名，消除已知字段笔误导致的标签丢失
- 修复已完成的空标题本地会话缺少默认标题的问题
- 修复本机配置代理环境下 Node 内置 `fetch` 未走代理导致海外 PDF 超时的问题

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
