import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import path from 'node:path'
import { Readable } from 'node:stream'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { proxyMessages } from '../src/webview.js'
import * as frontendHooks from './fixtures/frontend-module-loader.mjs'

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const vendorSrc = path.join(project, 'webview', 'vendor', 'chat-demo', 'src')

registerHooks(frontendHooks)

const loadVendor = async (rel) => {
  const full = path.join(vendorSrc, rel)
  if (!existsSync(full)) return null
  return import(pathToFileURL(full).href)
}

test('宿主 proxyMessages：下游在响应头到达前关闭时立即中止上游 fetch', async () => {
  let capturedSignal = null
  const originalFetch = globalThis.fetch
  globalThis.fetch = (_url, init) => {
    capturedSignal = init?.signal ?? null
    return new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => {
        const err = new Error('aborted')
        err.name = 'AbortError'
        reject(err)
      })
    })
  }
  try {
    const ctx = {
      get(name) {
        if (name === 'deepseekAccount') return { resolveToken: async () => 'tok-test' }
        return undefined
      },
    }
    const req = Readable.from([
      Buffer.from(JSON.stringify({ model: 'deepseek-flash', messages: [{ role: 'user', content: 'hi' }] })),
    ])
    req.headers = { 'content-type': 'application/json' }
    const res = new EventEmitter()
    res.writableEnded = false
    res.headersSent = false
    res.writeHead = () => {}
    res.end = () => {
      res.writableEnded = true
    }

    const pending = proxyMessages(ctx, req, res)
    // 等待 fetch 被调用
    await new Promise((r) => setTimeout(r, 15))
    assert.ok(capturedSignal, 'proxyMessages 必须向 fetch 传递 AbortSignal')
    assert.equal(capturedSignal.aborted, false)

    // 模拟浏览器在响应头到达前断开连接
    res.emit('close')
    await pending
    assert.equal(capturedSignal.aborted, true, '下游关闭后上游请求必须被中止')
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('正文排版独立生效，Intelligent UI 优先级与工具提示按开关组装', async (t) => {
  const prompts = await loadVendor('services/chat/systemPrompts.ts')
  if (!prompts) return t.skip('vendor 源码不存在')

  const storage = new Map()
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: (key) => storage.delete(key),
    },
  })
  try {
    const defaults = { interactive: '绘图', visualPlanning: '图规', python: '计算', search: '搜索' }
    const off = { interactive: false, staged: false, python: false, search: false }
    const compose = (options) => prompts.composeChatSystemPrompt(prompts.getSystemPrompt(), options, defaults)
    const withoutVisuals = compose(off)
    assert.match(withoutVisuals, /关键等式.*必须单独成块/)
    assert.doesNotMatch(withoutVisuals, /Intelligent UI/)
    assert.equal(prompts.savePrompt('interactive', '新绘图指令'), true)
    assert.equal(compose(off), withoutVisuals)
    const direct = compose({ ...off, interactive: true })
    assert.match(direct, /Intelligent UI[\s\S]*新绘图指令[\s\S]*公式排版/)
    const staged = compose({ ...off, interactive: true, staged: true })
    assert.match(staged, /Intelligent UI[\s\S]*图规[\s\S]*公式排版/)
    assert.doesNotMatch(staged, /新绘图指令/)
    const withTools = compose({ ...off, python: true, search: true })
    assert.match(withTools, /本地安全 Python 沙盒（已就绪/)
    assert.match(withTools, /\.pptx.*pdf/i)
    assert.match(withTools, /计算\n\n搜索[\s\S]*公式排版[\s\S]*表达风格/)
    const installing = compose({ ...off, python: false, pythonState: 'installing' })
    assert.match(installing, /后台准备中/)
    assert.equal(prompts.savePrompt('style', '自定义语气'), true)
    const customized = compose({ ...off, interactive: true })
    assert.match(customized, /Intelligent UI[\s\S]*公式排版[\s\S]*自定义语气/)
    assert.equal(prompts.savePrompt('interactive', null), true)
    assert.equal(prompts.readPrompt('interactive', defaults.interactive), '绘图')
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  }
})

test('双美元公式标记为块级渲染，单美元公式和代码保留原行为', async (t) => {
  const markdown = await loadVendor('services/markdown/parse.ts')
  if (!markdown) return t.skip('vendor 源码不存在')
  const ast = markdown.toMdAst('前 $$a$$ 后 $b$ 和 `$$code$$`\n\n$$c$$', { disableLink: false })
  const inline = ast.children[0].children.filter((node) => node.type === 'inlineMath')
  assert.deepEqual(inline.map((node) => [node.value, node.data?.display]), [['a', true], ['b', undefined]])
  assert.equal(ast.children[0].children.find((node) => node.type === 'inlineCode').value, '$$code$$')
  assert.equal(ast.children[1].children[0].data.display, true)
})

test('触发分类：毕奥–萨伐尔配交互图触发，否定句/引用原文/纯画图/关闭思考或续写时不触发', async (t) => {
  const mod = await loadVendor('services/chat/progressiveVisual.ts')
  if (!mod) return t.skip('vendor 源码不存在')

  const base = {
    thinking: true,
    generativeUiEnabled: true,
    model: 'deepseek-flash',
    isPrefixContinuation: false,
  }

  assert.equal(
    mod.shouldUseTwoPhaseVisual({ ...base, question: '解释毕奥–萨伐尔定律，画图并附交互滑块' }),
    true
  )
  assert.equal(
    mod.shouldUseTwoPhaseVisual({ ...base, question: 'Explain Biot-Savart law with a diagram and interactive slider' }),
    true
  )
  // 否定句不触发
  assert.equal(
    mod.shouldUseTwoPhaseVisual({ ...base, question: '解释毕奥–萨伐尔定律，不要画图，纯文字说明即可' }),
    false
  )
  assert.equal(
    mod.shouldUseTwoPhaseVisual({ ...base, question: "Explain Biot-Savart law, don't draw a diagram" }),
    false
  )
  // 引用原文里的「画图」不误触发
  assert.equal(
    mod.shouldUseTwoPhaseVisual({ ...base, question: '把「解释毕奥–萨伐尔定律并画图」这句话翻译成英文' }),
    false
  )
  assert.equal(
    mod.shouldUseTwoPhaseVisual({ ...base, question: '> 请画一个交互滑块示意图\n帮我分析上面这句话的语法结构' }),
    false
  )
  // 纯文字、纯画图、关闭深度思考、关闭交互组件或续写时不触发
  assert.equal(mod.shouldUseTwoPhaseVisual({ ...base, question: '解释毕奥–萨伐尔定律的物理意义' }), false)
  assert.equal(mod.shouldUseTwoPhaseVisual({ ...base, question: '只画一个登录流程图' }), false)
  assert.equal(mod.shouldUseTwoPhaseVisual({ ...base, question: '说明登录协议并绘图' }), true)
  for (const question of [
    '解释 SVG 和 Canvas 的区别', '怎么用 SVG 和 CSS', '介绍 Mermaid 的流程图语法',
    '解释画图工具的用法',
    'Explain why SVG is used in interactive diagrams.',
  ]) {
    assert.equal(mod.shouldUseTwoPhaseVisual({ ...base, question }), false, question)
  }
  assert.equal(
    mod.shouldUseTwoPhaseVisual({ ...base, thinking: false, question: '解释毕奥–萨伐尔定律，画图并附交互滑块' }),
    false
  )
  assert.equal(
    mod.shouldUseTwoPhaseVisual({ ...base, generativeUiEnabled: false, question: '解释毕奥–萨伐尔定律，画图并附交互滑块' }),
    false
  )
  assert.equal(
    mod.shouldUseTwoPhaseVisual({ ...base, isPrefixContinuation: true, question: '解释毕奥–萨伐尔定律，画图并附交互滑块' }),
    false
  )
  assert.equal(
    mod.shouldUseTwoPhaseVisual({ ...base, question: '图解毕奥–萨伐尔定律' }),
    true
  )

})

