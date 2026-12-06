# dsh-gptchat

[English](README.en.md) · [GitHub Releases](https://github.com/CEQ151/dsh-gptchat/releases) · [MIT 许可证](LICENSE)

GPTChat 是 DeepSeek Harness（DSH）的独立聊天面板。它通过 DSH 登录的 DeepSeek 账户转发请求，支持深度思考、智能搜索、引用、Markdown 与公式。附件可以在面板内预览，生成的 Mermaid 和 SVG 有独立图表视图，交互演示可在设置中开关。

## 在 DSH 中安装

在 **DeepSeek Harness Desktop 的普通会话**中发送下面这段指令。插件管理器可能会按当前会话的权限设置请求批准。

> 请用 `plugin_manager` 安装并启用 GPTChat：`https://github.com/CEQ151/dsh-gptchat/releases/download/v1.6.0/dsh-gptchat-1.6.0.tgz`。如果当前配置已启用 `chat-in-dsh`，请先停用旧插件，保留聊天记录。请核对 `dsh-gptchat` 的安装版本和启用状态。

也可以打开 **插件 → 添加插件**，粘贴同一个 `.tgz` 地址，安装并启用。完成后在左侧全局面板打开 **GPTChat**。如果先装了新插件再停用旧插件，遇到空白面板可以重启 DSH。GPTChat 会沿用已登录的 DeepSeek 账户。消息按 DeepSeek API 或所配置网关的实际规则计费。

## Python 计算

1.7.0 候选版为 Apple Silicon macOS 和 Windows 10/11（x64、ARM64）提供受管 Python 3.13，以及固定版本的 NumPy、SciPy、SymPy 和 mpmath。首次打开 GPTChat 时，插件会从 GitHub 和 PyPI 自动下载、校验环境，并在系统沙箱中自检。可以在 **设置 → 实验性功能 → Python 计算沙箱** 查看进度或重试，准备期间可以继续聊天。

环境就绪且开关开启后，支持客户端工具调用的 DeepSeek 端点可以让 GPTChat 本地进行数值或符号计算。macOS 使用 Seatbelt，Windows 使用 AppContainer。上方的 v1.6.0 安装链接只包含 macOS 的本地计算支持。

## 更新与历史

- 从 [Releases](https://github.com/CEQ151/dsh-gptchat/releases) 复制目标版本的 `.tgz` 地址。请 DSH 的 `plugin_manager` 按顺序移除当前 `dsh-gptchat` 包、安装并启用新地址，最后核对版本。更新途中可通过同一流程用原版本恢复。
- 同一桌面配置中，从 `chat-in-dsh` 迁移或更新 GPTChat 都会继续读取原来的面板历史。面板历史与 DSH 会话分别保存。要复制一条 DSH 会话，在其右键菜单中选择「导入到网页版」。
- 「设置 → 数据管理」支持导出备份和导入 DeepSeek 官网历史 ZIP。导入 ZIP 会覆盖面板历史，导入前可以先导出备份。官网单向增量同步位于「实验性功能」。

## 开发

使用 Node.js 22.12+、Git 和仓库锁定的 pnpm 版本。

```bash
npm run build:webview
npm test
npm pack --dry-run
```

前端来源和集成补丁见[架构文档](docs/architecture.md)。[测试说明](docs/testing.md)记录自动测试和真机检查，[发布流程](docs/release.md)记录候选包与 GitHub Release 的验证步骤。

## 来源与许可

项目从 [YinkaiYu/chat-in-dsh](https://github.com/YinkaiYu/chat-in-dsh) 分支发展，前端基于 DeepSeek 官方开源的 [chat-demo](https://github.com/deepseek-ai/chat-demo)。仓库保留原项目的 MIT 声明和前端第三方许可。Python 运行时来自 [Astral Python Build Standalone](https://github.com/astral-sh/python-build-standalone)，科学计算依赖使用 PyPI 发布的固定版本。
