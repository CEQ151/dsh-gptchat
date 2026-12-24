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