test('图规分离与校验：跨包切分隐藏标记、提取合法毕奥–萨伐尔图规、拒绝重复/截断/缺字段', async (t) => {
  const mod = await loadVendor('services/chat/progressiveVisual.ts')
  if (!mod) return t.skip('vendor 源码不存在')

  // 流式跨包切分：尾部只收到起始标记前缀时不泄露给用户
  const partialChunk = '结论：磁场方向沿 +z 轴。\n<!-- DS_VISU'
  assert.equal(mod.stripVisualSpecForDisplay(partialChunk, true), '结论：磁场方向沿 +z 轴。')

  const validSpec = {
    version: 1,
    items: [
      {
        id: 'biot-direction',
        kind: 'svg',
        title: '磁场方向示意图',
        goal: '展示电流元与场点叉乘方向',
        facts: ['电流元沿 +x，场点在 +y 半轴，dl × r̂ 沿 +z'],
        coords: '+x 向右，+y 向上，+z 垂直纸面向外 (⊙)',
      },
      {
        id: 'biot-sim',
        kind: 'ui',
        title: '磁场强度模拟器',
        goal: '调节 I、dl、r、θ 实时计算 dB',
        facts: ['默认 I=5 A, dl=0.01 m, r=0.10 m, θ=90° 时 dB ≈ 0.50 μT'],
        variables: ['I (A)', 'dl (m)', 'r (m)', 'θ (°)', 'dB (μT)'],
        params: { I: 5, dl: 0.01, r: 0.1, theta: 90 },
      },
    ],
  }
  const fullText = `核心结论：沿 +z 方向，dB ≈ 0.50 μT。\n${mod.VISUAL_SPEC_START}\n${JSON.stringify(validSpec)}\n${mod.VISUAL_SPEC_END}`
  const extracted = mod.extractVisualSpec(fullText)
  assert.equal(extracted.status, 'ok')
  assert.equal(extracted.visibleText, '核心结论：沿 +z 方向，dB ≈ 0.50 μT。')
  assert.equal(extracted.spec.items.length, 2)
  assert.equal(extracted.spec.items[0].id, 'biot-direction')

  // 重复图规块拒绝
  const dup = `${fullText}\n${mod.VISUAL_SPEC_START}{}${mod.VISUAL_SPEC_END}`
  assert.equal(mod.extractVisualSpec(dup).status, 'duplicate')

  // 截断（未闭合）拒绝
  const unclosed = `正文\n${mod.VISUAL_SPEC_START}{"version":1`
  assert.equal(mod.extractVisualSpec(unclosed).status, 'invalid')
  assert.equal(mod.stripVisualSpecForDisplay(unclosed, false), '正文')
  assert.deepEqual(mod.stripVisualSpecFromBlocks([
    { type: 'text', text: '正文\n<!-- DS_VISUAL_' },
    { type: 'tool', id: 'kept' },
    { type: 'text', text: 'SPEC_START -->{"version":1' },
  ]), [
    { type: 'text', text: '正文\n' },
    { type: 'tool', id: 'kept' },
    { type: 'text', text: '' },
  ])

  // 缺少必填 facts 字段拒绝
  const missingFacts = `正文\n${mod.VISUAL_SPEC_START}{"version":1,"items":[{"id":"a","kind":"svg","title":"t","goal":"g","facts":[]}]}${mod.VISUAL_SPEC_END}`
  assert.equal(mod.extractVisualSpec(missingFacts).status, 'invalid')
})

test('阶段二思考强度与请求构造：默认 low 且不含工具/标题/budget_tokens，重试只带目标 ID', async (t) => {
  const mod = await loadVendor('services/chat/progressiveVisual.ts')
  if (!mod) return t.skip('vendor 源码不存在')

  const spec = {
    version: 1,
    items: [
      { id: 'fig-1', kind: 'svg', title: '图1', goal: '目标1', facts: ['事实1'] },
      { id: 'sim-1', kind: 'ui', title: '模拟1', goal: '目标2', facts: ['事实2'] },
    ],
  }

  const reqLow = mod.buildVisualPhaseRequest({
    model: 'deepseek-flash',
    baseSystem: 'sys',
    question: '原题',
    answerText: '最终正文',
    spec,
    effort: 'low',
  })
  assert.deepEqual(reqLow.thinking, { type: 'enabled' })
  assert.deepEqual(reqLow.output_config, { effort: 'low' })
  assert.equal('tools' in reqLow, false)
  assert.equal('title' in reqLow, false)
  assert.equal('budget_tokens' in reqLow.thinking, false)

  const reqOff = mod.selectVisualThinkingConfig('deepseek-flash', 'off')
  assert.deepEqual(reqOff, { thinking: { type: 'disabled' } })

  const reqGateway = mod.selectVisualThinkingConfig('opencode-go/claude', 'low')
  assert.deepEqual(reqGateway, { thinking: { type: 'enabled' } })

  const retryReq = mod.buildVisualPhaseRequest({
    model: 'deepseek-flash',
    baseSystem: 'sys',
    question: '原题',
    answerText: '最终正文',
    spec,
    targetIds: ['sim-1'],
  })
  const userText = String(retryReq.messages[0].content)
  assert.ok(userText.includes('"id": "sim-1"'))
  assert.ok(!userText.includes('"id": "fig-1"'))
  assert.ok(userText.includes('<!-- DS_VISUAL_ITEM: sim-1 -->\n```ui'))
  assert.ok(!userText.includes('<!-- DS_VISUAL_ITEM: fig-1 -->'))
})

