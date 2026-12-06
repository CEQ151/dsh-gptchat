<h1 align="center">GPTChat</h1>

<p align="center"><strong>Bring the familiar DeepSeek chat into DSH Desktop, with diagrams you can reach in and drag.</strong></p>

<p align="center">
  <a href="README.md">简体中文</a> ·
  <a href="#install-and-update">Install</a> ·
  <a href="#highlights">Highlights</a> ·
  <a href="#development">Development</a> ·
  <a href="https://www.npmjs.com/package/dsh-gptchat">npm</a> ·
  <a href="https://github.com/CEQ151/dsh-gptchat/releases">Releases</a>
</p>

GPTChat is a standalone chat panel in DeepSeek Harness (DSH). It brings DeepSeek’s open-source [chat-demo](https://github.com/deepseek-ai/chat-demo) frontend to the desktop and pairs it with our **DSUI** engine—so when you are unpacking a math, physics, or geometry idea, the reply can embed a diagram you can drag, animate, and refine right in place.

<table>
  <thead>
    <tr>
      <th width="62%">Interactive visuals inside a reply</th>
      <th width="38%">Diagram, readouts, and controls</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td valign="top"><img src="docs/assets/gptchat-desktop.png" alt="GPTChat showing a spherical coordinates explanation and 3D diagram in DSH Desktop" width="100%"></td>
      <td valign="top"><img src="docs/assets/gptchat-spherical-controls.png" alt="A close-up of projections, numeric readouts, and spherical-coordinate sliders" width="100%"></td>
    </tr>
  </tbody>
</table>

*Captured in DSH Desktop. Slide the azimuth φ and point P, its projection P′, and the live formula readouts all move together.*

## Install and update

> [!TIP]
> **Fastest way**: Open **DSH Desktop → Plugins → Add plugin**, enter `dsh-gptchat`, install and enable it, then open **GPTChat** from the left sidebar. Future updates can be applied with one click from the Plugins page.

Or send this in a regular DSH conversation:

> Use `plugin_manager` to install and enable `dsh-gptchat`, and verify its installed version and enabled state.

- **No extra API key setup**: Reuses the DeepSeek account or API key already configured in DSH, billed under official service rules.
- **Offline packages & pinning**: Changelogs and `.tgz` archives are on [Releases](https://github.com/CEQ151/dsh-gptchat/releases); pin or roll back with `dsh-gptchat@<version>`.

## Highlights

- **Interactive math & science visuals (DSUI)**: Inspired by [ChatGPT’s interactive math and science explanations](https://openai.com/index/new-ways-to-learn-math-and-science-in-chatgpt/), supporting function plots, 2D/3D scenes, and Mermaid flowcharts. Axes, 3D projections, arrows, label placement, and themes are handled by **DSUI** (see the [integration patch](webview/patches/0001-dsh-integration.patch))—in reasoning mode the written answer arrives first and the visual follows, sliders recalculate locally with rock-steady framing, and you can inspect source, reset, refine in place, or retry.
- **Familiar DeepSeek chat experience**: Keeps `chat-demo`’s multi-thread chat, Deep Thinking, web search, citations, attachments, and math rendering in its own sidebar panel without disturbing your coding sessions. Connects to `deepseek-flash` on the official API; turn off **Generative UI** anytime for plain chat, or customize prompts under **Settings → System prompts**.
- **Bring your web chat history along**: Sign into DeepSeek web chat under **Settings → Experimental features** to enable automatic one-way incremental sync, or right-click any regular DSH conversation to copy it over. Export backups or import a DeepSeek history ZIP under **Settings → Data management** (manual ZIP import replaces local history).
- **Built-in local Python sandbox**: Quietly sets up an isolated Python 3.13 environment with NumPy, SciPy, SymPy, and mpmath on Apple Silicon macOS (Seatbelt) and Windows 10/11 (x64 / ARM64, AppContainer) without blocking chat. Check status under **Settings → Experimental features → Python sandbox**.

> [!NOTE]
> Interactive visuals are still being actively polished for complex scene layouts and staged generation recovery; improvements ship directly via npm updates.

## Why GPTChat exists

It started with a simple annoyance: hitting the [daily free quota](https://finance.sina.com.cn/tech/roll/2026-11-28/doc-inkahrcf2536718.shtml) halfway through a problem on DeepSeek’s website with no way to pay and continue, while [pay-as-you-go API billing](https://api-docs.deepseek.com/quick_start/pricing) lived on a separate track. DSH is great for coding inside a workspace, yet sometimes you just want the direct, uncluttered feel of DeepSeek’s web chat—so GPTChat carves out that quiet corner in the sidebar and adds interactive visuals you can play with.

## Development

Requires Node.js 22.15+, Git, and the repository’s pinned pnpm version:

```bash
npm run build:webview
npm test
npm pack --dry-run
```

More docs: [Architecture](docs/architecture.md) · [Testing](docs/testing.md) · [Release process](docs/release.md).

## Acknowledgments

GPTChat grew out of [YinkaiYu/chat-in-dsh](https://github.com/YinkaiYu/chat-in-dsh). Sincere thanks to YinkaiYu and all contributors to the original project; its [MIT license](LICENSE) and third-party notices remain intact. Thanks as well to DeepSeek for open-sourcing [chat-demo](https://github.com/deepseek-ai/chat-demo), and to KaTeX, [Astral Python Build Standalone](https://github.com/astral-sh/python-build-standalone), and PyPI.
