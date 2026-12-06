<h1 align="center">GPTChat</h1>

<p align="center"><strong>在 DeepSeek 聊天里，像 ChatGPT Intelligent UI 一样动手探索。</strong></p>

<p align="center">
  <a href="README.en.md">English</a> ·
  <a href="#智能交互">交互演示</a> ·
  <a href="#安装">安装</a> ·
  <a href="https://github.com/CEQ151/dsh-gptchat/releases">版本下载</a>
</p>

GPTChat 把 DeepSeek 官方 `chat-demo` 带进 DSH Desktop，并用自研 **DSUI** 引擎，让模型的解答里直接出现可以拖动、播放和修改的图形。项目从 [YinkaiYu/chat-in-dsh](https://github.com/YinkaiYu/chat-in-dsh) 分支发展而来。

<table>
  <thead>
    <tr>
      <th width="62%">回答中的交互图</th>
      <th width="38%">图形、读数与控件近景</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td valign="top"><img src="docs/assets/gptchat-desktop.png" alt="GPTChat 在 DSH Desktop 展示球坐标解答和三维图" width="100%"></td>
      <td valign="top"><img src="docs/assets/gptchat-spherical-controls.png" alt="球坐标交互图的投影、读数和参数滑块" width="100%"></td>
    </tr>
  </tbody>
</table>

*DSH Desktop 实机截图。左侧是球坐标解答，右侧是另一幅交互视图的近景。拖动方位角 φ 时，点 P 的位置、投影和读数一起更新。*

## 智能交互

**GPTChat 对标 ChatGPT Intelligent UI 的数学和科学交互体验。** 以球坐标为例，一份回答先讲清极径和两个角，再让你直接改变变量，观察空间点、投影和公式读数之间的关系。图、滑块和说明都在同一条回复里。 [ChatGPT 的数学与科学交互示例](https://openai.com/index/new-ways-to-learn-math-and-science-in-chatgpt/)

| 现在可以用 | 具体表现 |
| --- | --- |
| 在回答里打开交互图 | 函数曲线、二维与三维场景可与公式和推导一起展示，流程图支持 Mermaid |
| 调参、看读数、播放动画 | 读数与运动对象在本地更新，拖动滑块时保留坐标原点、投影视角和组件尺寸 |
| 在原位继续修改 | 可查看代码、重置状态或精修图形，分段出图失败时可以原位重试 |

### 为什么能快，还能把图画清楚

拿球坐标来说，模型只需给出 `r`、`θ`、`φ` 的范围、点 P 的坐标和投影关系。**坐标轴、三维投影、箭头、标签避让、图例和主题配色都由 DSUI 绘制。** 这些决定沉淀在引擎里，每道题只需要输出它特有的数学关系。换一个方位角时，浏览器直接按公式重算，坐标系和画幅保持稳定。

**对标 ChatGPT 的速度，先看读者什么时候能开始读、什么时候能开始拖。** 深度思考下明确要求配图时，GPTChat 先交付文字解答，再单独生成图；交互组件就绪后，滑块在本地更新，拖动时没有模型往返。截图中的「6 秒」是该轮界面显示的思考时间。端到端速度仍有待用同题比较首段可读解答和首张可操作图的到达时间。

> [!NOTE]
> **Intelligent UI 正在完善。** 当前重点是复杂场景的坐标与尺寸稳定性、分段出图的等待与失败恢复，以及桌面端的交互一致性。上表记录当前实现的能力，安装包版本范围见下文。

## 为什么有 GPTChat

一道题讲到一半，DeepSeek 网页提示今天的免费额度用完。愿意付费把这段对话继续下去，网页里也找不到直接购买额度的入口。DeepSeek 的开放平台另有按量计费的 API，走的是另一条调用路径。 [网页限额报道](https://finance.sina.com.cn/tech/roll/2026-11-28/doc-inkahrcf2536718.shtml) · [DeepSeek API 价格](https://api-docs.deepseek.com/quick_start/pricing)

打开 DeepSeek Harness，又是另一种体验。它很适合在工作区里读文件、改代码、跑命令，模型也会收到工具说明、运行环境和任务约定。可有时候，我只是想问一个概念，或者沿着上次的推导继续问。我想留住的是 DeepSeek 网页里那种直接回答问题的感觉。 [Harness 用户指南](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/guide/index.md) · [Harness 系统提示词](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/core/system-prompt/README.md)

**GPTChat 是 DSH 里的一个独立聊天面板。** 它把 DeepSeek 官方开源的 `chat-demo` 放进桌面应用，沿用熟悉的聊天界面，通过 DSH 的 DeepSeek 凭据连接官方 API。打开左栏的 GPTChat 就可以聊，平时做项目仍可用原来的 Harness 会话。 [DeepSeek chat-demo](https://github.com/deepseek-ai/chat-demo)

## 熟悉的界面，能接着看的历史

- **用官方前端继续聊天。** 多会话、深度思考、智能搜索、引用、附件和公式沿用 `chat-demo` 的使用方式。当前源码固定连接 DeepSeek 官方 API 的 `deepseek-flash`。关闭「Generative UI（交互式视图）」后，普通聊天回到 `chat-demo` 的默认基础提示词。插件提交的提示词可以在 **设置 → 系统提示词** 查看和修改。
- **官网历史自动单向导入。** 在 **设置 → 实验性功能** 登录 DeepSeek 官网，开启「自动增量同步官网聊天记录」。面板打开和回到前台时会检查，保持可见时约每 10 分钟检查一次，也可以点「立即同步」。新会话和更新会导入本机，GPTChat 中产生的消息留在本机历史里。DSH 普通会话则通过右键菜单按需复制到 GPTChat。

## DSUI 与 dsh-genui

**如果目标是尽快给数学、物理题配一张好看且可以动手试的图，GPTChat 更切题。** DSUI 允许模型用同一套场景描述表达三维坐标轴、向量、夹角和投影，由引擎统一排版。dsh-genui 的长处是把丰富的交互组件放进 DSH 原生会话。

| 比较维度 | GPTChat · DSUI | dsh-genui |
| --- | --- | --- |
| 出图时模型要描述什么 | 在 `DSUI.scene` / `DSUI.lab` 中给出几何关系和参数。内建投影、标注与图例可直接复用 | 用 `dsh-ui` 组合声明式组件，涵盖函数图、ECharts、3D 场景，也可嵌入自定义视觉内容 |
| 图形的默认完成度 | 对坐标图和物理示意图提供专门的绘制逻辑，统一处理箭头、标签避让、配色和固定画幅 | 提供适合看板、表格和表单的通用组件与布局，已有组件也能本地更新 |
| 用户何时开始看 | 对明确要求解答和配图的深度思考请求，先交付可读正文，再出图 | 组件可随 DSH 原生回复流式挂载 |
| 拖动参数后 | DSUI 本地重算，复用固定坐标和画幅 | 排序、筛选和函数图滑块可本地更新，指定操作可发回模型 |
| 入口 | 独立的 DeepSeek 聊天面板，可自动导入官网历史 | DSH 原生会话，适合看板、表单、测验和工作台 |

[dsh-genui 功能说明](https://github.com/omdsh-dev/dsh-genui#-capability-matrix) · [DSUI 绘制实现](webview/patches/0001-dsh-integration.patch)

## 安装

打开 **DSH Desktop → 插件 → 添加插件**，粘贴 [Releases](https://github.com/CEQ151/dsh-gptchat/releases) 中目标版本的 `.tgz` 地址，安装并启用，再从左侧打开 **GPTChat**。

- [v1.6.0 正式版](https://github.com/CEQ151/dsh-gptchat/releases/tag/v1.6.0)。
- [v1.7.0-rc.1 Windows 测试版](https://github.com/CEQ151/dsh-gptchat/releases/tag/v1.7.0-rc.1)。README 中的分段出图和部分设置展示的是当前源码及本地候选版本，发布包以各自的说明为准。

也可以在普通 DSH 会话里说：

> 请用 `plugin_manager` 安装并启用 GPTChat：`https://github.com/CEQ151/dsh-gptchat/releases/download/v1.6.0/dsh-gptchat-1.6.0.tgz`。如果已启用 `chat-in-dsh`，先停用旧插件并保留聊天记录。请核对 `dsh-gptchat` 的版本和启用状态。

同一桌面配置下，从 `chat-in-dsh` 迁移会沿用面板历史。如果切换后出现空白面板，重启 DSH。GPTChat 复用 DSH 已登录的 DeepSeek 账户，或宿主配置的 DeepSeek API Key。请求按官方服务的规则计费。

更新时从 Releases 复制目标包地址，通过插件管理器移除当前的 GPTChat 插件，再安装并启用目标包。回退可以用同样的方式重装上一版。**设置 → 数据管理** 可导出备份，也可导入 DeepSeek 官网历史 ZIP。手动导入 ZIP 会覆盖面板历史，官网增量同步走独立入口。

### 本地 Python

1.7.0 候选版支持在 Apple Silicon macOS 和 Windows 10/11（x64、ARM64）上自动准备 Python 3.13、NumPy、SciPy、SymPy 和 mpmath。准备期间可以正常聊天，进度和重试在 **设置 → 实验性功能 → Python 计算沙箱**。就绪后，DeepSeek 可调工具执行数值和符号计算，macOS 使用 Seatbelt，Windows 使用 AppContainer。v1.6.0 的本地计算支持范围为 Apple Silicon macOS。

## 开发

使用 Node.js 22.15+、Git 和仓库锁定的 pnpm 版本。

```bash
npm run build:webview
npm test
npm pack --dry-run
```

[架构](docs/architecture.md) · [测试](docs/testing.md) · [发布流程](docs/release.md)

## 致谢

**感谢 YinkaiYu 和 [chat-in-dsh](https://github.com/YinkaiYu/chat-in-dsh) 的贡献者。** GPTChat 是原项目的 fork，继承了在 DSH 面板中运行官方聊天前端的基础。原项目的 MIT 声明和前端第三方许可随仓库保留。 [MIT 许可证](LICENSE)

感谢 DeepSeek 开源 [chat-demo](https://github.com/deepseek-ai/chat-demo)。公式排版使用 KaTeX，受管 Python 来自 [Astral Python Build Standalone](https://github.com/astral-sh/python-build-standalone)，科学计算库来自 PyPI。