test('组件级增量解析与稳定挂载：首个组件闭合即交付，后续流式更新保持已交付组件引用不变', async (t) => {
  const mod = await loadVendor('services/chat/progressiveVisual.ts')
  if (!mod) return t.skip('vendor 源码不存在')

  const manifest = [
    { id: 'fig-1', kind: 'svg', title: '图1', goal: '目标1', facts: ['事实1'] },
    { id: 'sim-1', kind: 'ui', title: '模拟1', goal: '目标2', facts: ['事实2'] },
  ]
  let artifacts = mod.createInitialArtifacts(manifest)

  // 流式未收到闭合换行时不能提前提交
  const noNewline = '<!-- DS_VISUAL_ITEM: fig-1 -->\n```svg\n<svg viewBox="0 0 340 200"><circle cx="50" cy="50" r="20"/></svg>\n```'
  const p0 = mod.parseVisualStreamArtifacts(noNewline, manifest, true, new Set())
  assert.equal(p0.delivered.length, 0)

  // 收到闭合换行后，fig-1 立即可用，此时 sim-1 仍在流式生成
  const withSecondStreaming =
    `${noNewline}\n<!-- DS_VISUAL_ITEM: sim-1 -->\n\`\`\`ui\n<div class="ui-card"></div>\n<script>const x = 1`
  const p1 = mod.parseVisualStreamArtifacts(withSecondStreaming, manifest, true, new Set())
  assert.equal(p1.delivered.length, 1)
  assert.equal(p1.delivered[0].id, 'fig-1')
  assert.equal(p1.activeStreamingId, 'sim-1')

  artifacts = mod.mergeDeliveredArtifacts(artifacts, p1.delivered, 'att-1', p1.activeStreamingId)
  const firstReadyRef = artifacts[0]
  assert.equal(firstReadyRef.status, 'ready')
  assert.equal(artifacts[1].status, 'streaming')

  // sim-1 完成后合并，fig-1 必须保持完全相同的对象引用（不重建/不重置滑块或 iframe）
  const bothDone = `${withSecondStreaming};</script>\n\`\`\`\n`
  const alreadyReady = new Set(['fig-1'])
  const p2 = mod.parseVisualStreamArtifacts(bothDone, manifest, true, alreadyReady)
  assert.equal(p2.delivered.length, 1)
  assert.equal(p2.delivered[0].id, 'sim-1')
  artifacts = mod.mergeDeliveredArtifacts(artifacts, p2.delivered, 'att-1', p2.activeStreamingId)
  assert.equal(artifacts[0], firstReadyRef, '已交付组件引用不得被后续更新重建')
  assert.equal(artifacts[1].status, 'ready')

  // 缺少稳定 ID 的代码不会分配给其他同类型的插图位置。
  const noHeaderStream = '```svg\n<svg viewBox="0 0 340 200"><circle cx="50" cy="50" r="20"/></svg>\n```\n'
  const pFallback = mod.parseVisualStreamArtifacts(noHeaderStream, manifest, false, new Set())
  assert.deepEqual(pFallback.delivered, [])
  assert.equal(pFallback.rejected[0].reason, 'missing_item_id')
  const twoSvg = [...manifest, { ...manifest[0], id: 'another-svg' }]
  assert.deepEqual(mod.parseVisualStreamArtifacts(noHeaderStream + '\n', twoSvg, true, new Set(['fig-1'])).delivered, [])

  // 拒绝未知 ID、类型不匹配、语法错误 JS
  const badStream = [
    '<!-- DS_VISUAL_ITEM: unknown-id -->\n```svg\n<svg></svg>\n```\n',
    '<!-- DS_VISUAL_ITEM: fig-1 -->\n```ui\n<div></div>\n```\n',
    '<!-- DS_VISUAL_ITEM: sim-1 -->\n```ui\n<script>function broken( {</script>\n```\n',
  ].join('')
  const pBad = mod.parseVisualStreamArtifacts(badStream, manifest, false, new Set())
  assert.equal(pBad.delivered.length, 0)
  assert.deepEqual(
    pBad.rejected.map((r) => r.reason),
    ['unknown_item_id', 'kind_mismatch', 'invalid_js_syntax']
  )
})

