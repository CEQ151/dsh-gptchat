<h1 align="center">GPTChat</h1>

<p align="center"><strong>把熟悉的 DeepSeek 聊天带进 DSH Desktop，再给回答配上一张能亲手拖动的图。</strong></p>

<p align="center">
  <a href="README.en.md">English</a> ·
  <a href="#为什么会有-gptchat">缘起</a> ·
  <a href="#让公式和图形动起来">交互视图</a> ·
  <a href="#安装与更新">安装</a> ·
  <a href="https://github.com/CEQ151/dsh-gptchat/releases">版本下载</a>
</p>

GPTChat 是一个运行在 DeepSeek Harness（DSH）左侧栏里的独立聊天插件，从 [YinkaiYu/chat-in-dsh](https://github.com/YinkaiYu/chat-in-dsh) 分支发展而来。它把 DeepSeek 官方开源的 [chat-demo](https://github.com/deepseek-ai/chat-demo) 搬进了桌面端，又配上了自研的 **DSUI** 引擎——聊到数学、物理或抽象概念时，回答里会直接嵌进一张能拖动、能播放、也能原地修改的图。

<table>
  <thead>
    <tr>
      <th width="62%">对话里的交互图</th>
      <th width="38%">图形、读数与滑块近景</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td valign="top"><img src="docs/assets/gptchat-desktop.png" alt="GPTChat 在 DSH Desktop 展示球坐标解答和三维图" width="100%"></td>
      <td valign="top"><img src="docs/assets/gptchat-spherical-controls.png" alt="球坐标交互图的投影、读数和参数滑块" width="100%"></td>
    </tr>
  </tbody>
</table>

*DSH Desktop 实机截图。左边是一次关于球坐标系的对话，右边是另一张交互图的近景——轻轻拉动方位角 φ，空间里的点 P、它在 xy 平面上的投影 P′，还有下面的坐标与面元读数都会一起跟着走。*

## 为什么会有 GPTChat

事情其实挺常见。有时候一道题正聊在兴头上，思路刚理到一半，DeepSeek 网页版忽然弹出提示，说今天的[免费额度用完了](https://finance.sina.com.cn/tech/roll/2026-11-28/doc-inkahrcf2536718.shtml)。明明愿意花钱把这段对话续下去，网页里却找不到续费的地方；而开放平台那边，[按量计费的 API](https://api-docs.deepseek.com/quick_start/pricing) 又在另一条路上。

换到 DeepSeek Harness 里呢，感觉又不太一样。DSH 天生是用来在工作区里干活的——读文件、改代码、跑命令，模型背后挂着一整套[工具说明和工程约定](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/core/system-prompt/README.md)，写项目非常称手（详见 [Harness 用户指南](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/guide/index.md)）。但更多时候，我并不想让它去动某个仓库，只是想问清一个概念，或者顺着昨晚的推导接着往下聊。我怀念的，还是 DeepSeek 网页里那种干净、直接、一问一答的对话感。

于是就有了 GPTChat。它不打扰你平时写代码的 Harness 会话，只是在左侧栏多留了一个安静的聊天入口，直接复用 DSH 里已登录的 DeepSeek 账户或 API Key，连上官方服务。写项目回原来的会话，想单纯聊聊，点开左边就行。

## 让公式和图形动起来

聊得多了，自然会遇到光靠文字讲不清楚的时候。看到 [ChatGPT 展示的数学与科学交互问答](https://openai.com/index/new-ways-to-learn-math-and-science-in-chatgpt/) 时，那种「边读边动手」的体验让人眼前一亮——与其对着一整屏公式干瞪眼，不如直接把图放到眼前，亲手调一调参数。

拿上面的球坐标系来说。回答会先把极径 `r`、天顶角 `θ` 和方位角 `φ` 讲明白，紧接着就在同一条回复里展开一张三维交互图。你拖动滑块，点 `P` 在空间里转起来，底面的投影 `P′` 和旁边的公式读数同步变化，哪些量互相牵动，拉两下心里就有数了。

除了三维和二维数理场景，函数曲线和 Mermaid 流程图也都支持。图画出来之后也不是一锤子买卖：觉得哪儿不够清楚，可以点开看源码、一键重置，或者直接在原位让它精修；如果分段出图偶尔中断，也能原地重试，不用把整轮对话推倒重来。

### 图为什么能画得稳，拖起来也顺手

让大模型每次从零手写绘图代码，很容易顾此失彼——坐标轴歪了、标签撞在一起、滑块一动整个画幅跟着乱跳。我们把这些通用的「画图手艺」都收进了自研的 **DSUI** 引擎里（实现细节见[补丁源码](webview/patches/0001-dsh-integration.patch)）：坐标轴、三维投影、箭头、标签避让、图例和配色都由引擎统一打理。轮到具体某一道题时，模型只需要把 `r`、`θ`、`φ` 的范围、点位和投影关系交代清楚就行。

这么分了工，用起来会立刻感受到两件事。一是不用傻等：深度思考模式下，如果你明确要求配图，GPTChat 会先把文字解答送出来，让你马上开始读，再单独把图补上；二是拖起来顺手：图一就绪，滑块变动时的计算全在浏览器本地完成，不用再等模型来回响应，坐标系和画幅也始终稳稳待在原地。

> [!NOTE]
> 交互视图这块还在持续打磨中。目前我们仍在改进复杂场景下的布局稳定性、分段出图时的等待与恢复体验，以及桌面端的交互细节，后续更新可以直接在 DSH 插件页里一键升级。

## 熟悉的界面，以及跟着你走的历史

换一个地方聊天，最怕一切都要重新适应。GPTChat 尽量保留了 `chat-demo` 原来的样子——多会话、深度思考、智能搜索、引用、附件和公式排版，用起来都和记忆里一样。当前源码默认连接官方 API 的 `deepseek-flash`；如果你只想安安静静纯文字聊天，把「Generative UI（交互式视图）」关掉，就会回到 `chat-demo` 原本的基础提示词。插件自带的系统提示词也没有藏着掖着，在 **设置 → 系统提示词** 里随时能查看，也能按自己的习惯改。

至于之前留在 DeepSeek 官网上的聊天记录，也不用手动一条条搬家。在 **设置 → 实验性功能** 里登录官网，打开「自动增量同步官网聊天记录」之后，每当你打开面板、切回前台，或者面板一直开着大约每隔 10 分钟，它都会悄悄检查一遍，把官网上的新对话和更新单向同步到本机（着急的话，点一下「立即同步」也行）。你在 GPTChat 里新写的内容则安稳留在本地，不会反向写回官网。如果你想把某条普通的 DSH 会话带过来继续聊，在会话列表里右键复制一份就可以了。

### 顺手备好的本地 Python

碰到需要真刀真枪算数值或做符号推导的题，光靠模型心算难免失手。GPTChat 会在后台替你准备一套独立的 Python 3.13 环境，内置 NumPy、SciPy、SymPy 和 mpmath，支持 Apple Silicon macOS 和 Windows 10/11（x64、ARM64）。准备过程不耽误正常聊天，进度和重试都在 **设置 → 实验性功能 → Python 计算沙箱** 里能看到。就绪之后，模型就能在隔离沙箱里调用它来演算——macOS 下走 Seatbelt，Windows 下走 AppContainer。

## 和 dsh-genui 的一点不同

如果你也逛过 DSH 的插件生态，大概听说过 [dsh-genui](https://github.com/omdsh-dev/dsh-genui#-capability-matrix)。两个项目都想让回答不止于纯文字，只是出发点和落脚点不太一样：

`dsh-genui` 扎根在 DSH 原生会话里，长处是用声明式组件搭出丰富的界面——看板、表格、表单、测验、ECharts 图表或者 3D 场景，很适合把工作台搬进对话流里。而 GPTChat 更像是一间单独辟出来的数理书房：一边保留独立的 DeepSeek 聊天体验和官网历史同步，一边用 `DSUI`（`DSUI.scene` / `DSUI.lab`）专门照顾数学和物理示意图里的坐标、向量、夹角和投影。

简单放在一起看，大概是这样：

| | GPTChat · DSUI | dsh-genui |
| --- | --- | --- |
| 适合放哪里 | 独立的 DeepSeek 聊天面板，可自动同步官网历史 | DSH 原生会话，适合看板、表单、测验与工作台 |
| 模型怎么出图 | 用 `DSUI.scene` / `DSUI.lab` 描述几何关系与参数，投影、标注和图例交给引擎 | 用 `dsh-ui` 组合声明式组件，覆盖函数图、ECharts、3D 与自定义视觉 |
| 默认观感 | 为数理示意图专门调校，统一处理箭头、标签避让、配色和固定画幅 | 通用布局与组件体系，上手灵活，也能在本地更新状态 |
| 等待体验 | 深度思考下明确要图时，先出可读正文，再分段补图 | 组件可随 DSH 原生回复流式挂载 |
| 交互方式 | 拖动滑块在本地重算，坐标系与画幅保持稳定 | 排序、筛选与滑块可在本地响应，指定操作也能回传模型 |

## 安装与更新

打开 **DSH Desktop → 插件 → 添加插件**，直接输入 `dsh-gptchat`，安装并启用，左侧栏就会出现 **GPTChat**。以后发布了新版本，直接在插件页里点一下更新就能跟上，不用再到处找安装包链接。

嫌手动点麻烦，也可以直接在普通 DSH 会话里丢一句话让它帮你装：

> 请用 `plugin_manager` 安装并启用 `dsh-gptchat`。如果已启用 `chat-in-dsh`，先停用旧插件并保留聊天记录。请核对 `dsh-gptchat` 的版本和启用状态。

如果需要查看历史更新日志，或者在离线环境里手动安装 `.tgz` 包，也可以前往 [Releases](https://github.com/CEQ151/dsh-gptchat/releases) 页面获取对应版本。

用之前顺带提几个小贴士：

- **从 `chat-in-dsh` 迁过来**：在同一个桌面配置下，原来的面板聊天记录会直接接着用。如果刚切换完看到面板一片空白，重启一下 DSH 就好了。
- **账户与计费**：GPTChat 复用 DSH 已登录的 DeepSeek 账户或宿主配置的 API Key，费用按官方服务的规则计算。
- **版本回退与备份**：想回退到某个旧版本，可以安装指定版本号（如 `dsh-gptchat@2.0.0`）或从 Releases 安装对应的 `.tgz`。在 **设置 → 数据管理** 里可以随时导出本地备份，也支持导入 DeepSeek 官网导出的历史 ZIP——留意手动导入 ZIP 会覆盖当前面板历史，如果只想增量同步，走前面提到的实验性功能入口就好。

## 本地开发

如果你想自己改点东西或者本地打包，准备好 Node.js 22.15+、Git 和仓库锁定的 pnpm 版本，跑这几条命令就可以：

```bash
npm run build:webview
npm test
npm pack --dry-run
```

更细的实现脉络、测试和发布约定都放在 `docs/` 里：[架构说明](docs/architecture.md) · [测试指南](docs/testing.md) · [发布流程](docs/release.md)。

## 致谢

GPTChat 是在 [chat-in-dsh](https://github.com/YinkaiYu/chat-in-dsh) 的基础上一点点长出来的。由衷感谢 YinkaiYu 和原项目的所有贡献者，把官方聊天前端接入 DSH 面板的底座已经铺得很扎实，我们才能顺着往下走。原项目的 [MIT 许可证](LICENSE) 和前端第三方许可声明都完整保留在仓库里。

也感谢 DeepSeek 开源 [chat-demo](https://github.com/deepseek-ai/chat-demo)，以及 KaTeX、[Astral Python Build Standalone](https://github.com/astral-sh/python-build-standalone) 和 PyPI 社区——公式排版和开箱即用的本地科学计算都离不开它们。
