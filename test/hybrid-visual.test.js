import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import * as frontendHooks from './fixtures/frontend-module-loader.mjs'
import { chooseHybridReplay, flowQuestion, odeQuestion, jordanQuestion, branchQuestion, failureQuestion, fieldQuestion } from './fixtures/hybrid-visuals.mjs'

registerHooks(frontendHooks)
const vendor = new URL('../webview/vendor/chat-demo/src/', import.meta.url)
const prepared = existsSync(new URL('services/markdown/parse.ts', vendor))
const ready = { skip: prepared ? false : '需要 npm run prepare:webview' }
const load = (path) => import(new URL(path, vendor))
const replay = (question) => chooseHybridReplay({ messages: [{ role: 'user', content: question }] })
const astOptions = { sources: undefined, disableLink: false, visualCards: true }
const cards = (ast) => ast.children.flatMap((node) => node.type === 'code' && node.data?.visualCard ? [node.data.visualCard] : [])

test('原位矩阵卡片等待关闭行，保留已交付结果并检查 GM 数学值', ready, async () => {
  const { toMdAst, hasInlineVisual, summarizeVisualCards } = await load('services/markdown/parse.ts')
  const parts = replay(jordanQuestion).chunks
  const part = parts.slice(0, 2).join('')
  assert.equal(cards(toMdAst(part, { ...astOptions, streaming: true }))[0].reason, 'incomplete')
  assert.equal(cards(toMdAst(part + parts[2], { ...astOptions, streaming: true }))[0].ok, true)
  const result = cards(toMdAst(parts.join(''), astOptions))
  assert.deepEqual(result.map(({ card }) => card.id), ['jordan-gm', 'jordan-exp'])
  assert.deepEqual(result[0].card.options.map(({ diagonalBlocks }) => diagonalBlocks), [[3], [2, 1], [1, 1, 1]])
  assert.deepEqual(result[0].card.options.map(({ rows }) => rows[0][1] + rows[1][2]), ['11', '10', '00'])
  assert.equal(hasInlineVisual(parts.join('')), true)
  assert.equal(hasInlineVisual(replay(branchQuestion).chunks.join('')), true)
  assert.equal(hasInlineVisual(replay(fieldQuestion).chunks.join('')), false)
  const projected = summarizeVisualCards(parts.join(''))
  assert.ok(projected.includes('固定 AM = 3，切换 GM'))
  assert.ok(projected.includes('矩阵指数只需前三项'))
  assert.ok(!projected.includes('"defaultId"'))
  assert.ok(!projected.includes('dsh-visual'))
})

test('不执行未启用或嵌套的围栏，失败及重复卡片局部降级', ready, async () => {
  const { nextVisualCardScope, toMdAst } = await load('services/markdown/parse.ts')
  const { parseVisualCard } = await load('services/markdown/visualCard.ts')
  const failure = replay(failureQuestion).chunks.join('')
  const result = cards(toMdAst(failure, astOptions))
  assert.equal(result[0].ok, true)
  assert.equal(result[1].reason, 'invalid_json')
  const valid = replay(jordanQuestion).chunks[1]
  assert.deepEqual(cards(toMdAst(valid, { ...astOptions, visualCards: false })), [])
  const quote = valid.split('\n').map((line) => '> ' + line).join('\n')
  assert.deepEqual(cards(toMdAst(quote, astOptions)), [])
  const previousSegment = nextVisualCardScope(valid)
  assert.equal(cards(toMdAst(valid, { ...astOptions, visualCardScope: previousSegment }))[0].reason, 'duplicate_id')
  const repeats = Array(5).fill(valid).join('\n\n')
  assert.deepEqual(cards(toMdAst(repeats, astOptions)).map((item) => item.ok || item.reason),
    [true, 'duplicate_id', 'duplicate_id', 'duplicate_id', 'duplicate_id'])
  assert.equal(parseVisualCard('中'.repeat(3000)).reason, 'too_large')
  assert.equal(parseVisualCard('{"v":2}').reason, 'unsupported_version')
  assert.equal(parseVisualCard('{"v":1,"kind":"matrix","options":[]}').reason, 'invalid_schema')
})

test('长回答跨段保留所有合法卡片，错误只影响当前卡片', ready, async () => {
  const { nextVisualCardScope, toMdAst } = await load('services/markdown/parse.ts')
  const { VISUAL_CARD_PROMPT } = await load('services/markdown/visualCard.ts')
  assert.doesNotMatch(VISUAL_CARD_PROMPT, /最多 4 块/)
  const blocks = Array.from({ length: 12 }, (_, i) =>
    replay(jordanQuestion).chunks[1].replaceAll('jordan-gm', 'case-' + i))
  const ids = cards(toMdAst(blocks.join('\n\n'), astOptions)).map(r => r.card.id)
  assert.deepEqual(ids, blocks.map((_, i) => 'case-' + i))
  const scope = nextVisualCardScope(blocks.slice(0, 6).join('\n\n'))
  const tail = [blocks[0], '```dsh-visual\n{\n```', ...blocks.slice(6)].join('\n\n')
  assert.deepEqual(cards(toMdAst(tail, { ...astOptions, visualCardScope: scope }))
    .map(r => r.ok ? r.card.id : r.reason), ['duplicate_id', 'invalid_json', ...ids.slice(6)])
})

