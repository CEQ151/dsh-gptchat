import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { registerHooks } from 'node:module'
import * as frontendHooks from './fixtures/frontend-module-loader.mjs'

registerHooks(frontendHooks)
import { fileURLToPath, pathToFileURL } from 'node:url'

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const patchPath = path.join(project, 'webview', 'patches', '0001-dsh-integration.patch')

function sourceFromPatch(file) {
  const lines = readFileSync(patchPath, 'utf8').replace(/\r\n/g, '\n').split('\n')
  const start = lines.findIndex((line) => line.startsWith(`diff --git a/${file} b/${file}`))
  assert.notEqual(start, -1, `补丁里没有 ${file}`)
  const kept = []
  let inHunk = false
  for (let index = start + 1; index < lines.length; index += 1) {
    const line = lines[index]
    if (line.startsWith('diff --git ')) break
    if (line.startsWith('@@')) {
      inHunk = true
      continue
    }
    if (!inHunk || line.startsWith('\\') || line.startsWith('-')) continue
    if (line.startsWith('+')) kept.push(line.slice(1))
    else if (line.startsWith(' ')) kept.push(line.slice(1))
  }
  return kept.join('\n')
}

let tempDir
function ensurePatchFiles(files) {
  tempDir ??= mkdtempSync(path.join(tmpdir(), 'chat-in-dsh-genui-'))
  for (const file of files) {
    const target = path.join(tempDir, file)
    if (!existsSync(target)) {
      mkdirSync(path.dirname(target), { recursive: true })
      writeFileSync(target, sourceFromPatch(file), 'utf8')
    }
  }
}

function frontendModuleUrl(file, deps = []) {
  const vendorFile = path.join(project, 'webview', 'vendor', 'chat-demo', file)
  if (existsSync(vendorFile)) {
    return pathToFileURL(vendorFile).href
  }
  ensurePatchFiles([file, ...deps])
  return pathToFileURL(path.join(tempDir, file)).href
}

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial))
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null
    },
    setItem(key, value) {
      map.set(key, String(value))
    },
  }
}

const genUi = await import(frontendModuleUrl('src/services/chat/generativeUi.ts', ['src/services/markdown/visualCard.ts']))
const runner = await import(frontendModuleUrl('src/services/markdown/generativeUiRunner.ts'))

test.after(() => {
  if (tempDir) rmSync(tempDir, { recursive: true, force: true })
})

test('Generative UI 配置默认开启，并支持关闭与持久化', () => {
  const storage = createMemoryStorage()
  assert.deepEqual(genUi.loadGenerativeUi(storage), { enabled: true })

  const disabled = genUi.saveGenerativeUi({ enabled: false }, storage)
  assert.deepEqual(disabled, { enabled: false })
  assert.deepEqual(genUi.loadGenerativeUi(storage), { enabled: false })

  const reenabled = genUi.saveGenerativeUi({ enabled: true }, storage)
  assert.deepEqual(reenabled, { enabled: true })
})

test('Generative UI 系统提示词按开关拼接，不覆盖原有 system prompt', () => {
  const base = 'Base system prompt'
  assert.equal(genUi.appendGenerativeUiPrompt(base, { enabled: false }), base)

  const combined = genUi.appendGenerativeUiPrompt(base, { enabled: true })
  assert.ok(combined.startsWith(base))
  assert.ok(combined.includes('```ui'))
  assert.ok(combined.includes('```svg'))
  assert.ok(combined.includes('```mermaid'))
  assert.ok(combined.includes('DSUI.plot'))
  assert.ok(combined.includes('DSUI.controls'))
  assert.ok(combined.includes('DSUI.readout'))

  const standalone = genUi.appendGenerativeUiPrompt(undefined, { enabled: true })
  assert.equal(standalone, genUi.GENERATIVE_UI_SYSTEM_PROMPT)
})