test('DSUI.scene 声明式物理/几何引擎语法有效并可渲染毕奥–萨伐尔矢量场景', async (t) => {
  const runnerMod = await loadVendor('services/markdown/generativeUiRunner.ts')
  if (!runnerMod) return t.skip('vendor 源码不存在')

  // 验证整个 DSUI_SCRIPT 语法有效，且在模拟 DOM 中可正常调用 DSUI.scene
  const scriptMatch = /<script>([\s\S]*?)<\/script>/gu
  const doc = runnerMod.buildRunnerDocument({
    code: '<div id="s"></div><script>DSUI.scene("#s", { title: "毕奥–萨伐尔定律" })</script>',
    kind: 'ui',
    dark: false,
    widgetId: 'w-scene-1',
  })
  assert.ok(doc.includes('DSUI.scene = function'), 'Runner 文档应包含 DSUI.scene 引擎')

  const elements = new Map()
  const makeEl = (id) => {
    const el = {
      id,
      innerHTML: '',
      classList: { contains: () => false, add: () => {} },
    }
    elements.set(`#${id}`, el)
    return el
  }
  const stage = makeEl('s')
  const sandboxWindow = {
    addEventListener: () => {},
    parent: { postMessage: () => {} },
    document: {
      body: { scrollHeight: 300, getBoundingClientRect: () => ({ height: 300 }) },
      documentElement: { setAttribute: () => {}, getAttribute: () => 'light' },
      querySelector: (sel) => elements.get(sel) ?? null,
      getElementById: (id) => elements.get(`#${id}`) ?? null,
    },
    requestAnimationFrame: (fn) => fn(),
    cancelAnimationFrame: () => {},
  }
  const scripts = [...doc.matchAll(scriptMatch)].map((m) => m[1])
  // 执行前两段脚本（bridge + DSUI_SCRIPT）
  for (const body of scripts.slice(0, 2)) {
    const fn = new Function('window', 'document', 'DSUI', 'requestAnimationFrame', 'cancelAnimationFrame', body)
    fn(sandboxWindow, sandboxWindow.document, sandboxWindow.DSUI, sandboxWindow.requestAnimationFrame, sandboxWindow.cancelAnimationFrame)
  }
  sandboxWindow.DSUI.scene('#s', {
    title: '毕奥–萨伐尔定律',
    curves: [{ points: [[-2, 1.5], [-0.5, 0.3], [0, 0], [0.5, -0.3], [2, -1]], arrow: 'mid', label: 'I' }],
    vectors: [
      { from: [-0.3, 0.18], to: [0.3, -0.18], color: 'accent', label: 'I dl' },
      { from: [0, 0], to: [2, 1.5], color: 'teal', dashed: true, label: 'r' },
    ],
    angles: [{ vertex: [0, 0], from: [0.5, -0.3], to: [2, 1.5], label: 'θ', color: 'amber' }],
    points: [{ at: [2, 1.5], symbol: 'out', color: 'accent', label: 'dB', sublabel: 'P (垂直纸面向外)' }],
    legend: [{ symbol: 'out', color: 'accent', text: 'dB 垂直纸面向外' }],
  })
  assert.ok(stage.innerHTML.includes('<svg'), 'DSUI.scene 应生成完整 SVG')
  assert.ok(stage.innerHTML.includes('markerUnits="userSpaceOnUse"'), '箭头必须使用固定像素尺寸避免随粗线膨胀')
  assert.ok(stage.innerHTML.includes('paint-order="stroke"'), '标签必须带背景描边光晕防止压线看不清')
  assert.ok(stage.innerHTML.includes('毕奥–萨伐尔定律'))
  assert.ok(stage.innerHTML.includes('θ'))
  assert.ok(stage.innerHTML.includes('dB 垂直纸面向外'))

  const frameBefore = stage.__dsuiSceneFrame
  const svgSize = stage.innerHTML.match(/viewBox="([^"]+)"/)[1]
  sandboxWindow.DSUI.scene('#s', {
    axes: true, view: { az: 73, el: 49 },
    vectors: [{ from: [0, 0, 0], to: [20, 15, -18] }],
  })
  assert.equal(stage.__dsuiSceneFrame, frameBefore)
  assert.equal(stage.innerHTML.match(/viewBox="([^"]+)"/)[1], svgSize)

  // 测试紧凑元组语法 + wire 快捷语法 + 内嵌公式条
  delete stage.__dsuiSceneFrame // 独立示例使用新的场景容器。
  sandboxWindow.DSUI.scene('#s', {
    title: '紧凑 DSL 测试',
    eq: 'dB = \\frac{\\mu_0}{4\\pi}',
    wire: [[-2, 0], [2, 0]],
    vectors: [
      [[0, 0], [0.8, 0], 'I dℓ', 'amber', 4],
      [[0, 0], [1.6, 1.4], 'r', 'accent'],
    ],
    angles: [[[0, 0], [1, 0], [1.6, 1.4], 'θ', 'teal']],
    points: [[[1.6, 1.4], 'out', 'P', 'dB 垂直纸面向外', 'danger']],
  })
  assert.ok(stage.innerHTML.includes('ui-scene-eq'), 'eq 参数应渲染统一嵌底公式条')
  assert.ok(stage.innerHTML.includes('I dℓ'))

  // 回归测试：真实 AI 输出（含 LaTeX 标签、嵌套点对元组 segments、Unicode 图例符号与导线上点标签）
  delete stage.__dsuiSceneFrame // 独立示例使用新的场景容器。
  sandboxWindow.DSUI.scene('#s', {
    title: '毕奥-萨伐尔定律：电流元产生的磁场微元',
    eq: String.raw`\mathrm{d}\boldsymbol{B}=\frac{\mu_0}{4\pi}\frac{I\,\mathrm{d}\boldsymbol{l}\times\hat{\boldsymbol{r}}}{r^{2}}`,
    wire: [[-4.5, 0], [4.5, 0]],
    segments: [
      [[[-0.3, 0], [0.3, 0]], 'I\\,\\mathrm{d}\\boldsymbol{l}', 'danger', false],
      [[[0, 0], [2.6, 1.5]], '\\boldsymbol{r}', 'muted', true],
    ],
    vectors: [
      [[0.3, 0], [2.6, 1.5], '', 'accent', 2, false],
    ],
    angles: [
      [[0, 0], [0.3, 0], [2.6, 1.5], '\\theta', 'amber', false],
    ],
    points: [
      [[0, 0], 'dot', '', '', 'danger'],
      [[2.6, 1.5], 'in', 'P', '\\mathrm{d}\\boldsymbol{B}\\ \\text{(出纸面)}', 'purple'],
      [[-2.0, 0], 'dot', 'I', '', 'danger'],
      [[2.0, 0], 'dot', 'I', '', 'danger'],
    ],
    circles: [
      [[2.6, 1.5], 0.25, '', 'purple', true],
    ],
    legend: [
      { symbol: '→', color: 'danger', text: '电流元 I dl' },
      { symbol: '→', color: 'accent', text: '从电流元指向场点的位置矢量 r' },
      { symbol: '⊙', color: 'purple', text: 'dB 指向纸外（右手定则）' },
    ],
  })
  const svgOnly = stage.innerHTML.split('</svg>')[0]
  assert.ok(!svgOnly.includes('\\theta'), 'SVG 标签不应泄漏原始 \\theta')
  assert.ok(!svgOnly.includes('\\mathrm'), 'SVG 标签不应泄漏原始 \\mathrm')
  assert.ok(!svgOnly.includes('\\boldsymbol'), 'SVG 标签不应泄漏原始 \\boldsymbol')
  assert.ok(!svgOnly.includes('\\text{'), 'SVG 标签不应泄漏原始 \\text{')
  assert.ok(svgOnly.includes('>θ</text>'), '夹角 \\theta 应自动转为 Unicode θ')
  assert.ok(svgOnly.includes('>I dl</text>'), '嵌套点对元组 segments 应正确解析并渲染 I dl')
  assert.ok(svgOnly.includes('>dB (出纸面)</text>'), '副标签 LaTeX 应自动净化为 dB (出纸面)')
  // 图例中的 → 与 ⊙ 应各自渲染出矢量小箭头 path 与 ⊙ 双圆
  const dangerArrowMatches = svgOnly.match(/stroke="#e11d48" stroke-width="2" stroke-linecap="round"\/>/g) || []
  assert.ok(dangerArrowMatches.length >= 1, '图例中的 → 应渲染彩色矢量小箭头图标')
  // 检查两个 I 标签不再压在水平导线上，且 P 的副标签不再压在紫色点圆中心上
  const wireMatch = svgOnly.match(/<(?:path d="M [\d.]+ ([\d.]+) L|line x1="[\d.]+" y1="([\d.]+)")[^>]*stroke="#475569"/)
  assert.ok(wireMatch, '应渲染水平导线')
  const wireY = Number(wireMatch[1] || wireMatch[2])
  const iLabels = [...svgOnly.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*>I<\/text>/g)]
  assert.equal(iLabels.length, 2, '应渲染两个 I 标签')
  for (const m of iLabels) {
    assert.ok(Math.abs(Number(m[2]) - wireY) >= 10, `导线上点标签 I 应避开导线（wireY=${wireY}, labelY=${m[2]}）`)
  }
  const subLabelMatch = svgOnly.match(/<text x="([\d.]+)" y="([\d.]+)" text-anchor="([^"]+)"[^>]*>dB \(出纸面\)<\/text>/)
  const pCircleMatch = svgOnly.match(/<circle cx="([\d.]+)" cy="([\d.]+)" r="10\.5" fill="#[^"]+" stroke="#7c3aed"/)
  assert.ok(subLabelMatch && pCircleMatch, '应渲染 P 点圆及副标签')
  const pCx = Number(pCircleMatch[1])
  const pCy = Number(pCircleMatch[2])
  const subX = Number(subLabelMatch[1])
  const subY = Number(subLabelMatch[2])
  const subAnchor = subLabelMatch[3]
  const overlapsP = subAnchor === 'start'
    ? (subX < pCx + 10.5 && Math.abs(subY - pCy) < 16)
    : (subAnchor === 'end' ? (subX > pCx - 10.5 && Math.abs(subY - pCy) < 16) : Math.hypot(subX - pCx, subY - pCy) < 16)
  assert.equal(overlapsP, false, `P 点副标签不应与 P 点圆重叠（P=(${pCx},${pCy}), sub=(${subX},${subY},${subAnchor})）`)

  // 3D 几何精度测试：载流圆环（O/x/y/z、圆环 a、环上点 Q、切矢 dl、3D 夹角 φ、矢量 r 指向 P(0,0,h)）
  const a = 2.2
  const h = 2.6
  const phi = 1.12
  const Q = [a * Math.cos(phi), a * Math.sin(phi), 0]
  const P = [0, 0, h]
  const dQ = [Q[0] - 0.85 * Math.sin(phi), Q[1] + 0.85 * Math.cos(phi), 0]
  delete stage.__dsuiSceneFrame // 独立示例使用新的场景容器。
  sandboxWindow.DSUI.scene('#s', {
    axes3d: { x: 3.1, y: 3.1, z: 3.4 },
    circles: [{ center: [0, 0, 0], r: a, normal: [0, 0, 1], color: 'text', width: 2.2 }],
    segments: [
      [[0, 0, 0], Q, 'a', 'text'],
      [[0, 0, 0], P, 'h', 'axis'],
    ],
    angles: [[[0, 0, 0], [a, 0, 0], Q, 'φ', 'amber']],
    vectors: [
      [Q, P, 'r', 'danger', 2.6],
      [Q, dQ, 'dl', 'accent', 2.6],
    ],
    points: [
      [[0, 0, 0], 'dot', 'O', '', 'text'],
      [Q, 'dot', 'Q', '', 'accent'],
      [P, 'dot', 'P(0, 0, h)', '', 'text'],
    ],
  })
  const svg3d = stage.innerHTML.split('</svg>')[0]
  for (const token of ['>x</text>', '>y</text>', '>z</text>', '>O</text>', '>Q</text>', '>P(0, 0, h)</text>', '>φ</text>', '>a</text>', '>h</text>', '>r</text>', '>dl</text>']) {
    assert.ok(svg3d.includes(token), `3D 圆环图应包含标签 ${token}`)
  }
  // 校验 φ 弧起止点严格落在 +x 轴和 OQ 线段上（< 0.5px 误差）
  const arcMatch = svg3d.match(/<path d="M ([\d.]+) ([\d.]+) L [\s\S]*? L ([\d.]+) ([\d.]+)" fill="none" stroke="#d97706"/)
  const oqMatch = svg3d.match(/<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)" stroke="#0f172a" stroke-width="2"/)
  assert.ok(arcMatch && oqMatch, '应渲染 3D 夹角 φ 弧与 OQ 半径线段')
  const oX = Number(oqMatch[1]), oY = Number(oqMatch[2]), qX = Number(oqMatch[3]), qY = Number(oqMatch[4])
  const arcEndX = Number(arcMatch[3]), arcEndY = Number(arcMatch[4])
  // 点到直线 OQ 的垂直距离应 < 0.5px
  const oqLen = Math.hypot(qX - oX, qY - oY)
  const distArcEndToOQ = Math.abs((qY - oY) * (arcEndX - oX) - (qX - oX) * (arcEndY - oY)) / oqLen
  assert.ok(distArcEndToOQ < 0.5, `φ 弧终点必须严格落在 OQ 上（实际偏差=${distArcEndToOQ.toFixed(3)}px）`)
  // 校验红箭头 r 的箭尖精确贴合 P 点圆边缘
  const rArrowMatch = svg3d.match(/<polygon points="([\d.]+),([\d.]+) [^"]+" fill="#e11d48"\/>/)
  const pDotMatches = [...svg3d.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="4\.6" fill="#0f172a"/g)]
  assert.ok(rArrowMatch && pDotMatches.length >= 2, '应渲染 r 矢量箭头和 O/P 两个黑点')
  const pDot = pDotMatches.reduce((top, m) => (Number(m[2]) < Number(top[2]) ? m : top))
  const tipDistToP = Math.hypot(Number(rArrowMatch[1]) - Number(pDot[1]), Number(rArrowMatch[2]) - Number(pDot[2]))
  assert.ok(Math.abs(tipDistToP - 5.2) < 0.8, `r 箭尖应精确贴合 P 点圆边缘（预期≈5.2px，实际=${tipDistToP.toFixed(2)}px）`)

  // 3D 视线坍缩防护测试：即使模型把 P 放在几乎正对镜头视线的位置（az=38°,el=22° vs P=[2.4,1.6,0.9] 夹角仅 6°），引擎也自动微调方位角避免缩成一团
  delete stage.__dsuiSceneFrame // 独立示例使用新的场景容器。
  sandboxWindow.DSUI.scene('#s', {
    axes3d: { x: 'x', y: 'y', z: 'z' },
    view: { az: 38, el: 22 },
    vectors: [
      [[0, 0, 0], [0.88, 0, 1.36], 'I dl', 'amber', 3],
      [[0, 0, 0], [2.4, 1.6, 0.9], 'r', 'accent', 2],
    ],
    points: [
      [[0, 0, 0], 'dot', 'O', '', 'text'],
      [[2.4, 1.6, 0.9], 'dot', 'P', '', 'danger'],
    ],
  })
  const rescuedSvg = stage.innerHTML.split('</svg>')[0]
  const rescuedR = rescuedSvg.match(/<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)" stroke="#2563eb"/)
  assert.ok(rescuedR, '应渲染蓝色位矢 r')
  const rescuedLen = Math.hypot(Number(rescuedR[3]) - Number(rescuedR[1]), Number(rescuedR[4]) - Number(rescuedR[2]))
  assert.ok(rescuedLen > 90, `视线坍缩防护应将位矢 r 展开至 >90px（实际=${rescuedLen.toFixed(1)}px）`)
})