test('无图与代码示例的明确请求维持普通 Markdown', ready, async () => {
  const { allowsInlineVisual, shouldUseTwoPhaseVisual, PHASE1_PROGRESSIVE_PROMPT } = await load('services/chat/progressiveVisual.ts')
  assert.equal(allowsInlineVisual(jordanQuestion), true)
  assert.equal(allowsInlineVisual('用图文讲解三阶 Jordan 块'), true)
  assert.equal(allowsInlineVisual('用交互图讲解电流与磁场微元'), true)
  assert.equal(allowsInlineVisual('讲解 Jordan，不要画图'), false)
  assert.equal(allowsInlineVisual('讲解 Jordan，别画图'), false)
  assert.equal(allowsInlineVisual(flowQuestion), true)
  assert.equal(allowsInlineVisual('只给原始 JSON 代码'), false)
  assert.equal(allowsInlineVisual('讲解 Jordan 块'), true)
  assert.equal(allowsInlineVisual(odeQuestion), true)
  assert.equal(allowsInlineVisual('傅里叶级数与连续变换'), true)
  assert.equal(allowsInlineVisual(''), true, 'attachment-only prompts can also use the renderer')
  assert.equal(shouldUseTwoPhaseVisual({
    question: odeQuestion, thinking: true, generativeUiEnabled: true, model: 'deepseek-flash',
  }), false)
  assert.equal(shouldUseTwoPhaseVisual({
    question: '用图文讲解三阶 Jordan 块', thinking: true, generativeUiEnabled: false, model: 'deepseek-flash',
  }), false)
  assert.equal(shouldUseTwoPhaseVisual({
    question: '讲解 Jordan，不要画图', thinking: true, generativeUiEnabled: true, model: 'deepseek-flash',
  }), false)
  assert.match(PHASE1_PROGRESSIVE_PROMPT, /逐项交付/)
  assert.match(PHASE1_PROGRESSIVE_PROMPT, /双引号/)
  assert.match(PHASE1_PROGRESSIVE_PROMPT, /viewBox/)
  assert.match(PHASE1_PROGRESSIVE_PROMPT, /反斜杠/)
  assert.equal(replay('未定义 mock'), null)
})


test('矩阵 ODE 回放在同一正文内混排流程图、公式对照、普通表格', ready, async () => {
  const { toMdAst, summarizeVisualCards } = await load('services/markdown/parse.ts')
  const { parseVisualCard } = await load('services/markdown/visualCard.ts')
  const response = replay(odeQuestion).chunks.join('')
  const ast = toMdAst(response, astOptions)
  assert.deepEqual(cards(ast).map(({ card }) => [card.layout, card.items.length]), [['rows', 3], ['grid', 2]])
  assert.deepEqual(ast.children.filter((node) => ['code', 'table'].includes(node.type))
    .map((node) => node.type === 'code' ? node.lang : node.type), ['mermaid', 'dsh-visual', 'dsh-visual', 'table'])

  const projected = summarizeVisualCards(response)
  assert.match(projected, /AM = 3，GM = 1/)
  assert.ok(projected.includes(String.raw`\frac{t^2}{2}`))
  assert.ok(!projected.includes('"layout"'))

  const payload = cards(ast)[0].card
  for (const invalid of [
    { ...payload, layout: 'tabs' },
    { ...payload, items: [payload.items[0]] },
    { ...payload, items: [{ label: '空项' }, payload.items[0]] },
    { ...payload, items: [{ ...payload.items[0], html: '<img>' }, payload.items[0]] },
    { ...payload, items: [{ label: '公式过多', math: ['a', 'b', 'c'] }, payload.items[0]] },
  ]) assert.equal(parseVisualCard(JSON.stringify(invalid)).reason, 'invalid_schema')
})