test('代码块分类：ui/genui/svg 默认预览，交互式 html 自动预览，简短 html 保持代码，普通语言不启用', () => {
  assert.deepEqual(runner.classifyGenerativeUiBlock('ui'), { kind: 'ui', defaultPreview: true })
  assert.deepEqual(runner.classifyGenerativeUiBlock('genui title="sine"'), {
    kind: 'ui',
    defaultPreview: true,
  })
  assert.deepEqual(runner.classifyGenerativeUiBlock('widget'), {
    kind: 'ui',
    defaultPreview: true,
  })
  assert.deepEqual(runner.classifyGenerativeUiBlock('svg'), { kind: 'svg', defaultPreview: true })
  assert.deepEqual(runner.classifyGenerativeUiBlock('html', '<div class="box">hello</div>'), {
    kind: 'html',
    defaultPreview: false,
  })
  assert.deepEqual(
    runner.classifyGenerativeUiBlock(
      'html',
      '<!DOCTYPE html><html><body><canvas id="c"></canvas><script>draw()</script></body></html>'
    ),
    { kind: 'html', defaultPreview: true }
  )
  assert.equal(runner.classifyGenerativeUiBlock('javascript'), null)
  assert.equal(runner.classifyGenerativeUiBlock('mermaid'), null)
  assert.equal(runner.classifyGenerativeUiBlock(''), null)
})

test('沙箱安全基线：仅 allow-scripts 且 CSP 禁止外网连接', () => {
  assert.equal(runner.GENERATIVE_UI_SANDBOX, 'allow-scripts')
  assert.ok(!runner.GENERATIVE_UI_SANDBOX.includes('allow-same-origin'))
  assert.ok(runner.GENERATIVE_UI_CSP.includes("connect-src 'none'"))
  assert.ok(runner.GENERATIVE_UI_CSP.includes("form-action 'none'"))
})

test('Runner 文档构建：注入 CSP、主题、桥接脚本并防 </script> 逃逸', () => {
  const html = runner.buildRunnerDocument({
    code: '<div id="app">hi</div><script>console.log(1)</script>',
    kind: 'ui',
    dark: true,
    widgetId: 'w-</script><img src=x>',
  })
  assert.ok(html.includes('Content-Security-Policy'))
  assert.ok(html.includes("connect-src 'none'"))
  assert.ok(html.includes('data-theme="dark"'))
  assert.ok(html.includes('window.DSUI'))
  assert.ok(!html.includes('w-</script>'))
  assert.ok(html.includes('w-\\u003c/script\\u003e'))
})

test('Runner 支持 SVG 与完整 HTML 文档注入', () => {
  const svgDoc = runner.buildRunnerDocument({
    code: '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="40"/></svg>',
    kind: 'svg',
    dark: false,
    widgetId: 'svg-1',
  })
  assert.ok(svgDoc.includes('dsui-svg-stage'))
  assert.ok(svgDoc.includes('<circle cx="50" cy="50" r="40"/>'))

  const fullDoc = runner.buildRunnerDocument({
    code: '<!doctype html><html><head><title>Demo</title></head><body><p>ok</p></body></html>',
    kind: 'html',
    dark: false,
    widgetId: 'html-1',
  })
  assert.ok(fullDoc.includes('Content-Security-Policy'))
  assert.ok(fullDoc.includes('data-dsui-vh-guard'))
  assert.ok(fullDoc.includes('<title>Demo</title>'))
  assert.ok(fullDoc.includes('<p>ok</p>'))
})

test('Runner 合并同一帧的高度测量，并继续报告真实脚本错误', () => {
  const html = runner.buildRunnerDocument({ code: '<div>plot</div>', kind: 'ui', dark: false, widgetId: 'widget' })
  const script = html.match(/<script>([\s\S]+?)<\/script>/u)[1]
  const events = new Map()
  const frames = []
  const posts = []
  let currentHeight = 124
  const root = { getBoundingClientRect: () => ({ height: currentHeight }), scrollHeight: 124 }
  const document = {
    readyState: 'loading', documentElement: { setAttribute() {} }, body: root,
    getElementById: () => root, addEventListener() {},
  }
  const window = {
    innerWidth: 600,
    addEventListener: (event, callback) => events.set(event, callback),
    requestAnimationFrame: (callback) => frames.push(callback),
    parent: { postMessage: (data) => posts.push(data) },
  }
  new Function('window', 'document', script)(window, document)
  window.DSUI.resize()
  window.DSUI.resize()
  assert.equal(frames.length, 1)
  frames[0]()
  assert.deepEqual(posts, [{ type: 'dsui:resize', id: 'widget', height: 124 }])
  events.get('pointerdown')({ target: { closest: () => true } })
  currentHeight = 340
  window.DSUI.resize()
  assert.equal(frames.length, 1)
  assert.equal(posts.length, 1)
  const warning = 'ResizeObserver loop completed with undelivered notifications.'
  events.get('error')({ message: warning, filename: 'about:srcdoc', lineno: 0, colno: 0 })
  events.get('error')({ message: warning, error: new Error(warning) })
  assert.deepEqual(posts.slice(1), [{ type: 'dsui:error', id: 'widget', message: warning }])
})

