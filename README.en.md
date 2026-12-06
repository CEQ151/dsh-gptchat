<h1 align="center">GPTChat</h1>

<p align="center"><strong>Bring the familiar DeepSeek chat into DSH Desktop, with diagrams you can reach in and drag.</strong></p>

<p align="center">
  <a href="README.md">简体中文</a> ·
  <a href="#why-gptchat-exists">Story</a> ·
  <a href="#making-math-and-diagrams-move">Interactive visuals</a> ·
  <a href="#install-and-update">Install</a> ·
  <a href="https://github.com/CEQ151/dsh-gptchat/releases">Releases</a>
</p>

GPTChat is a standalone chat panel in DeepSeek Harness (DSH), forked from [YinkaiYu/chat-in-dsh](https://github.com/YinkaiYu/chat-in-dsh). It brings DeepSeek’s open-source [chat-demo](https://github.com/deepseek-ai/chat-demo) frontend to the desktop and pairs it with our **DSUI** engine—so when you are unpacking a math, physics, or geometry idea, the reply can come with a diagram you can drag, animate, and refine right in place.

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

*Captured in DSH Desktop. On the left is a conversation about spherical coordinates; on the right is a close-up of another interactive view—slide the azimuth φ and point P, its projection P′ on the xy-plane, and the live coordinate and area-element readouts all move together.*

## Why GPTChat exists

It starts with a familiar frustration. You are halfway through working out a problem on DeepSeek’s website when a banner pops up saying the [daily free quota is used up](https://finance.sina.com.cn/tech/roll/2026-11-28/doc-inkahrcf2536718.shtml). Even if you are happy to pay to keep the thread going, there is no checkout button on the web page—meanwhile the developer platform offers [pay-as-you-go API billing](https://api-docs.deepseek.com/quick_start/pricing) on a separate track.

Opening DeepSeek Harness feels different too. DSH is built for working inside a project—reading files, editing code, running commands—with a full set of [tool instructions and workspace conventions](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/core/system-prompt/README.md) behind the scenes (see the [Harness user guide](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/guide/index.md)). Yet half the time you do not want an agent touching a repository; you just want to ask about a concept or pick up last night’s derivation with the clean, direct back-and-forth of DeepSeek’s web chat.

So GPTChat carves out a quiet corner in the left sidebar. It leaves your regular Harness sessions untouched and connects to the official DeepSeek API using the DeepSeek account or API key already configured in DSH. Project work stays in Harness; everyday thinking gets its own room.

## Making math and diagrams move

Spend enough time asking math and physics questions and you quickly hit the limits of plain text. Seeing [ChatGPT’s interactive math and science explanations](https://openai.com/index/new-ways-to-learn-math-and-science-in-chatgpt/) made that click: instead of staring at a wall of symbols, it is far easier to understand a system when you can move a variable and watch what changes.

Take the spherical coordinates example above. The reply explains the radius `r`, polar angle `θ`, and azimuth `φ` first, then unfolds a 3D interactive diagram right below. Drag a slider and point `P` swings through space while its projection `P′` and live formula readouts update on the spot.

Alongside 2D and 3D math and physics scenes, GPTChat supports function curves and Mermaid flowcharts. Once a visual appears, it is not frozen: you can inspect its source code, reset it, ask to refine it in place, or retry a staged visual if generation hits a snag—without redoing the whole turn.

### Why the diagrams stay steady and feel responsive

Asking a model to hand-code every drawing primitive from scratch invites tiny bugs—tilted axes, overlapping labels, or a viewport that jumps whenever a slider moves. We moved those reusable drawing fundamentals into **DSUI** (see the [integration patch](webview/patches/0001-dsh-integration.patch)): axes, 3D projection, arrowheads, label placement, legends, and theme colors are handled by the engine. For each question, the model only needs to describe the math—ranges for `r`, `θ`, and `φ`, point coordinates, and projection relationships.

Splitting the work this way helps in two noticeable ways. First, you do not have to wait in the dark: in reasoning mode, when you explicitly ask for a visual, GPTChat delivers the written explanation first so you can start reading right away, then generates the diagram in a follow-up pass. Second, once the widget is ready, dragging a slider runs entirely in the browser with no model round trip, keeping the coordinate frame and layout rock steady.

> [!NOTE]
> Interactive visuals are still being refined. We are actively improving layout stability for complex scenes, staged generation waiting and recovery, and desktop polish—future updates can be applied right from the DSH Plugins page.

## Familiar interface, with your history along for the ride

Switching to a new chat window should not mean relearning everything. GPTChat keeps `chat-demo` feeling like itself—multiple threads, Deep Thinking, web search, citations, attachments, and math rendering all work the way you expect. The current release connects to `deepseek-flash` on the official API. If you ever want plain text chat, turn off **Generative UI** to return to `chat-demo`’s clean base prompt. You can inspect or customize the plugin’s prompts anytime under **Settings → System prompts**.

You do not have to leave your DeepSeek web history behind either. Sign into DeepSeek web chat under **Settings → Experimental features** and enable automatic incremental sync. GPTChat quietly checks for new or updated web conversations when you open the panel, bring it back into focus, or roughly every ten minutes while visible (with a manual **Sync now** button whenever you want). Everything imports one-way into local history while messages written in GPTChat stay local. To bring over a regular DSH conversation, just right-click it in DSH.

### Built-in local Python

When a problem calls for real numerical or symbolic calculation, mental math is rarely enough. GPTChat prepares an isolated Python 3.13 environment in the background with NumPy, SciPy, SymPy, and mpmath on Apple Silicon macOS and Windows 10/11 (x64 and ARM64). You can keep chatting while it sets up, and check progress or retry under **Settings → Experimental features → Python sandbox**. Once ready, DeepSeek can invoke it inside an OS sandbox—Seatbelt on macOS and AppContainer on Windows.

## How DSUI compares with dsh-genui

If you explore the DSH plugin ecosystem, you will likely come across [dsh-genui](https://github.com/omdsh-dev/dsh-genui#-capability-matrix). Both plugins aim to take replies beyond plain text, just from different angles:

`dsh-genui` lives right inside native DSH conversations and excels at composing rich declarative UI—dashboards, tables, forms, quizzes, ECharts, and 3D views—turning a chat thread into a flexible workspace. GPTChat is more like a dedicated study desk: a standalone DeepSeek chat panel with web-history sync and a `DSUI` (`DSUI.scene` / `DSUI.lab`) renderer tuned specifically for axes, vectors, angles, and projections in math and physics diagrams.

| | GPTChat · DSUI | dsh-genui |
| --- | --- | --- |
| Where it lives | Dedicated DeepSeek chat panel with automatic web-history sync | Native DSH conversations for dashboards, forms, quizzes, and work surfaces |
| What the model writes | Geometry and parameters in `DSUI.scene` / `DSUI.lab`, with projection, labels, and legends handled by the engine | Declarative `dsh-ui` components spanning plots, ECharts, 3D scenes, and custom visuals |
| Default look | Purpose-built for math and physics diagrams with consistent arrowheads, label avoidance, themes, and fixed framing | General-purpose component layouts with flexible composition and local updates |
| Reading experience | Explicit visual tasks in reasoning mode deliver the text explanation first, then stage the visual | Components mount as the native DSH reply streams |
| Interaction | Sliders recalculate locally while keeping axes and viewport steady | Sorting, filtering, and sliders run locally; designated actions can round-trip to the model |

## Install and update

Open **DSH Desktop → Plugins → Add plugin**, enter `dsh-gptchat`, install and enable it, then open **GPTChat** from the left sidebar. Whenever a new version is published, you can update straight from the Plugins page without hunting for package URLs.

You can also install it by sending this in a regular DSH conversation:

> Use `plugin_manager` to install and enable `dsh-gptchat`. If `chat-in-dsh` is enabled, disable it and keep its chat history. Verify the installed version and enabled state of `dsh-gptchat`.

Changelogs and offline `.tgz` archives are also available on the [Releases](https://github.com/CEQ151/dsh-gptchat/releases) page.

A few quick notes before you start:

- **Migrating from `chat-in-dsh`**: Under the same desktop profile, your existing panel history carries over automatically. If the panel opens blank right after switching, restart DSH.
- **Account and billing**: GPTChat reuses the DeepSeek account or API key configured in DSH and follows the official service’s billing rules.
- **Rollbacks and backups**: To pin or roll back to a specific version, install `dsh-gptchat@<version>` or a `.tgz` from Releases. Use **Settings → Data management** to export a backup or import a DeepSeek history ZIP (note that manual ZIP import replaces local panel history, while incremental web sync runs separately under Experimental features).

## Development

With Node.js 22.15+, Git, and the repository’s pinned pnpm version:

```bash
npm run build:webview
npm test
npm pack --dry-run
```

For deeper notes on internals, testing, and releases, see [Architecture](docs/architecture.md) · [Testing](docs/testing.md) · [Release process](docs/release.md).

## Acknowledgments

GPTChat grew out of [chat-in-dsh](https://github.com/YinkaiYu/chat-in-dsh). Sincere thanks to YinkaiYu and all contributors to the original project for laying the foundation that brings the official chat frontend into a DSH panel. The original [MIT license](LICENSE) and third-party frontend notices remain intact in the repository.

Thanks as well to DeepSeek for open-sourcing [chat-demo](https://github.com/deepseek-ai/chat-demo), and to KaTeX, [Astral Python Build Standalone](https://github.com/astral-sh/python-build-standalone), and the PyPI ecosystem that make math rendering and managed local scientific computing possible.
