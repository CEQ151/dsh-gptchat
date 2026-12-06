<h1 align="center">GPTChat</h1>

<p align="center"><strong>ChatGPT-style interactive explanations in DeepSeek chat.</strong></p>

<p align="center">
  <a href="README.md">简体中文</a> ·
  <a href="#intelligent-ui">Interactive demo</a> ·
  <a href="#install">Install</a> ·
  <a href="https://github.com/CEQ151/dsh-gptchat/releases">Releases</a>
</p>

GPTChat brings DeepSeek’s official `chat-demo` frontend to DSH Desktop. Its **DSUI** engine adds visuals you can manipulate, animate, and refine inside a reply. The project is a fork of [YinkaiYu/chat-in-dsh](https://github.com/YinkaiYu/chat-in-dsh).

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

*Captured in DSH Desktop. The left shows a spherical coordinates explanation. The right shows another interactive view up close. Moving the azimuth slider updates P, its projection, and the readouts together.*

## Intelligent UI

**GPTChat takes ChatGPT Intelligent UI as a reference for interactive math and science explanations.** A spherical coordinates answer can first explain the radius and angles, then let you change them and watch the point, its projections, and the numeric readouts update in the same reply. [ChatGPT’s interactive math and science examples](https://openai.com/index/new-ways-to-learn-math-and-science-in-chatgpt/)

| Available now | What it does |
| --- | --- |
| Inline interactive visuals | Show function plots and 2D or 3D scenes alongside the explanation, with Mermaid for flowcharts |
| Sliders, live readouts, and animation | Update locally while keeping the origin, camera, and widget dimensions steady |
| In-place refinement | View the source, reset or refine a visual, and retry a failed staged visual |

### How DSUI makes a polished chart faster to produce

For spherical coordinates, the model supplies the ranges for `r`, `θ`, and `φ`, the coordinates of P, and the projection relationships. **DSUI supplies the axes, 3D projection, arrowheads, label placement, legend, and theme colors.** The engine makes those drawing decisions once, so each problem can focus on its own math. Change the azimuth and the browser recomputes the point locally while the axes and viewport stay stable.

**The ChatGPT speed target has two milestones: when you can start reading and when you can start interacting.** For explicit visual tasks in reasoning mode, GPTChat delivers the explanation first and generates the visual in a separate request. Once the visual is available, dragging a slider takes no model round trip. The “6 seconds” in the screenshot is the thinking time displayed for that turn. A matched end-to-end comparison still needs to measure when a readable solution and the first usable visual arrive.

> [!NOTE]
> **Intelligent UI is actively being refined.** Current priorities are stable layouts for complex scenes, waiting and recovery during staged generation, and consistent desktop interaction. The install section describes the available builds.

## Why GPTChat exists

A conversation can stop halfway through a problem when the free quota on DeepSeek’s website runs out. The web chat has no direct checkout for more quota, while the developer API has its own usage-based billing. [Reporting on web chat quotas](https://finance.sina.com.cn/tech/roll/2026-11-28/doc-inkahrcf2536718.shtml) · [DeepSeek API pricing](https://api-docs.deepseek.com/quick_start/pricing)

DeepSeek Harness is built to work in a project. It can read files, edit code, run commands, and follow a plan. The model gets tool descriptions and workspace instructions to do that work. For a question about a formula or a concept, I wanted the more direct style of DeepSeek’s web chat. [Harness user guide](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/guide/index.md) · [Harness system prompt](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/core/system-prompt/README.md)

**GPTChat is a separate chat panel in DSH.** It runs DeepSeek’s open-source `chat-demo` frontend and connects to the official API using credentials from DSH. Open GPTChat from the desktop sidebar for a chat, or return to your regular Harness session for project work. [DeepSeek chat-demo](https://github.com/deepseek-ai/chat-demo)

## Bring your web chat history along

- **Keep the familiar frontend.** Use conversations, reasoning, web search, citations, attachments, and math through `chat-demo`. The current source uses `deepseek-flash` on the official API. Turn off Generative UI to use the base prompt from `chat-demo` for ordinary chat. View and edit the plugin’s prompts under **Settings → System prompts**.
- **Import web conversations automatically.** Sign into DeepSeek web chat under **Settings → Experimental features** and enable automatic sync. GPTChat checks when the panel opens, when it comes back into view, and about every ten minutes while visible. Use the manual sync button to check immediately. This copies new or updated web conversations into GPTChat’s local history. To copy a regular DSH conversation, use its context menu.

## DSUI and dsh-genui

**When the goal is a polished, interactive visual for a math or physics explanation, GPTChat is the better fit.** A single DSUI scene can describe 3D axes, vectors, angles, and projections, with the engine handling their presentation. dsh-genui offers a broader set of components inside native DSH conversations.

| | GPTChat · DSUI | dsh-genui |
| --- | --- | --- |
| What the model supplies | Geometry and parameters in `DSUI.scene` or `DSUI.lab`, with reusable projection, labeling, and legends | Declarative `dsh-ui` components, including function plots, ECharts, 3D scenes, and custom visuals |
| Built-in presentation | Purpose-built drawing for math and physics diagrams, with consistent arrowheads, label placement, themes, and a stable viewport | General-purpose components and layouts for dashboards, tables, and forms, with local updates available |
| When readers can start | Explicit visual tasks in reasoning mode deliver a readable explanation before generating the visual | Components can mount as the native DSH reply streams |
| Moving a slider | DSUI recalculates locally and keeps the coordinate frame and viewport steady | Sorting, filtering, and plot sliders can run locally. Designated actions can reach the model |
| Where it runs | A dedicated DeepSeek chat panel with incremental history import | Native DSH conversations with dashboards, forms, quizzes, and work surfaces |

[dsh-genui capability matrix](https://github.com/omdsh-dev/dsh-genui#-capability-matrix) · [DSUI rendering implementation](webview/patches/0001-dsh-integration.patch)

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

## Development

Use Node.js 22.15+, Git, and the repository’s pinned pnpm version.

```bash
npm run build:webview
npm test
npm pack --dry-run
```

[Architecture](docs/architecture.md) · [Testing](docs/testing.md) · [Release process](docs/release.md)

## Acknowledgments

**Thank you to YinkaiYu and the contributors to [chat-in-dsh](https://github.com/YinkaiYu/chat-in-dsh).** GPTChat forks that project and inherits its integration of the official chat frontend into a DSH panel. The original MIT notice and frontend third-party licenses remain in the repository. [MIT license](LICENSE)

Thanks to DeepSeek for open-sourcing [chat-demo](https://github.com/deepseek-ai/chat-demo). KaTeX renders math. The managed Python runtime comes from [Astral Python Build Standalone](https://github.com/astral-sh/python-build-standalone), with scientific packages from PyPI.