const katexFile = path.join(project, 'webview/vendor/chat-demo/node_modules/katex/dist/katex.mjs')
test('交互公式完整排版毕奥－萨伐尔定律的分式、向量和帽号', { skip: !existsSync(katexFile) }, async () => {
  const { default: katex } = await import(pathToFileURL(katexFile).href)
  const output = { classList: { contains: () => true }, innerHTML: '' }
  const window = { DSUI: {}, katex }
  new Function('window', 'document', runner.DSUI_RUNTIME_SCRIPT)(window, { querySelector: () => output })
  const eq = String.raw`d\vec{B}=\frac{\mu_0}{4\pi}\frac{I\,d\vec{l}\times\hat{r}}{r^2}`
  window.DSUI.readout('#r', [{ eq }, { label: '磁场强度', value: '181.5', unit: 'nT' }, ['方向', '+z']])
  assert.equal((output.innerHTML.match(/<mfrac>/gu) ?? []).length, 2)
  assert.equal((output.innerHTML.match(/<mover /gu) ?? []).length, 3)
  assert.match(output.innerHTML, /181\.5 nT/u)
  assert.match(output.innerHTML, /方向.*<b>\+z<\/b>/u)
  assert.match(window.DSUI.formatMath(String.raw`\notacommand{<em>}`), /&lt;em&gt;/u)
})

test('高度消息裁剪在安全范围内', () => {
  assert.equal(runner.clampWidgetHeight(20), 80)
  assert.equal(runner.clampWidgetHeight(320.2), 321)
  assert.equal(runner.clampWidgetHeight(5000), 1200)
  assert.equal(runner.clampWidgetHeight(NaN), null)
  assert.equal(runner.clampWidgetHeight('300'), null)
})

test('DSUI 微引擎脚本语法有效，且在模拟宿主内可正常生成 readout / diagram / controls', () => {
  // 1. 编译期语法校验（确保注入 iframe 的内联 JS 零语法错误）
  const fn = new Function('window', 'document', runner.DSUI_RUNTIME_SCRIPT)

  // 2. 轻量 DOM 桩测试 DSUI.readout 与 DSUI.diagram
  const elements = new Map()
  const makeEl = () => ({
    innerHTML: '',
    classList: {
      set: new Set(),
      contains(c) {
        return this.set.has(c)
      },
      add(c) {
        this.set.add(c)
      },
    },
  })
  const readoutEl = makeEl()
  const diagramEl = makeEl()
  elements.set('#r', readoutEl)
  elements.set('#d', diagramEl)

  const themeListeners = []
  let resizeCalls = 0
  const mockWindow = {
    __DSUI_ID__: 'test-w',
    parent: { postMessage() {} },
    DSUI: {
      isDark: () => true,
      onThemeChange: (cb) => themeListeners.push(cb),
      resize: () => {
        resizeCalls += 1
      },
    },
  }
  const mockDocument = {
    querySelector: (sel) => elements.get(sel) ?? null,
    getElementById: (id) => elements.get(`#${id}`) ?? null,
    body: makeEl(),
  }

  fn(mockWindow, mockDocument)
  assert.equal(typeof mockWindow.DSUI.plot, 'function')
  assert.equal(typeof mockWindow.DSUI.controls, 'function')
  assert.equal(typeof mockWindow.DSUI.readout, 'function')
  assert.equal(typeof mockWindow.DSUI.diagram, 'function')

  mockWindow.DSUI.readout('#r', [{ eq: 'y = sin(x)' }, { label: '周期', value: '6.28' }])
  assert.ok(readoutEl.innerHTML.includes('ui-eq'))
  assert.ok(readoutEl.innerHTML.includes('y = sin(x)'))
  assert.ok(readoutEl.innerHTML.includes('6.28'))

  mockWindow.DSUI.diagram('#d', {
    width: 680,
    height: 320,
    title: '毕奥-萨伐尔定律',
    nodes: [
      { id: 'a', x: 160, y: 160, label: '电流元 Idl', color: 'accent' },
      { id: 'b', x: 500, y: 160, label: '场点 P', color: 'teal', shape: 'circle', r: 28 },
    ],
    edges: [{ from: 'a', to: 'b', label: 'r', color: 'amber' }],
    vectors: [{ from: [500, 160], to: [500, 80], label: 'dB', color: 'danger' }],
    shapes: [{ type: 'angle', at: [160, 160], r: 30, startDeg: 0, endDeg: -45, label: 'θ' }],
  })
  assert.ok(diagramEl.innerHTML.startsWith('<svg '))
  assert.ok(diagramEl.innerHTML.includes('<defs><marker'))
  assert.ok(diagramEl.innerHTML.includes('毕奥-萨伐尔定律'))
  assert.ok(diagramEl.innerHTML.includes('电流元 Idl'))
  assert.ok(diagramEl.innerHTML.includes('dB'))
  assert.ok(diagramEl.innerHTML.includes('θ'))
  assert.ok(resizeCalls >= 1)

  // 3. 测试 DSUI.controls 状态更新与 reset（无 DOM 目标时也能纯状态运行）
  const observed = []
  const ctrl = mockWindow.DSUI.controls(
    null,
    { A: { label: '振幅', min: 0.5, max: 3, step: 0.1, value: 1 } },
    (s) => observed.push(s.A)
  )
  assert.deepEqual(observed, [1])
  ctrl.set({ A: 2.5 })
  assert.deepEqual(observed, [1, 2.5])
  ctrl.reset()
  assert.deepEqual(observed, [1, 2.5, 1])
})