test('公式流程复用原位围栏，保留并行拓扑与 KaTeX 文本', ready, async () => {
  const { toMdAst, summarizeVisualCards, hasInlineVisual } = await load('services/markdown/parse.ts')
  const { parseVisualCard } = await load('services/markdown/visualCard.ts')
  const { buildFallbackVisualSpec } = await load('services/chat/progressiveVisual.ts')
  const source = replay(flowQuestion).chunks.join('')
  const flows = cards(toMdAst(source, astOptions)).map(({ card }) => card)
  assert.deepEqual(flows.map(({ stages }) => stages.map((stage) => stage.length)), [[1, 2, 1], [1, 1, 1, 1, 1]])
  assert.equal(hasInlineVisual(source), true)
  assert.ok(summarizeVisualCards(source).includes(String.raw`\int_{t_0}^{t}`))
  assert.ok(!summarizeVisualCards(source).includes('dsh-visual'))
  assert.equal(buildFallbackVisualSpec(flowQuestion, source), null)
  assert.equal(buildFallbackVisualSpec('请用 Mermaid 画流程图', source).items[0].kind, 'mermaid')
  const { stages } = flows[0]
  for (const invalid of [
    [stages[1], stages[2]],
    [stages[0], stages[1], stages[1]],
    [stages[0], [{ label: '节点', html: '<p>不允许</p>' }]],
  ]) assert.equal(parseVisualCard(JSON.stringify({ ...flows[0], stages: invalid })).reason, 'invalid_schema')
})

test('仅恢复缺一层末尾数组的卡片，保留结构校验', ready, async () => {
  const { parseVisualCard } = await load('services/markdown/visualCard.ts')
  const raw = JSON.stringify({v:1,id:'loop',title:'闭环',kind:'flow',stages:[[{label:'甲'}],[{label:'乙'}]]})
  const broken = raw.slice(0,-2)+'}'
  assert.deepEqual(parseVisualCard(broken), parseVisualCard(raw))
  assert.equal(parseVisualCard(broken.replace('loop','!')).reason, 'invalid_schema')
  assert.equal(parseVisualCard(raw.slice(0,-4)).reason, 'invalid_json')
})

test('仅为已完成的空标题本地会话补题', ready, async () => {
  const { withLocalTitle } = await load('services/chat/localTitle.ts')
  const s = {title:'',messages:[{role:'user',content:'https://arxiv.org/pdf/1234.56789'},{role:'assistant',status:'done',blocks:[{type:'text',text:'这篇论文是 **Example**'}]}]}
  assert.equal(withLocalTitle(s).title,'Example 论文精读')
  assert.equal(withLocalTitle({...s,title:'自定义'}).title,'自定义')
  assert.equal(withLocalTitle({...s,importId:'a'}).title, '')
  s.messages[1].status='pending'
  assert.equal(withLocalTitle(s),s)
})

test('R2 explorer 声明式交互卡支持多控件通配匹配、严格校验与摘要投影', ready, async () => {
  const { parseVisualCard, resolveExplorerState } = await load('services/markdown/visualCard.ts')
  const { summarizeVisualCards } = await load('services/markdown/parse.ts')
  const { hasAutonomousVisualSpec, VISUAL_SPEC_START, VISUAL_SPEC_END } = await load('services/chat/progressiveVisual.ts')

  const validCard = {
    v: 1,
    id: 'resp-exp',
    kind: 'explorer',
    title: '细胞呼吸条件实验',
    controls: [
      { id: 'o2', label: '氧气', defaultId: 'norm', options: [{ id: 'norm', label: '有氧' }, { id: 'none', label: '无氧' }] },
      { id: 'inh', label: '抑制剂', defaultId: 'off', options: [{ id: 'off', label: '无' }, { id: 'oligo', label: '寡霉素' }] },
    ],
    states: [
      {
        when: { o2: 'norm', inh: 'off' },
        status: { label: '完整氧化', tone: 'success' },
        metrics: [{ label: '净 ATP', value: '30–32', tone: 'success' }],
        bars: [{ label: '氧化磷酸化', value: 28, max: 32, display: '28', tone: 'success' }],
        note: '电子传递链与 ATP 合酶正常运转。',
      },
      {
        when: { o2: 'none' },
        status: { label: '无氧发酵', tone: 'warning' },
        metrics: [{ label: '净 ATP', value: '2', tone: 'warning' }],
        bars: [{ label: '氧化磷酸化', value: 0, max: 32, display: '0', tone: 'muted' }],
        note: '缺氧时电子传递停止，无论是否加寡霉素均只剩糖酵解。',
      },
      {
        when: { o2: 'norm', inh: 'oligo' },
        status: { label: '合酶受阻', tone: 'danger' },
        metrics: [{ label: '净 ATP', value: '2', tone: 'danger' }],
        note: '寡霉素阻断质子回流通道。',
      },
    ],
  }

  const parsed = parseVisualCard(JSON.stringify(validCard))
  assert.equal(parsed.ok, true)
  assert.equal(parsed.card.kind, 'explorer')
  assert.equal(resolveExplorerState(parsed.card, { o2: 'norm', inh: 'off' }).status.label, '完整氧化')
  assert.equal(resolveExplorerState(parsed.card, { o2: 'none', inh: 'oligo' }).status.label, '无氧发酵')
  assert.equal(resolveExplorerState(parsed.card, { o2: 'norm', inh: 'oligo' }).status.label, '合酶受阻')

  const md = '前文\n\n```dsh-visual\n' + JSON.stringify(validCard) + '\n```\n\n后文'
  const summary = summarizeVisualCards(md)
  assert.ok(summary.includes('细胞呼吸条件实验'))
  assert.ok(summary.includes('净 ATP: 30–32'))
  assert.ok(!summary.includes('"controls"'))

  // 非法引用、非法 tone、越界 bar 应被拦截
  for (const bad of [
    { ...validCard, states: [{ when: { o2: 'unknown' }, note: '错' }, validCard.states[0]] },
    { ...validCard, states: [{ when: { o2: 'norm' }, status: { label: 'x', tone: 'neon' } }, validCard.states[1]] },
    { ...validCard, states: [{ when: { o2: 'norm' }, bars: [{ label: 'x', value: 1, max: 0 }] }, validCard.states[1]] },
    { ...validCard, controls: [{ ...validCard.controls[0], defaultId: 'missing' }] },
  ]) {
    assert.equal(parseVisualCard(JSON.stringify(bad)).reason, 'invalid_schema')
  }

  assert.equal(hasAutonomousVisualSpec(`正文\n${VISUAL_SPEC_START}{}${VISUAL_SPEC_END}`), true)
  assert.equal(hasAutonomousVisualSpec('普通正文，没有交接块'), false)
})

