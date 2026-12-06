# GPTChat · DeepSeek web chat inside DSH

[简体中文](README.md) · [Install](#install) · [Releases](https://github.com/CEQ151/dsh-gptchat/releases)

A conversation can stop halfway through a problem when the free quota on DeepSeek’s website runs out. The web chat has no direct checkout for more quota, while the developer API has its own usage-based billing. [Reporting on web chat quotas](https://finance.sina.com.cn/tech/roll/2026-11-28/doc-inkahrcf2536718.shtml) · [DeepSeek API pricing](https://api-docs.deepseek.com/quick_start/pricing)

DeepSeek Harness is built to work in a project. It can read files, edit code, run commands, and follow a plan. The model gets tool descriptions and workspace instructions to do that work. For a question about a formula or a concept, I wanted the more direct style of DeepSeek’s web chat. [Harness user guide](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/guide/index.md) · [Harness system prompt](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/core/system-prompt/README.md)

**GPTChat is a separate chat panel in DSH.** It runs DeepSeek’s open-source `chat-demo` frontend and connects to the official API using credentials from DSH. Open GPTChat from the desktop sidebar for a chat, or return to your regular Harness session for project work. [DeepSeek chat-demo](https://github.com/deepseek-ai/chat-demo)

![A spherical coordinates lesson with three working sliders in GPTChat, captured in DSH Desktop](docs/assets/gptchat-desktop.jpg)

*Captured in DSH Desktop. The diagram and sliders are part of the same chat reply.*

## Bring your web chat history along

- **Keep the familiar frontend.** Use conversations, reasoning, web search, citations, attachments, and math through `chat-demo`. The current source uses `deepseek-flash` on the official API. Turn off Generative UI to use the base prompt from `chat-demo` for ordinary chat. View and edit the plugin’s prompts under **Settings → System prompts**.
- **Import web conversations automatically.** Sign into DeepSeek web chat under **Settings → Experimental features** and enable automatic sync. GPTChat checks when the panel opens, when it comes back into view, and about every ten minutes while visible. Use the manual sync button to check immediately. This copies new or updated web conversations into GPTChat’s local history. To copy a regular DSH conversation, use its context menu.

![The automatic and manual web chat import settings in DSH Desktop](docs/assets/gptchat-web-sync.jpg)

## Try the idea while reading the answer

In a spherical coordinates lesson, the answer explains what the radius and the two angles mean. Then you can move the azimuth slider and watch the point circle the axis. The coordinates update in place, with the origin and the size of the diagram held steady.

GPTChat implements several interaction patterns familiar from ChatGPT Intelligent UI, including inline diagrams, adjustable inputs, live values, animation, reset, and in-place refinement. The project’s **DSUI** engine draws function plots and 2D and 3D mathematical scenes. Mermaid handles flowcharts. [ChatGPT’s interactive math and science examples](https://openai.com/index/new-ways-to-learn-math-and-science-in-chatgpt/)

The model describes the coordinates, formulas, and ranges. DSUI handles projection and drawing locally, including changes made with a slider. With reasoning enabled in the current source, a prompt that explicitly asks for an explanation and a diagram can stream the written answer first and make one follow-up request for the visuals. This lets you read the explanation while waiting for the diagram. Time to the first answer still depends on the model and the problem.

## GPTChat and dsh-genui

| | GPTChat | dsh-genui |
| --- | --- | --- |
| Where it runs | A separate DeepSeek chat panel inside DSH, with its own history and incremental import from web chat | Interactive components inside native DSH assistant replies |
| Typical use | Function plots, math and physics demonstrations, and refinable visuals alongside explanations | Dashboards, filterable tables, forms, quizzes, media, and interactive work surfaces |
| Interaction | Sandboxed `ui` blocks with local calculations and rendering in DSUI | Declarative `dsh-ui` components with local interactions and optional actions that send an event back to the model |
| When visuals appear | Can finish the explanation before making a separate visual request for explicit visual tasks | Components can mount as the native DSH reply streams |

Use GPTChat for the familiar DeepSeek conversation view with diagrams and formulas. Use dsh-genui to add structured work surfaces and model-connected actions to your Harness sessions. [dsh-genui capability matrix](https://github.com/omdsh-dev/dsh-genui#-capability-matrix)

## Install

Open **DSH Desktop → Plugins → Add plugin**, paste the `.tgz` URL for the version you want from [Releases](https://github.com/CEQ151/dsh-gptchat/releases), install it, and enable it. Open **GPTChat** from the left sidebar.

- [v1.6.0 stable release](https://github.com/CEQ151/dsh-gptchat/releases/tag/v1.6.0).
- [v1.7.0-rc.1 Windows test release](https://github.com/CEQ151/dsh-gptchat/releases/tag/v1.7.0-rc.1). Staged visuals and some settings on this page reflect the current source and local candidate builds. Each release page describes what its package includes.

You can also send this in a regular DSH conversation:

> Use `plugin_manager` to install and enable `https://github.com/CEQ151/dsh-gptchat/releases/download/v1.6.0/dsh-gptchat-1.6.0.tgz`. If `chat-in-dsh` is enabled, disable it and keep its chat history. Verify the installed version and enabled state of `dsh-gptchat`.

Migration from `chat-in-dsh` reuses the panel’s history in the same DSH profile. If the panel opens blank after switching, restart DSH. Requests use the DeepSeek account or API key configured in DSH and are subject to the official service’s billing rules.

To update, copy the target tarball URL from Releases, remove the current GPTChat plugin, then install and enable the target. Roll back by reinstalling the previous release. Use **Settings → Data management** to export a backup or import a DeepSeek history ZIP. Manual ZIP import replaces the panel’s history. Incremental web sync is available separately in Experimental features.

### Local Python

The 1.7.0 candidate can prepare Python 3.13 with NumPy, SciPy, SymPy, and mpmath on Apple Silicon macOS and Windows 10/11 (x64 and ARM64). You can keep chatting while it sets up. Check progress or retry in **Settings → Experimental features → Python sandbox**. Once ready, DeepSeek can call it for numerical and symbolic calculations. macOS uses Seatbelt and Windows uses AppContainer. v1.6.0 provides local calculation on Apple Silicon macOS.

## Development and credits

Use Node.js 22.15+, Git, and the repository’s pinned pnpm version.

```bash
npm run build:webview
npm test
npm pack --dry-run
```

[Architecture](docs/architecture.md) · [Testing](docs/testing.md) · [Release process](docs/release.md)

GPTChat continues [YinkaiYu/chat-in-dsh](https://github.com/YinkaiYu/chat-in-dsh) and uses [DeepSeek chat-demo](https://github.com/deepseek-ai/chat-demo). The original MIT notice and frontend third-party licenses are included. KaTeX renders math. The managed Python runtime comes from [Astral Python Build Standalone](https://github.com/astral-sh/python-build-standalone), with scientific packages from PyPI. [MIT license](LICENSE)