test('流式 SVG 增量提取：去掉末尾半截标签并自动闭合未闭合父标签', () => {
  assert.equal(runner.extractStreamingSvg('<svg viewBox="0 0 560'), null)

  const partial =
    '<svg viewBox="0 0 560 280"><g><line x1="60" y1="220" x2="500" y2="220"/><path d="M 10 20'
  const safe = runner.extractStreamingSvg(partial)
  assert.equal(
    safe,
    '<svg viewBox="0 0 560 280"><g><line x1="60" y1="220" x2="500" y2="220"/></g></svg>'
  )

  const complete = '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="20"/></svg> trailing'
  assert.equal(
    runner.extractStreamingSvg(complete),
    '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="20"/></svg>'
  )
  const nested = '<svg viewBox="0 0 20 20"><svg><circle r="4"/></svg><text>x</text></svg>'
  assert.equal(runner.extractStreamingSvg(nested, false), nested)
  assert.equal(runner.extractStreamingSvg('<svg><circle r="4"/>', false), null)
})

test('一键深度精修：提取新代码块并原地替换 Markdown 中的目标围栏', () => {
  const prompt = genUi.buildRefineWidgetPrompt({
    kind: 'svg',
    code: '<svg viewBox="0 0 400 200"></svg>',
    question: '画毕奥-萨伐尔定律',
    answerContext: '电流元与磁场垂直',
  })
  assert.ok(prompt.includes('毕奥-萨伐尔定律'))
  assert.ok(prompt.includes('```svg'))

  const extracted = genUi.extractRefinedCodeBlock(
    '已修正方向：\n```svg\n<svg viewBox="0 0 560 280"><line x1="0" y1="0" x2="10" y2="10"/></svg>\n```',
    'svg'
  )
  assert.deepEqual(extracted, {
    lang: 'svg',
    code: '<svg viewBox="0 0 560 280"><line x1="0" y1="0" x2="10" y2="10"/></svg>',
  })

  const updated = genUi.rewriteCodeFence(
    '```ui\n> old-line-1\n> old-line-2\n> ```',
    '<svg viewBox="0 0 560 280"></svg>',
    'svg'
  )
  assert.equal(updated, '```svg\n> <svg viewBox="0 0 560 280"></svg>\n> ```')
})

