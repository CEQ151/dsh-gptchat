<h1 align="center">GPTChat</h1>

<p align="center"><strong>把熟悉的 DeepSeek 聊天带进 DSH Desktop，再给回答配上一张能亲手拖动的图。</strong></p>

<p align="center">
  <a href="README.en.md">English</a> ·
  <a href="#安装与更新">安装</a> ·
  <a href="#核心体验">核心体验</a> ·
  <a href="#本地开发">开发</a> ·
  <a href="https://www.npmjs.com/package/dsh-gptchat">npm</a> ·
  <a href="https://github.com/CEQ151/dsh-gptchat/releases">Releases</a>
</p>

GPTChat 是运行在 DeepSeek Harness（DSH）左侧栏里的独立聊天插件。它把 DeepSeek 官方开源的 [chat-demo](https://github.com/deepseek-ai/chat-demo) 搬进桌面端，并内置自研 **DSUI** 引擎——聊数学、物理或抽象概念时，回答里可以直接嵌进一张能拖动、能播放、也能原地修改的交互图。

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

*DSH Desktop 实机截图。拉动方位角 φ，空间点 P、投影 P′ 与下面的公式读数都会同步更新。*

## 安装与更新

> [!TIP]
> **最快的方式**：打开 **DSH Desktop → 插件 → 添加插件**，输入 `dsh-gptchat`，安装并启用，左侧栏就会出现 **GPTChat**。以后有新版本时，直接在插件页一键更新即可。

也可以在普通 DSH 会话里发一句话，让它帮你装好：

> 请用 `plugin_manager` 安装并启用 `dsh-gptchat`，并核对版本和启用状态。

- **无需另填密钥**：直接复用 DSH 已登录的 DeepSeek 账户或宿主配置的 API Key，按官方服务规则计费。
- **离线包与指定版本**：需要查看更新日志或手动安装 `.tgz`，可前往 [Releases](https://github.com/CEQ151/dsh-gptchat/releases)；回退版本可安装 `dsh-gptchat@<版本号>`。

## 核心体验

- **能亲手拖动的数理交互图（DSUI）**：借鉴 [ChatGPT 数学与科学交互问答](https://openai.com/index/new-ways-to-learn-math-and-science-in-chatgpt/)的思路，支持函数曲线、二维/三维数理场景与 Mermaid 流程图。坐标轴、三维投影、箭头、标签避让和配色都由自研 **DSUI** 引擎统一打理（见[补丁源码](webview/patches/0001-dsh-integration.patch)）——深度思考下先出文字解答再补图，滑块拖动全在浏览器本地实时算，画幅稳、不卡顿，还支持查看源码、重置、原位精修与失败重试。
- **熟悉的 DeepSeek 聊天手感**：保留 `chat-demo` 原汁原味的多会话、深度思考、智能搜索、引用、附件和公式排版，不打扰你平时写代码的 Harness 会话。默认连接官方 API 的 `deepseek-flash`；关闭「Generative UI（交互式视图）」即回到纯净文字聊天，提示词可在 **设置 → 系统提示词** 随时查看或修改。
- **官网历史跟着走**：在 **设置 → 实验性功能** 登录 DeepSeek 官网并开启「自动增量同步官网聊天记录」，新对话会定时单向同步到本机；DSH 普通会话也可右键复制过来。**设置 → 数据管理** 支持本地导出备份与官网历史 ZIP 导入（手动导入 ZIP 会覆盖当前历史）。
- **顺手备好的本地 Python 沙箱**：后台静默准备隔离的 Python 3.13 环境（含 NumPy、SciPy、SymPy、mpmath），支持 Apple Silicon macOS（Seatbelt）与 Windows 10/11（x64 / ARM64，AppContainer）。准备过程不耽误聊天，就绪后数值和符号演算都能直接交给 Python 完成，状态在 **设置 → 实验性功能 → Python 计算沙箱** 查看。

> [!NOTE]
> 交互视图仍在持续打磨复杂场景的布局稳定性与分段出图体验，后续改进会随 npm 新版本持续推送。

## 为什么做这个

最初只是想解决一件很小的烦心事：一道题聊在兴头上，DeepSeek 网页版提示[免费额度用完](https://finance.sina.com.cn/tech/roll/2026-11-28/doc-inkahrcf2536718.shtml)却找不到续费入口，而 [API 计费](https://api-docs.deepseek.com/quick_start/pricing)又在另一条路上；DSH 写代码很称手，但平时只想问个概念、顺着昨晚的推导接着聊时，还是怀念官网那种干净直接的对话感。于是就在左侧栏留了这个安静的聊天角落，顺便把「边读边动手」的交互图也带了进来。

## 本地开发

需要 Node.js 22.15+、Git 和仓库锁定的 pnpm 版本：

```bash
npm run build:webview
npm test
npm pack --dry-run
```

更多工程文档：[架构说明](docs/architecture.md) · [测试指南](docs/testing.md) · [发布流程](docs/release.md)。

## 致谢

GPTChat 从 [YinkaiYu/chat-in-dsh](https://github.com/YinkaiYu/chat-in-dsh) 发展而来，衷心感谢 YinkaiYu 及原项目贡献者打下的基础，原项目 [MIT 许可证](LICENSE)与第三方声明均完整保留。也感谢 DeepSeek 开源 [chat-demo](https://github.com/deepseek-ai/chat-demo)，以及 KaTeX、[Astral Python Build Standalone](https://github.com/astral-sh/python-build-standalone) 和 PyPI 社区。