test('正文保留：两阶段模式下正文后出现新思考/工具块时已显示正文不移入思考区', async (t) => {
  const viewMod = await loadVendor('services/chat/view.ts')
  if (!viewMod) return t.skip('vendor 源码不存在')

  const reply = {
    id: 'a1',
    role: 'assistant',
    createdAt: 1000,
    model: 'deepseek-flash',
    thinking: true,
    prefix: true,
    status: 'streaming',
    visualPhase: { status: 'solving', manifest: [], artifacts: [] },
    blocks: [
      { type: 'thinking', thinking: '先推理方向', startedAt: 1000, endedAt: 2000 },
      { type: 'text', text: '首段已确认结论：方向沿 +z。' },
      { type: 'thinking', thinking: '再复算数值', startedAt: 2000, endedAt: 3000 },
      { type: 'text', text: '\n\n复算结果：dB = 0.50 μT。\n<!-- DS_VISUAL_SPEC_START -->{"version":1' },
    ],
  }
  const view = viewMod.buildReplyView(reply, true)
  assert.equal(view.steps.some((s) => s.type === 'text'), false, '已交付正文不得移入折叠思考区')
  assert.ok(view.answer?.text.includes('首段已确认结论：方向沿 +z。'))
  assert.ok(view.answer?.text.includes('复算结果：dB = 0.50 μT。'))
  assert.equal(view.answer?.text.includes('DS_VISUAL_SPEC_START'), false)

  // 关闭深度思考时，正文后出现工具调用也不得将已交付正文吸进灰色步骤时间线
  const nonThinkingReply = {
    id: 'a2',
    role: 'assistant',
    createdAt: 2000,
    model: 'deepseek-flash',
    thinking: false,
    prefix: true,
    status: 'done',
    blocks: [
      { type: 'text', text: '## 毕奥-萨伐尔定律\n\n核心结论与公式表格。' },
      { type: 'client_tool', id: 't1', name: 'run_python', inputJson: '{}', code: 'print(1)', status: 'done' },
      { type: 'text', text: '\n\n几何直观说明。' },
    ],
  }
  const nonThinkingView = viewMod.buildReplyView(nonThinkingReply, false)
  assert.equal(nonThinkingView.steps.some((s) => s.type === 'text'), false, '关闭深度思考时正文不得进入灰色时间线')
  assert.ok(nonThinkingView.answer?.text.includes('毕奥-萨伐尔定律'))
  assert.ok(nonThinkingView.answer?.text.includes('几何直观说明'))
})