test('SVG Data URI：解析 aspect-ratio、剥离脚本事件并注入主题变量', () => {
  assert.deepEqual(runner.parseSvgAspectRatio('<svg viewBox="0 0 340 200"></svg>'), {
    width: 340,
    height: 200,
  })
  assert.deepEqual(runner.parseSvgAspectRatio('<svg width="480" height="240"></svg>'), {
    width: 480,
    height: 240,
  })
  assert.equal(runner.parseSvgAspectRatio('<svg></svg>'), null)

  const unsafe =
    '<svg viewBox="0 0 340 180" onclick="alert(1)"><script>evil()</script><text x="10" y="20">ok</text></svg>'
  const uri = runner.buildSvgDataUri(unsafe, true)
  assert.ok(uri.startsWith('data:image/svg+xml;charset=utf-8,'))
  const decoded = decodeURIComponent(uri.slice('data:image/svg+xml;charset=utf-8,'.length))
  assert.ok(decoded.includes('xmlns="http://www.w3.org/2000/svg"'))
  assert.ok(!decoded.includes('<script>'))
  assert.ok(!decoded.includes('onclick='))
  assert.ok(decoded.includes('--ui-accent:#679efe'))
  assert.ok(decoded.includes('paint-order:stroke fill'))
})

test('流式占位高度预估与 DSUI v2（自动布局、数学排版、单项容错、view_state 恢复）', () => {
  assert.equal(runner.estimateWidgetPlaceholderHeight('DSUI.plot("#p", {}); DSUI.controls("#c", {})'), 460)
  assert.equal(runner.estimateWidgetPlaceholderHeight('DSUI.diagram("#d", {})'), 300)

  const fn = new Function('window', 'document', runner.DSUI_RUNTIME_SCRIPT)
  const elements = new Map()
  const makeEl = () => ({
    innerHTML: '',
    classList: {
      set: new Set(),
      contains(c) { return this.set.has(c) },
      add(c) { this.set.add(c) },
    },
  })
  const readoutEl = makeEl()
  const treeEl = makeEl()
  elements.set('#r', readoutEl)
  elements.set('#tree', treeEl)

  const posted = []
  const mockWindow = {
    __DSUI_ID__: 'w-v2',
    __DSUI_INITIAL_STATE__: { step: 2 },
    parent: { postMessage: (msg) => posted.push(msg) },
    DSUI: { isDark: () => false, onThemeChange: () => {}, resize: () => {} },
  }
  const mockDocument = {
    querySelector: (sel) => elements.get(sel) ?? null,
    getElementById: (id) => elements.get(`#${id}`) ?? null,
    body: makeEl(),
  }

  fn(mockWindow, mockDocument)

  // 1. 轻量数学排版
  mockWindow.DSUI.readout('#r', [{ eq: 'y = A\\cdot\\sin(\\omega x + \\varphi) + \\frac{1}{2}x^2 + k_x' }])
  assert.ok(readoutEl.innerHTML.includes('ω'))
  assert.ok(readoutEl.innerHTML.includes('φ'))
  assert.ok(readoutEl.innerHTML.includes('ui-frac'))
  assert.ok(readoutEl.innerHTML.includes('<sup>2</sup>'))
  assert.ok(readoutEl.innerHTML.includes('<sub>x</sub>'))

  // 2. DSUI.diagram tree 自动布局（缺省 x/y）+ 单项容错（坏 shape 不崩全图）+ 属性别名 text
  mockWindow.DSUI.diagram('#tree', {
    layout: 'tree',
    nodes: [
      { id: 'root', text: 'hanoi(3)' },
      { id: 'l', label: 'hanoi(2, A→B)' },
      { id: 'r', label: 'hanoi(2, B→C)' },
    ],
    edges: [
      { from: 'root', to: 'l', label: 'step 1' },
      { from: 'root', to: 'r', label: 'step 2' },
    ],
    shapes: [{ type: 'polygon', points: null }],
  })
  assert.ok(treeEl.innerHTML.startsWith('<svg '))
  assert.ok(treeEl.innerHTML.includes('hanoi(3)'))
  assert.ok(treeEl.innerHTML.includes('hanoi(2, A→B)'))

  // 3. view_state 初始状态恢复与变更回传
  const states = []
  const ctrl = mockWindow.DSUI.controls(
    null,
    { step: { type: 'stepper', steps: ['第一步', '第二步', '第三步'], value: 0 } },
    (s) => states.push(s.step)
  )
  assert.deepEqual(states, [2])
  ctrl.set({ step: 1 })
  assert.equal(states.length, 2)
  assert.deepEqual(states, [2, 1])
  assert.ok(posted.some((m) => m.type === 'dsui:state' && m.state?.step === 1))
})

