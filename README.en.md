# dsh-gptchat

[简体中文](README.md) · [GitHub Releases](https://github.com/CEQ151/dsh-gptchat/releases) · [MIT license](LICENSE)

GPTChat is a separate chat panel for DeepSeek Harness (DSH). It uses your DSH DeepSeek account and supports reasoning, web search, citations, Markdown, math, and file previews. Mermaid and SVG have dedicated previews, and interactive widgets can be controlled in Settings.

## Install from a DSH conversation

Send this instruction in a regular **DeepSeek Harness Desktop** conversation. DSH may request approval according to the current conversation's permissions.

> Use `plugin_manager` to install and enable `https://github.com/CEQ151/dsh-gptchat/releases/download/v1.6.0/dsh-gptchat-1.6.0.tgz`. If `chat-in-dsh` is enabled in this profile, disable the old plugin and keep the chat history. Verify the installed version and enabled state of `dsh-gptchat`.

You can also paste the same tarball URL in **Plugins → Add plugin**. Open **GPTChat** from the left sidebar after installation. If the panel is blank after you install GPTChat before disabling the old plugin, restart DSH. Requests use the DeepSeek account you have already signed into in DSH. Charges follow the rules of the configured API or gateway.

## Local Python

On macOS with Seatbelt and authenticated DSH host access, GPTChat prepares a pinned Python 3.13 runtime with NumPy, SciPy, SymPy, and mpmath when you first open the panel. Setup needs access to GitHub and PyPI. Check progress and retry in **Settings → Experimental features → Python sandbox** while continuing to chat.

Once the environment is ready and enabled, an endpoint that supports client tools can request local calculations. The sandbox restricts networking, file access, execution time, and output. Local Python is currently available on macOS.

## Updates and history

- Copy the target tarball URL from [Releases](https://github.com/CEQ151/dsh-gptchat/releases). Ask DSH to use `plugin_manager` to remove the current `dsh-gptchat` package, install and enable the target, and verify the version. Use the previous release URL to roll back.
- Updates and migration from `chat-in-dsh` reuse the panel's history in the same desktop profile. To copy a DSH session into GPTChat, use **Import to web chat** from the session menu.
- Use **Settings → Data management** to back up the panel history or import a history ZIP from DeepSeek. ZIP import replaces the panel history. One-way web sync is available in **Experimental features**.

## Development

Use Node.js 22.12+, Git, and the pnpm version in the repository manifest.

```bash
npm run build:webview
npm test
npm pack --dry-run
```

See the [architecture](docs/architecture.md), [testing](docs/testing.md), and [release](docs/release.md) notes.

## Credits and licenses

This project continues [YinkaiYu/chat-in-dsh](https://github.com/YinkaiYu/chat-in-dsh) and uses DeepSeek's open-source [chat-demo](https://github.com/deepseek-ai/chat-demo). The original MIT notice and frontend third-party licenses are included. The managed runtime comes from [Astral Python Build Standalone](https://github.com/astral-sh/python-build-standalone) and uses pinned scientific packages from PyPI.