test('历史投影与工具续轮分离：普通追问省略源码只附摘要，针对性修改带源码，工具续轮不丢协议字段', async (t) => {
  const replyMod = await loadVendor('services/chat/reply.ts')
  if (!replyMod) return t.skip('vendor 源码不存在')

  const user1 = { id: 'u1', role: 'user', content: '解释毕奥–萨伐尔定律并画图', files: [], createdAt: 1 }
  const assistant1 = {
    id: 'a1',
    role: 'assistant',
    createdAt: 2,
    model: 'deepseek-flash',
    thinking: true,
    prefix: true,
    status: 'done',
    blocks: [{ type: 'text', text: '磁场方向沿 +z 轴。' }],
    visualPhase: {
      status: 'visual_done',
      manifest: [{ id: 'sim-1', kind: 'ui', title: '磁场模拟器', goal: '调节 I 和 r', facts: ['+z'] }],
      artifacts: [
        {
          id: 'sim-1',
          kind: 'ui',
          title: '磁场模拟器',
          goal: '调节 I 和 r',
          status: 'ready',
          lang: 'ui',
          code: '<div class="ui-card"></div><script>const SECRET_SOURCE = 42;</script>',
          summary: '磁场模拟器：调节 I 和 r',
        },
      ],
    },
  }

  // 普通后续问题：不含源码，只含短摘要
  const normalFollowUp = { id: 'u2', role: 'user', content: '如果电流反向会怎样？', files: [], createdAt: 3 }
  const normalMsgs = await replyMod.toRequestMessages([user1, assistant1], normalFollowUp)
  const assistantTextNormal = normalMsgs[1].content.map((b) => b.text).join('')
  assert.ok(assistantTextNormal.includes('已附图形摘要'))
  assert.equal(assistantTextNormal.includes('SECRET_SOURCE'), false)

  // 针对性修改组件：带上对应源代码
  const editFollowUp = { id: 'u3', role: 'user', content: '请修改交互滑块的电流范围到 20A', files: [], createdAt: 4 }
  const editMsgs = await replyMod.toRequestMessages([user1, assistant1], editFollowUp)
  const assistantTextEdit = editMsgs[1].content.map((b) => b.text).join('')
  assert.ok(assistantTextEdit.includes('SECRET_SOURCE'))

  // 工具续轮协议字段完整保留
  const toolAssistant = replyMod.toToolRoundAssistantParam(
    [
      { type: 'thinking', thinking: '计算一下', signature: 'sig-123' },
      { type: 'client_tool', id: 'tool-1', name: 'run_python', inputJson: '{"code":"print(1)"}', code: 'print(1)', status: 'done' },
    ],
    true
  )
  assert.equal(toolAssistant.content[0].type, 'thinking')
  assert.equal(toolAssistant.content[0].signature, 'sig-123')
  assert.equal(toolAssistant.content[1].type, 'tool_use')
})

test('多阶段用量汇总：分别计价后求和，上下文占用环只按单次正文请求计算，缺失用量记为 unknown', async (t) => {
  const usageMod = await loadVendor('services/chat/usageBreakdown.ts')
  if (!usageMod) return t.skip('vendor 源码不存在')

  const idleTs = Date.parse('2026-12-06T03:00:00Z') // 周日空闲
  const peakTs = Date.parse('2026-12-07T02:00:00Z') // 周一北京时间 10:00 高峰

  const textUsage = { input_tokens: 1000, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: 500 }
  const visualUsage = { input_tokens: 2000, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: 800 }

  const estText = usageMod.estimateUsage(textUsage, 'deepseek-flash', idleTs)
  const estVisual = usageMod.estimateUsage(visualUsage, 'deepseek-flash', peakTs)
  const combined = usageMod.estimateMultiStageUsage(
    [
      { stage: 'text', usage: textUsage, usageAt: idleTs },
      { stage: 'visual', usage: visualUsage, usageAt: peakTs },
    ],
    'deepseek-flash'
  )

  assert.equal(combined.total8, estText.total8 + estVisual.total8)
  assert.equal(combined.contextTokens, estText.contextTokens, '上下文环不得叠加两次请求的输入历史')
  assert.equal(combined.hasUnknownStage, false)

  const withUnknown = usageMod.estimateMultiStageUsage(
    [
      { stage: 'text', usage: textUsage, usageAt: idleTs },
      { stage: 'visual', usage: undefined, usageAt: peakTs, unknown: true },
    ],
    'deepseek-flash'
  )
  assert.equal(withUnknown.hasUnknownStage, true)
})