test('纯 JS 写法的 ui 块自动包裹 <script> 执行，不渲染为纯文本', () => {
  const pureJs = "const el = document.createElement('div'); DSUI.plot(el, { curves: [] });"
  assert.equal(runner.looksLikePureJsWidget(pureJs), true)
  assert.equal(runner.looksLikePureJsWidget('<div class="ui-card"></div><script></script>'), false)

  const doc = runner.buildRunnerDocument({
    code: pureJs,
    kind: 'ui',
    dark: false,
    widgetId: 'js-only',
  })
  assert.ok(doc.includes('<div id="dsui-root">\n<script>\n' + pureJs))
})

// Record the actual runtime's Canvas paths. Browser QA separately checks pixel output.
function drawingHarness(width = 640) {
  const strokes = []
  let line
  const ctx = new Proxy({
    beginPath() { line = [] },
    moveTo(x, y) { line.push([x, y]) },
    lineTo(x, y) { line.push([x, y]) },
    stroke() { strokes.push({ color: this.strokeStyle, points: line }) },
  }, { get: (obj, key) => obj[key] ?? (() => {}) })
  const canvas = { style: {}, getContext: () => ctx }
  const make = () => ({
    children: [], style: {}, classList: { contains: () => true }, nodeType: 1,
    setAttribute() {}, appendChild(el) { this.children.push(el) },
    replaceChildren(...els) { this.children = els },
    querySelector(sel) { return sel.startsWith('canvas') ? canvas : null },
    querySelectorAll() { return [] },
  })
  const stage = { ...make(), clientWidth: width }
  const card = { querySelector: sel => sel.includes('stage') ? stage : make() }
  const doc = { createElement: make, getElementById: () => ({ querySelector: () => card }) }
  const window = { DSUI: { isDark: () => false, onThemeChange() {}, resize() {} } }
  new Function('window', 'document', runner.DSUI_RUNTIME_SCRIPT)(window, doc)
  return { stage, DSUI: window.DSUI, primary: () => strokes.filter(s => s.color === '#2478a8').map(s => s.points) }
}

test('绘图提示中的 plot 与 lab 实例可执行，图例使用与 SVG 一致的主体色', () => {
  const { DSUI, primary } = drawingHarness()
  const prompt = genUi.GENERATIVE_UI_RENDERING_PROMPT
  const plot = prompt.match(/DSUI\.plot\(\{[^\n]+?\}\)/u)[0]
  new Function('DSUI', plot)(DSUI)
  assert.ok(primary()[0].length > 360)
  const lab = prompt.match(/DSUI\.lab\(\{[^\n]+?\}\)\}\)/u)[0]
  let spec
  new Function('DSUI', lab)({ lab: input => { spec = input } })
  const view = spec.render({ k: 2 })
  assert.equal(view.plot.curves[0].fn(0.25), 0.5)
  assert.equal(view.readout[0].value, 2)
  DSUI.plot(view.plot)
  assert.ok(primary().length >= 2)
  for (const dark of [false, true]) {
    const xml = decodeURIComponent(runner.buildSvgDataUri('<svg></svg>', dark))
    assert.ok(xml.includes('--ui-primary:' + (dark ? '#74c5f5' : '#2478a8')))
  }
})

test('低采样阻尼振荡按像素细分，非有限值、跳变与显式断点不跨段连线', () => {
  const { DSUI, primary } = drawingHarness()
  const fn = x => Math.exp(-x / 8) * Math.cos(Math.PI * x)
  DSUI.plot({ x: [0, 10], y: [-1.2, 1.2], height: 290, curves: [{ fn, steps: 20 }] })
  const line = primary()[0]
  assert.ok(line.length > 21)
  let error = 0
  for (let i = 1; i < line.length; i++) {
    const [a, b] = line[i - 1], [c, d] = line[i]
    for (let j = 0; j <= 10; j++) {
      const t = j / 10
      const x = (a + (c - a) * t - 46) * 10 / 574
      error = Math.max(error, Math.abs(b + (d - b) * t - (140 - 100 * fn(x))))
    }
  }
  assert.ok(error < 0.5, '最大抽样误差 ' + error)
  for (const curve of [
    { fn: x => x < 2 ? 1 : 3 },
    { fn: x => x === 2 ? NaN : x },
    { fn: x => x, breaks: [2] },
  ]) {
    const h = drawingHarness()
    h.DSUI.plot({ x: [0, 4], y: [0, 4], curves: [{ ...curve, steps: 40 }] })
    assert.equal(h.primary().length, 2)
    for (const path of h.primary()) assert.ok(path.every(([x]) => x <= 333) || path.every(([x]) => x >= 333))
  }
})

