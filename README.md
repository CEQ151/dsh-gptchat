# GPTChat · 把 DeepSeek 聊天页带进 DSH

[English](README.en.md) · [安装](#安装) · [版本下载](https://github.com/CEQ151/dsh-gptchat/releases)

一道题讲到一半，DeepSeek 网页提示今天的免费额度用完。愿意付费把这段对话继续下去，网页里也找不到直接购买额度的入口。DeepSeek 的开放平台另有按量计费的 API，走的是另一条调用路径。 [网页限额报道](https://finance.sina.com.cn/tech/roll/2026-11-28/doc-inkahrcf2536718.shtml) · [DeepSeek API 价格](https://api-docs.deepseek.com/quick_start/pricing)

打开 DeepSeek Harness，又是另一种体验。它很适合在工作区里读文件、改代码、跑命令，模型也会收到工具说明、运行环境和任务约定。可有时候，我只是想问一个概念，或者沿着上次的推导继续问。我想留住的是 DeepSeek 网页里那种直接回答问题的感觉。 [Harness 用户指南](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/guide/index.md) · [Harness 系统提示词](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/core/system-prompt/README.md)

**GPTChat 是 DSH 里的一个独立聊天面板。** 它把 DeepSeek 官方开源的 `chat-demo` 放进桌面应用，沿用熟悉的聊天界面，通过 DSH 的 DeepSeek 凭据连接官方 API。打开左栏的 GPTChat 就可以聊，平时做项目仍可用原来的 Harness 会话。 [DeepSeek chat-demo](https://github.com/deepseek-ai/chat-demo)

![真实 DSH Desktop 中的 GPTChat，球坐标示意图下方可以调节极径、天顶角和方位角](docs/assets/gptchat-desktop.jpg)

*实机截图：GPTChat 在 DSH Desktop 内渲染球坐标。图和滑块来自同一条聊天回复。*

## 熟悉的界面，能接着看的历史

- **用官方前端继续聊天。** 多会话、深度思考、智能搜索、引用、附件和公式沿用 `chat-demo` 的使用方式。当前源码固定连接 DeepSeek 官方 API 的 `deepseek-flash`。关闭「Generative UI（交互式视图）」后，普通聊天回到 `chat-demo` 的默认基础提示词。插件提交的提示词可以在 **设置 → 系统提示词** 查看和修改。
- **官网历史自动单向导入。** 在 **设置 → 实验性功能** 登录 DeepSeek 官网，开启「自动增量同步官网聊天记录」。面板打开和回到前台时会检查，保持可见时约每 10 分钟检查一次，也可以点「立即同步」。新会话和更新会导入本机，GPTChat 中产生的消息留在本机历史里。DSH 普通会话则通过右键菜单按需复制到 GPTChat。

![DSH Desktop 实机截图中的自动和手动增量同步选项](docs/assets/gptchat-web-sync.jpg)

## 读完解释，还能亲手试一遍

讲球坐标时，正文先解释极径和两个角分别控制什么。接着你可以拖动方位角，看空间点围绕轴转动，再试试只改极径。图里的读数跟着变，坐标原点和画面尺寸保持稳定。

GPTChat 实现了 ChatGPT Intelligent UI 里常用的一组交互：回答内嵌图形、可调参数、即时读数、动画播放，以及原位重置和精修。函数图、二维和三维数学场景由项目自研的 **DSUI** 引擎绘制，流程图可以用 Mermaid。这些能力主要用来讲数学、物理和工程题。 [ChatGPT 的数学与科学交互示例](https://openai.com/index/new-ways-to-learn-math-and-science-in-chatgpt/)

模型只需要交代坐标、公式、参数范围和可动对象。投影、绘制和更新交给本地 DSUI，模型无需逐帧计算图上的像素，拖滑块也无需发起新的模型请求。在当前源码中，开启深度思考并明确要求“解释并配图”时，GPTChat 会先流式给出文字解答，正文完成后再发起一次出图请求。解题和绘图的工作拆开后，文字可以先读，首段等待时间仍取决于模型和题目。

## 与 dsh-genui 的区别

| | GPTChat | dsh-genui |
| --- | --- | --- |
| 使用入口 | DSH 左侧的独立 DeepSeek 聊天面板，有自己的历史和官网增量导入 | 在 DSH 原生会话的回复中渲染交互组件 |
| 擅长的内容 | 随解答展示函数图、数学与物理场景，支持调参、动画和原位精修 | 数据看板、可筛选表格、表单、测验、媒体、交互式工作台等 |
| 交互方式 | `ui` 代码块在沙箱中运行，DSUI 在本地计算与绘图 | `dsh-ui` 组件协议支持本地交互，也可以把指定操作发回模型触发下一轮 |
| 生成时机 | 深度思考且明确要求配图时，可以先完成正文再出图 | 组件可随 DSH 回复的流式输出逐步挂载 |

想在熟悉的 DeepSeek 聊天页里看公式和做演示，可以用 GPTChat。想给 Harness 的工作区对话加数据看板、表单或带模型回传的操作，可以用 dsh-genui。 [dsh-genui 功能说明](https://github.com/omdsh-dev/dsh-genui#-capability-matrix)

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

## 开发与来源

使用 Node.js 22.15+、Git 和仓库锁定的 pnpm 版本。

```bash
npm run build:webview
npm test
npm pack --dry-run
```

[架构](docs/architecture.md) · [测试](docs/testing.md) · [发布流程](docs/release.md)

项目从 [YinkaiYu/chat-in-dsh](https://github.com/YinkaiYu/chat-in-dsh) 分支发展，保留原项目的 MIT 声明与前端第三方许可。聊天前端来自 [DeepSeek chat-demo](https://github.com/deepseek-ai/chat-demo)，公式排版用 KaTeX。受管 Python 运行时来自 [Astral Python Build Standalone](https://github.com/astral-sh/python-build-standalone)，科学计算库来自 PyPI。 [MIT 许可证](LICENSE)