test('竞态验收：停止先于派发、派发后停止、迟到事件、双击重试与重开恢复', async (t) => {
  const pv = await loadVendor('services/chat/progressiveVisual.ts')
  const runner = await loadVendor('services/chat/progressiveVisualRunner.ts')
  if (!pv || !runner) return t.skip('vendor 源码不存在')

  const manifest = [
    { id: 'fig-1', kind: 'svg', title: '图1', goal: '目标1', facts: ['+z'] },
    { id: 'sim-1', kind: 'ui', title: '模拟1', goal: '目标2', facts: ['0.50 uT'] },
  ]
  const baseReq = pv.buildVisualPhaseRequest({
    model: 'deepseek-flash',
    baseSystem: 'sys',
    question: 'q',
    answerText: 'a',
    spec: { version: 1, items: manifest },
  })

  // 1. 待出图期间先点停止 → 自动出图请求为 0
  {
    const reg = new runner.GenerationOwnershipRegistry()
    const { token: textTok } = reg.beginText('s1', 'm1', 'g1', 'a1')
    const pendingTok = reg.enterPendingVisual(textTok)
    assert.ok(pendingTok)
    reg.stopSession('s1')
    const claimed = reg.claimAutoVisual(pendingTok, 'a2')
    assert.equal(claimed, null, '停止后待出图阶段不得再派发自动出图请求')
  }

  // 2. 出图已派发，首个组件确认后停止，随后旧流迟到事件不得覆写状态
  {
    const reg = new runner.GenerationOwnershipRegistry()
    const claimed = reg.beginManualVisual('s2', 'm2', 'g2', 'att-1')
    assert.ok(claimed)
    const updates = []
    let pushNext
    const controlledStream = async function* () {
      yield {
        type: 'content_block_delta',
        index: 0,
        delta: {
          type: 'text_delta',
          text: '<!-- DS_VISUAL_ITEM: fig-1 -->\n```svg\n<svg viewBox="0 0 340 120"><line x1="0" y1="0" x2="10" y2="10"/></svg>\n```\n',
        },
      }
      await new Promise((r) => {
        pushNext = r
      })
      // 停止后迟到的事件
      yield {
        type: 'content_block_delta',
        index: 0,
        delta: {
          type: 'text_delta',
          text: '<!-- DS_VISUAL_ITEM: sim-1 -->\n```ui\n<div>late</div>\n```\n',
        },
      }
      yield { type: 'message_stop' }
    }

    const initialPhase = {
      status: 'text_done_pending_visual',
      generationId: 'g2',
      manifest,
      artifacts: pv.createInitialArtifacts(manifest),
    }

    const runPromise = runner.runVisualAttempt({
      registry: reg,
      token: claimed.token,
      controller: claimed.controller,
      requestBody: baseReq,
      initialPhase,
      streamFactory: () => controlledStream(),
      onPhaseUpdate: (p) => updates.push(p),
    })

    await new Promise((r) => setTimeout(r, 10))
    const latestBeforeStop = updates.at(-1)
    assert.equal(latestBeforeStop.artifacts[0].status, 'ready')

    // 同步停止并记录外部已停止状态
    reg.stopSession('s2')
    const countAtStop = updates.length
    pushNext()
    const result = await runPromise
    assert.equal(result, null)
    assert.equal(updates.length, countAtStop, '停止后迟到事件与 finally 不得继续写回状态')
  }

  // 3. 双击重试：同一回复最多一个在途出图尝试
  {
    const reg = new runner.GenerationOwnershipRegistry()
    const first = reg.beginManualVisual('s3', 'm3', 'g3', 'att-1')
    const second = reg.beginManualVisual('s3', 'm3', 'g3', 'att-2')
    assert.ok(first)
    assert.equal(second, null)
    reg.release(first.token)
  }

  // 4. 重开恢复：待出图/出图中转为 visual_stopped，保留已交付组件
  {
    const interrupted = pv.settleVisualPhaseInterrupted({
      status: 'visual_running',
      manifest,
      artifacts: [
        { id: 'fig-1', kind: 'svg', title: '图1', goal: '目标1', status: 'ready', code: '<svg></svg>' },
        { id: 'sim-1', kind: 'ui', title: '模拟1', goal: '目标2', status: 'streaming' },
      ],
    })
    assert.equal(interrupted.status, 'visual_stopped')
    assert.equal(interrupted.artifacts[0].status, 'ready')
    assert.equal(interrupted.artifacts[1].status, 'stopped')
  }
})

test('客户端预算中止能保存失败状态、保留已交付图并记录未知用量', async (t) => {
  const pv = await loadVendor('services/chat/progressiveVisual.ts')
  const runner = await loadVendor('services/chat/progressiveVisualRunner.ts')
  if (!pv || !runner) return t.skip('vendor 源码不存在')

  const manifest = ['one', 'two'].map((id) => ({ id, kind: 'svg', title: id, goal: '说明', facts: ['已确认'] }))
  for (const [reason, budget] of [
    ['visual_idle_timeout', { idleTimeoutMs: 10 }],
    ['visual_total_timeout', { totalTimeoutMs: 10 }],
    ['visual_output_limit', {}],
  ]) {
    const registry = new runner.GenerationOwnershipRegistry()
    const claimed = registry.beginManualVisual('session', 'answer', 'generation', reason)
    const updates = []
    const usages = []
    const phase = await runner.runVisualAttempt({
      registry,
      ...claimed,
      initialPhase: { status: 'text_done_pending_visual', manifest, artifacts: pv.createInitialArtifacts(manifest) },
      budget: { ...pv.VISUAL_BUDGET, ...budget },
      streamFactory: async function* (_body, signal) {
        yield { type: 'message_start', message: { usage: { output_tokens: 0 } } }
        yield { type: 'content_block_delta', delta: {
          type: 'text_delta', text: '<!-- DS_VISUAL_ITEM: one -->\n```svg\n<svg></svg>\n```\n',
        } }
        if (reason === 'visual_output_limit') {
          yield { type: 'content_block_delta', delta: { type: 'text_delta', text: 'x'.repeat(200_000) } }
        } else {
          await new Promise((resolve) => signal.addEventListener('abort', resolve, { once: true }))
        }
      },
      onPhaseUpdate: (update) => updates.push(update),
      onUsageRecorded: (entry) => usages.push(entry),
    })
    assert.equal(phase.status, 'visual_failed', reason)
    assert.equal(phase.error, reason)
    assert.equal(updates.at(-1), phase)
    assert.deepEqual(pv.getUnfinishedVisualIds(phase), ['two'])
    assert.equal(usages.length, 1)
    assert.equal(usages[0].unknown, true)
    assert.equal(usages[0].usage, undefined)
  }
})

test('出图会话锁会拒绝并发重试，并在落盘完成后允许等候者读取', async (t) => {
  const runner = await loadVendor('services/chat/progressiveVisualRunner.ts')
  if (!runner || !globalThis.navigator?.locks) return t.skip('本机 Node 未内建 Web Locks')

  const locks = navigator.locks
  const release = await runner.acquireVisualLock(locks, 'session-owner')
  assert.ok(release)
  assert.equal(await runner.acquireVisualLock(locks, 'session-owner'), null)
  let ownerSettled = false
  const observer = runner.acquireVisualLock(locks, 'session-owner', true).then((value) => {
    assert.equal(ownerSettled, true)
    return value
  })
  const other = await runner.acquireVisualLock(locks, 'another-session')
  assert.ok(other)
  other()
  ownerSettled = true
  release()
  const observed = await observer
  assert.ok(observed)
  observed()
})

test('逐次记录工具续轮用量，缺最终事件时保持未知', async (t) => {
  const runner = await loadVendor('services/chat/progressiveVisualRunner.ts')
  if (!runner) return t.skip('vendor 源码不存在')

  const usages = []
  for (const [stopReason, tokens] of [['tool_use', 4], ['end_turn', 12], [null, null]]) {
    const messageUsage = {
      input_tokens: 20, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: 0,
    }
    const source = async function* () {
      yield { type: 'message_start', message: { usage: messageUsage } }
      if (stopReason) {
        yield { type: 'message_delta', delta: { stop_reason: stopReason }, usage: { ...messageUsage, output_tokens: tokens } }
      }
    }
    for await (const _ of runner.trackStageUsage(source(), 'text', (usage) => usages.push(usage))) {
      // 和正文消费方式相同。
    }
  }
  assert.deepEqual(usages.map((entry) => entry.usage?.output_tokens), [4, 12, undefined])
  assert.deepEqual(usages.map((entry) => entry.unknown), [false, false, true])
})