test('parseVisualCard 容错修复大模型常见笔误，同时守住安全拦截', ready, async () => {
  const { parseVisualCard } = await load('services/markdown/visualCard.ts')

  // 1. JSON 内 LaTeX 单反斜杠（\theta / \mathcal / \frac / \in）与尾随逗号
  const latexRaw = '{"v":1,"id":"Paper_Flow_1","kind":"flow","title":"论文框架","stages":[[{"label":"输入","math":["$\\theta_{in} \\in \\mathcal{Z}$"],"note":""},],[{"label":"分支 A","math":"\\frac{a}{b}","note":null},{"label":"分支 B","note":"说明","math":[]}]]}'
  const latexParsed = parseVisualCard(latexRaw)
  assert.equal(latexParsed.ok, true, JSON.stringify(latexParsed))
  assert.equal(latexParsed.card.id, 'paper-flow-1')
  assert.equal(latexParsed.card.stages[0][0].math[0], '\\theta_{in} \\in \\mathcal{Z}')
  assert.equal(latexParsed.card.stages[0][0].note, undefined)
  assert.equal(latexParsed.card.stages[1][0].math[0], '\\frac{a}{b}')
  assert.equal(latexParsed.card.stages[1][1].math, undefined)

  // 2. 缺省 v 默认按 v=1，comparison 缺省 layout 默认为 rows 且允许 5 项
  const noVersionComp = JSON.stringify({
    id: 'Comp_5',
    kind: 'comparison',
    title: '五项对照',
    items: [1, 2, 3, 4, 5].map((i) => ({ label: `项 ${i}`, note: `说明 ${i}` })),
  })
  const compParsed = parseVisualCard(noVersionComp)
  assert.equal(compParsed.ok, true)
  assert.equal(compParsed.card.layout, 'rows')
  assert.equal(compParsed.card.items.length, 5)

  // 3. explorer 的 bar.value > bar.max 自动向上夹紧 max，且空 metrics/bars 忽略
  const expCard = parseVisualCard(JSON.stringify({
    id: 'Exp_Clamp',
    kind: 'explorer',
    title: '数值夹紧测试',
    controls: [{ id: 'Mode_1', label: '模式', defaultId: 'A', options: [{ id: 'A', label: '甲' }, { id: 'B', label: '乙' }] }],
    states: [
      { when: { Mode_1: 'A' }, metrics: [], bars: [{ label: '指标', value: 120, max: 100 }], note: '正常' },
      { when: { Mode_1: 'B' }, note: '对照', math: '$x = 1$' },
    ],
  }))
  assert.equal(expCard.ok, true)
  assert.equal(expCard.card.states[0].bars[0].max, 120)
  assert.equal(expCard.card.states[1].math[0], 'x = 1')

  // 4. 安全底线：禁止未知键（如 html / script）与不支持版本
  assert.equal(parseVisualCard('{"v":1,"id":"xss","kind":"comparison","title":"t","layout":"rows","items":[{"label":"a","note":"b","html":"<script>"},{"label":"c","note":"d"}]}').reason, 'invalid_schema')
  assert.equal(parseVisualCard('{"v":99,"id":"a","kind":"flow","title":"t","stages":[[{"label":"a"}],[{"label":"b"}]]}').reason, 'unsupported_version')
})