test('多个断点落在同一采样区间时保留两侧分支，不取断点处的值', () => {
  const h = drawingHarness()
  const fn = x => x <= 1 ? 1 : x <= 1.25 ? 2 : 3
  h.DSUI.plot({ x: [0, 4], y: [0, 4], curves: [{ fn, steps: 2, breaks: [1.25, 1, 1] }] })
  assert.equal(h.primary().length, 3)
  const [left, middle, right] = h.primary()
  for (const branch of [left, middle, right]) {
    assert.ok(branch.length >= 2)
    assert.ok(branch.every(p => p[1] === branch[0][1]))
  }
  assert.ok(Math.abs(left.at(-1)[0] - middle[0][0]) < 0.01)
  assert.ok(Math.abs(middle.at(-1)[0] - right[0][0]) < 0.01)
})

test('参数圆等比例，普通函数保持独立坐标范围', () => {
  for (const equal of [undefined, false]) {
    const h = drawingHarness()
    h.DSUI.plot({ x: [-2, 2], y: [-2, 2], equal, curves: [{ parametric: t => [Math.cos(t), Math.sin(t)] }] })
    const extent = i => {
      const values = h.primary()[0].map(p => p[i])
      return Math.max(...values) - Math.min(...values)
    }
    assert.equal(Math.abs(extent(0) - extent(1)) < 0.1, equal !== false)
  }
})

test('树图在窄屏保留所有节点与公式，图元组可复用且不修改源数据', () => {
  const { stage, DSUI } = drawingHarness(334)
  const nodes = [{ id: 'root', label: '电磁学' }], edges = []
  for (let i = 0; i < 4; i++) {
    const id = 'branch' + i
    nodes.push({ id })
    edges.push({ from: 'root', to: id })
    for (let j = 0; j < 3; j++) {
      nodes.push({ id: id + j, label: '有较长名称的叶节点', eq: 'x^2' })
      edges.push({ from: id, to: id + j })
    }
  }
  DSUI.diagram({ layout: 'tree', nodes, edges })
  function count(el, cls) {
    return Number(el.className === cls) + el.children.reduce((n, child) => n + count(child, cls), 0)
  }
  assert.equal(count(stage, 'tree-node'), 17)
  assert.equal(count(stage, 'math'), 12)
  const wheel = Object.freeze({ type: 'circle', cx: 0, cy: 0, r: 57, role: 'structure' })
  DSUI.diagram({ shapes: [80, 280].map(x => ({ type: 'group', translate: [x, 153], shapes: [wheel] })) })
  assert.equal(stage.innerHTML.match(/<circle /gu).length, 2)
  assert.match(stage.innerHTML, /translate\(280 153\)/u)
  assert.match(stage.innerHTML, /stroke="#182334"/u)
})

test('SVG 蓝本与柔和语义色变量在明暗主题下均可正常注入并解析', () => {
  const svgMatch = genUi.GENERATIVE_UI_RENDERING_PROMPT.match(/<svg\b[\s\S]*?<\/svg>/u)
  assert.ok(svgMatch, '提示词应包含完整 SVG 概念图蓝本')
  const svg = svgMatch[0]
  assert.equal(runner.extractStreamingSvg(svg, false), svg)
  assert.deepEqual(runner.parseSvgAspectRatio(svg), { width: 640, height: 310 })
  for (const dark of [false, true]) {
    const uri = runner.buildSvgDataUri(svg, dark)
    const xml = decodeURIComponent(uri.split(',', 2)[1])
    for (const token of ['--ui-success-soft', '--ui-amber-soft', '--ui-danger-soft', '--ui-purple-soft', 'text.no-halo']) {
      assert.ok(xml.includes(token), `缺少 ${token}`)
    }
  }
})