test('渲染失败只重试失败组件，旧渲染回调不能影响新版本', async (t) => {
  const pv = await loadVendor('services/chat/progressiveVisual.ts')
  if (!pv) return t.skip('vendor 源码不存在')

  const ready = { id: 'one', status: 'ready', code: '<div>图</div>', attemptId: 'original' }
  const healthy = { ...ready, id: 'two' }
  const phase = { status: 'visual_done', artifacts: [ready, healthy] }
  const failure = pv.failVisualArtifactRender(phase, ready)
  assert.equal(failure.status, 'visual_failed')
  assert.deepEqual(pv.getUnfinishedVisualIds(failure), ['one'])
  assert.equal(failure.artifacts[1], healthy)
  assert.equal(pv.failVisualArtifactRender(phase, { ...ready, attemptId: 'stale' }), phase)
  assert.equal(pv.failVisualArtifactRender(phase, { ...ready, code: '<div>旧代码</div>' }), phase)
})

test('备份往返与旧消息兼容：visualPhase 和 stageUsages 导出回导不丢失，且不影响同步摘要', async (t) => {
  const toArchive = await loadVendor('services/chat/history/toArchive.ts')
  const schema = await loadVendor('services/chat/history/schema.ts')
  const toLocal = await loadVendor('services/chat/history/toLocal.ts')
  const syncState = await loadVendor('services/chat/syncState.ts')
  if (!toArchive || !schema || !toLocal || !syncState) return t.skip('vendor 源码不存在')

  const session = {
    id: 'sess-vis-1',
    title: '毕奥–萨伐尔',
    createdAt: 1700000000000,
    updatedAt: 1700000005000,
    rootMessageId: 'u1',
    messages: [
      { id: 'u1', role: 'user', content: '解释并画图', files: [], createdAt: 1700000000000, parentId: null, selectedChildId: 'a1' },
      {
        id: 'a1',
        role: 'assistant',
        createdAt: 1700000001000,
        parentId: 'u1',
        model: 'deepseek-flash',
        thinking: true,
        search: false,
        prefix: true,
        status: 'done',
        blocks: [{ type: 'text', text: '方向沿 +z。' }],
        visualPhase: {
          status: 'visual_done',
          manifest: [{ id: 'fig-1', kind: 'svg', title: '图1', goal: '目标1', facts: ['+z'] }],
          artifacts: [{ id: 'fig-1', kind: 'svg', title: '图1', goal: '目标1', status: 'ready', lang: 'svg', code: '<svg></svg>' }],
        },
        stageUsages: [
          { stage: 'text', usage: { input_tokens: 100, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: 50 }, usageAt: 1700000001000 },
        ],
      },
    ],
  }

  const archived = toArchive.toSessionFile(session, () => null)
  const validated = schema.readSessionFile(JSON.parse(JSON.stringify(archived)))
  const restored = toLocal.toLocalSession(validated).session
  const restoredReply = restored.messages[1]
  assert.equal(restoredReply.visualPhase?.status, 'visual_done')
  assert.equal(restoredReply.visualPhase?.artifacts[0]?.code, '<svg></svg>')
  assert.equal(restoredReply.stageUsages?.length, 1)

  for (const malformed of [
    { status: 'visual_done', manifest: [], artifacts: [null] },
    { ...archived.messages[1].visual_phase, error: 123 },
    { ...archived.messages[1].visual_phase, spec: { version: 1, items: [null] } },
  ]) {
    const damaged = structuredClone(archived)
    damaged.messages[1].visual_phase = malformed
    const recovered = toLocal.toLocalSession(schema.readSessionFile(damaged)).session.messages[1]
    assert.equal(recovered.visualPhase, undefined)
    assert.equal(recovered.blocks[0].text, '方向沿 +z。')
  }

  // 同步摘要不受 visualPhase/stageUsages 影响
  const plainSession = structuredClone(session)
  delete plainSession.messages[1].visualPhase
  delete plainSession.messages[1].stageUsages
  assert.equal(syncState.sessionDigest(session), syncState.sessionDigest(plainSession))
})

test('原位图形槽位：按 DS_VISUAL_SLOT 拆分正文与图形，未声明槽位兜底尾部，复制/历史剥离标记', async (t) => {
  const mod = await loadVendor('services/chat/progressiveVisual.ts')
  if (!mod) return t.skip('vendor 源码不存在')

  const md = [
    'Biot–Savart 定律的示意图如下：',
    '<!-- DS_VISUAL_SLOT: scene-1 -->',
    '然后推导积分形式。',
  ].join('\n\n')
  const artifacts = [
    { id: 'scene-1', kind: 'ui', title: '示意图', goal: '方向', status: 'ready', code: '<div/>' },
    { id: 'sim-2', kind: 'ui', title: '滑块', goal: '仿真', status: 'pending' },
  ]
  const { segments, trailingIds } = mod.splitMarkdownByVisualSlots(md, artifacts)
  assert.equal(segments.length, 3)
  assert.equal(segments[0].type, 'markdown')
  assert.ok(segments[0].content.includes('示意图如下'))
  assert.equal(segments[1].type, 'slot')
  assert.equal(segments[1].id, 'scene-1')
  assert.equal(segments[2].type, 'markdown')
  assert.ok(segments[2].content.includes('然后推导'))
  assert.deepEqual(trailingIds, ['sim-2'])

  // 流式半截槽位标记不泄露
  assert.equal(
    mod.stripVisualSpecForDisplay('示意图如下：\n<!-- DS_VISUAL_SLOT: sce', true),
    '示意图如下：'
  )
  // 复制/朗读清理槽位标记
  assert.equal(
    mod.stripVisualSlotMarkers(md),
    'Biot–Savart 定律的示意图如下：\n\n然后推导积分形式。'
  )
})

test('分段补图复用绘图接口，手动重试按知识树和函数图选择组件', async (t) => {
  const mod = await loadVendor('services/chat/progressiveVisual.ts')
  if (!mod) return t.skip('vendor 源码不存在')
  const answerText = '这里保留完整的定义、方向、公式以及坐标范围，供手动补图回放时核对原图使用的全部约束。'
  for (const [question, api] of [['电磁学知识树', 'DSUI.diagram'], ['画函数图', 'DSUI.plot']]) {
    const spec = mod.buildFallbackVisualSpec(question, answerText)
    assert.ok(spec.items[0].goal.includes(api))
    const req = mod.buildVisualPhaseRequest({ model: 'deepseek-flash', baseSystem: 'sys', question, answerText, spec })
    assert.match(req.system, /smooth:false/)
    assert.match(req.system, /breaks:/)
    assert.match(req.system, /DS_VISUAL_ITEM/)
  }
})
