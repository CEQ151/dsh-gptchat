import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

// 前端纯逻辑以 TypeScript 保存在 vendor 里；CI 没有 vendor，从集成补丁还原后直接
// 用 Node 的类型擦除加载，保证测试跑的是真实交付源码，而不是复制出来的实现。
const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const usageModuleFile = 'src/services/chat/usageBreakdown.ts'
const backfillModuleFile = 'src/services/chat/usageBackfill.ts'
const patchPath = path.join(project, 'webview', 'patches', '0001-dsh-integration.patch')

function sourceFromPatch(file) {
  const lines = readFileSync(patchPath, 'utf8').replace(/\r\n/g, '\n').split('\n')
  const start = lines.findIndex(line => line.startsWith(`diff --git a/${file} b/${file}`))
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
function frontendModuleUrl(file) {
  const vendorFile = path.join(project, 'webview', 'vendor', 'chat-demo', file)
  if (existsSync(vendorFile)) {
    return pathToFileURL(vendorFile).href
  }
  tempDir ??= mkdtempSync(path.join(tmpdir(), 'chat-in-dsh-usage-'))
  const target = path.join(tempDir, path.basename(file))
  writeFileSync(target, sourceFromPatch(file), 'utf8')
  return pathToFileURL(target).href
}

test.after(() => {
  if (tempDir !== undefined) {
    rmSync(tempDir, { recursive: true, force: true })
  }
})

const {
  estimateToDetails,
  estimateUsage,
  formatTokenCount,
  formatUnitPrice,
  formatYuan,
  isPeakPricing,
  normalizeUsageBreakdown,
} = await import(frontendModuleUrl(usageModuleFile))

const { matchUsageBreakdowns } = await import(frontendModuleUrl(backfillModuleFile))

const samples = JSON.parse(
  readFileSync(path.join(project, 'test', 'fixtures', 'usage-breakdown-samples.json'), 'utf8')
).samples

/** 本地估算使用的官网中文文案；与线上浮层一致。 */
const zhText = {
  title: '本轮消耗额度',
  peakDescription: '按「高峰时段」价格估算',
  offPeakDescription: '按「空闲时段」价格估算',
  input: '输入',
  output: '输出',
  cacheHit: '缓存命中',
  cacheMiss: '缓存未命中',
  unitPrice: price => `${price} 元 / 百万 tokens`,
  quantity: count => `${count} tokens`,
  amount: amount => `${amount} 元`,
  contextUsage: percent => `截止到本轮，上下文已占用 ${percent}%`,
}

const estimateFromSample = sample =>
  estimateUsage(sample.usage, 'deepseek-flash', Date.parse(sample.at))

const expectedRows = sample =>
  sample.breakdown.sections[0].items.map(item => ({
    title: item.title,
    subtitle: item.subtitle ?? null,
    unit_price: item.unit_price,
    quantity: item.quantity,
    cost: item.cost,
  }))

/** 官网明细和本地估算共用同一组行结构，逐项对比。 */
const rowsOf = details =>
  details.sections.flatMap(section =>
    section.items.map(item => ({
      title: item.title,
      subtitle: item.subtitle,
      unit_price: item.rows.find(row => row.labelKey === 'messageUsageUnitPrice')?.value,
      quantity: item.rows.find(row => row.labelKey === 'messageUsageQuantity')?.value,
      cost: item.rows.find(row => row.labelKey === 'messageUsageAmount')?.value,
    }))
  )

for (const sample of samples) {
  test(`${sample.name}：官网明细规范化`, () => {
    const details = normalizeUsageBreakdown(sample.breakdown)
    assert.ok(details)
    assert.equal(details.title, '本轮消耗额度')
    assert.equal(details.description, sample.breakdown.description)
    assert.deepEqual(
      details.badges.map(badge => [badge.text, badge.style]),
      [['免费', 'secondary']]
    )
    assert.equal(details.total.value, sample.total)
    assert.equal(details.costs.length, 0)
    assert.equal(details.footer.text, sample.breakdown.footer.text)
    // 官网把 0–1 的比例统一换算成百分比。
    assert.equal(details.footer.progress, sample.footerProgress * 100)
    assert.equal(details.footer.accessibleProgress, sample.accessibleProgress)
    assert.deepEqual(rowsOf(details), expectedRows(sample))
  })

  test(`${sample.name}：本地估算与官网金额逐项一致`, () => {
    const estimate = estimateFromSample(sample)
    assert.ok(estimate)
    assert.equal(estimate.period, sample.period)
    const details = estimateToDetails(estimate, zhText)
    assert.equal(details.total.value, sample.total)
    assert.equal(details.description, sample.breakdown.description)
    assert.deepEqual(rowsOf(details), expectedRows(sample))
    // 本地消息没有「免费」标记的权威数据，不伪造；上下文环按官方文档的 1M
    // 上下文长度和本轮 API 用量估算。
    assert.deepEqual(details.badges, [])
    const contextTokens =
      sample.usage.input_tokens +
      sample.usage.cache_creation_input_tokens +
      sample.usage.cache_read_input_tokens +
      sample.usage.output_tokens
    assert.equal(estimate.contextTokens, contextTokens)
    assert.equal(details.footer.progress, (contextTokens / 1048576) * 100)
    assert.equal(
      details.footer.text,
      `截止到本轮，上下文已占用 ${Math.round(details.footer.progress)}%`
    )
  })
}

test('规范化的边界行为对齐官网', () => {
  assert.equal(normalizeUsageBreakdown(null), null)
  assert.equal(normalizeUsageBreakdown(undefined), null)
  assert.equal(normalizeUsageBreakdown({ title: 123 }), null)

  const multiCost = normalizeUsageBreakdown({
    cost: [
      { value: '1', label: 'A' },
      { value: '2', label: 'B' },
    ],
  })
  assert.equal(multiCost.total, null)
  assert.equal(multiCost.costs.length, 2)

  const invalidItem = normalizeUsageBreakdown({
    sections: [{ items: [{ title: 'A' }, { title: 'B', quantity: '2' }] }],
  })
  assert.equal(invalidItem.sections.length, 1)
  assert.equal(invalidItem.sections[0].items.length, 1)

  const progress = value =>
    normalizeUsageBreakdown({ footer: { text: '比例', progress: value } }).footer.progress
  assert.equal(progress(0), 0)
  assert.equal(progress(1), 100)
  assert.equal(progress(1.5), 1.5)
  assert.equal(progress(25), 25)
  assert.equal(progress(101), null)
  assert.equal(progress(-1), null)
  assert.equal(progress(null), null)
})

test('金额、单价与 token 展示使用官方格式', () => {
  assert.equal(formatYuan(125552n), '0.00125552')
  assert.equal(formatYuan(30000n), '0.0003')
  assert.equal(formatYuan(400000000n), '4')
  assert.equal(formatYuan(0n), '0')
  assert.equal(formatUnitPrice(2), '0.02')
  assert.equal(formatUnitPrice(100), '1')
  assert.equal(formatUnitPrice(450), '4.5')
  assert.equal(formatTokenCount(2176), '2,176')
  assert.equal(formatTokenCount(8), '8')
})

test('估算时段按北京时间和官方节假日规则', () => {
  const at = value => Date.parse(value)
  // 2026-11-30 周一，北京时间 10:00 / 11:59 / 12:00 / 13:59 / 14:00 / 17:59 / 18:00
  assert.equal(isPeakPricing(at('2026-11-30T02:00:00Z')), true)
  assert.equal(isPeakPricing(at('2026-11-30T03:59:00Z')), true)
  assert.equal(isPeakPricing(at('2026-11-30T04:00:00Z')), false)
  assert.equal(isPeakPricing(at('2026-11-30T05:59:00Z')), false)
  assert.equal(isPeakPricing(at('2026-11-30T06:00:00Z')), true)
  assert.equal(isPeakPricing(at('2026-11-30T09:59:00Z')), true)
  assert.equal(isPeakPricing(at('2026-11-30T10:00:00Z')), false)
  // 周末全天：含调休上班的周六
  assert.equal(isPeakPricing(at('2026-11-28T02:00:00Z')), false)
  assert.equal(isPeakPricing(at('2026-02-14T02:00:00Z')), false)
  // 法定节假日：国庆、春节、端午
  assert.equal(isPeakPricing(at('2026-10-01T02:00:00Z')), false)
  assert.equal(isPeakPricing(at('2026-02-16T02:00:00Z')), false)
  assert.equal(isPeakPricing(at('2027-06-09T02:00:00Z')), false)
})

test('没有可信用量或模型时不显示估算', () => {
  assert.equal(estimateUsage(undefined, 'deepseek-flash', Date.now()), null)
  assert.equal(
    estimateUsage(
      { input_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: 0 },
      'deepseek-flash',
      Date.now()
    ),
    null
  )
  assert.equal(
    estimateUsage(
      { input_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: 1 },
      'unknown-model',
      Date.now()
    ),
    null
  )
})

test('官网同步请求携带网页客户端版本', () => {
  // usage_breakdown 按官网网页客户端版本开放；缺这个头时同步回来没有明细，
  // 前端看起来就像功能没生效。这里守住宿主转发头。
  const source = readFileSync(path.join(project, 'src', 'web-sync-store.js'), 'utf8')
  assert.match(source, /const WEB_CLIENT_VERSION = '\d+\.\d+\.\d+'/)
  assert.match(source, /'x-client-version': WEB_CLIENT_VERSION/)
  assert.match(source, /'x-client-locale': webClientLocale\(\)/)
  assert.match(source, /'x-client-timezone-offset':/)
})

test('官网明细匹配只补能唯一对应的官方回答', () => {
  const breakdown = { title: '本轮消耗额度', cost: [{ value: '0.000312 元' }] }
  const user = (id, parentId, content) => ({
    id,
    role: 'user',
    parentId,
    content,
    files: [],
    createdAt: 0,
  })
  const assistant = (id, parentId, text, extra = {}) => ({
    id,
    role: 'assistant',
    parentId,
    createdAt: 0,
    model: 'deepseek-flash',
    prefix: false,
    status: 'done',
    blocks: [{ type: 'text', text }],
    ...extra,
  })
  const session = messages => ({
    id: 'session',
    title: '',
    createdAt: 0,
    updatedAt: 0,
    rootMessageId: messages[0]?.id,
    messages,
  })

  const official = session([user('1', null, '你好'), assistant('2', '1', '收到')])
  const remote = session([
    user('10', null, '你好'),
    assistant('11', '10', '收到', { usageBreakdown: breakdown }),
  ])
  assert.equal(matchUsageBreakdowns(official, remote).get('2'), breakdown)

  // ID 和正文都能对上时也要带回官网明细，而不是本地回答自己的空字段。
  const sameIdRemote = session([
    user('1', null, '你好'),
    assistant('2', '1', '收到', { usageBreakdown: breakdown }),
  ])
  assert.equal(matchUsageBreakdowns(official, sameIdRemote).get('2'), breakdown)

  // 本地生成、带 API 用量的回答不能被官网同文回答覆盖。
  const localGenerated = session([
    user('1', null, '你好'),
    assistant('2', '1', '收到', { usage: { input_tokens: 1, output_tokens: 1 }, usageAt: 1 }),
  ])
  assert.equal(matchUsageBreakdowns(localGenerated, remote).size, 0)

  // 两条相同短答只有一条官网明细时，不能把同一份明细分配给两条。
  const duplicateText = session([
    user('1', null, '问一'),
    assistant('2', '1', '收到'),
    user('3', '2', '问二'),
    assistant('4', '3', '收到'),
  ])
  const duplicateRemote = session([
    user('10', null, '问一'),
    assistant('11', '10', '收到', { usageBreakdown: breakdown }),
  ])
  assert.deepEqual([...matchUsageBreakdowns(duplicateText, duplicateRemote).keys()], ['2'])

  // 父级提问不同时，同文回答也不能互相补收。
  const differentParent = session([
    user('1', null, '另一个问题'),
    assistant('2', '1', '收到'),
  ])
  assert.equal(matchUsageBreakdowns(differentParent, remote).size, 0)

  // 远端同文回答不止一条时保持缺省，避免猜错。
  const ambiguousRemote = session([
    user('10', null, '你好'),
    assistant('11', '10', '收到', { usageBreakdown: breakdown }),
    assistant('12', '10', '收到', { usageBreakdown: breakdown }),
  ])
  assert.equal(matchUsageBreakdowns(official, ambiguousRemote).size, 0)

  // 两次同问同答：第一条缺明细、第二条已有明细，不能把第二条的明细借给第一条。
  const repeatedPrompt = session([
    user('1', null, '请只回答收到'),
    assistant('2', '1', '收到'),
    user('3', '2', '请只回答收到'),
    assistant('4', '3', '收到', { usageBreakdown: breakdown }),
  ])
  const repeatedPromptRemote = session([
    user('1', null, '请只回答收到'),
    assistant('2', '1', '收到'),
    user('3', '2', '请只回答收到'),
    assistant('4', '3', '收到', { usageBreakdown: breakdown }),
  ])
  assert.equal(matchUsageBreakdowns(repeatedPrompt, repeatedPromptRemote).size, 0)
})

test('展示字段沿历史、存储、导出和同步链路保留，且不参与同步摘要', () => {
  // 集成补丁是交付源码的来源；这里防止以后改前端时漏掉某一段接线。
  const patch = readFileSync(patchPath, 'utf8').replace(/\r\n/g, '\n')
  const required = [
    'usage_breakdown?: UsageBreakdownRaw',
    '...(message.role === \'ASSISTANT\' && isUsageBreakdownRaw(message.usage_breakdown)',
    '...(message.usage_breakdown === undefined ? {} : { usageBreakdown: message.usage_breakdown })',
    '...(message.role === \'assistant\' && message.usageBreakdown !== undefined',
    '...(isUsageBreakdownRaw(item.usage_breakdown)',
    'delete (message as { usageBreakdown?: unknown }).usageBreakdown',
    'export const matchUsageBreakdowns',
    'export const updateSessionUsageBreakdowns',
    'await applyUsageBreakdowns(sessionId, entries)',
    'db.updateSessionUsageBreakdowns(sessionId, entries)',
    'export const backfillSessionUsage',
    'backfillSessionUsage(session.id)',
    '<UsageBreakdownButton message={message} />',
    'usage?: MessageUsage',
    'usage_at?: Iso8601Utc',
    'message.model !== null ? { model: message.model }',
    'message.usageAt !== undefined',
    'updateSessionUsageBreakdowns',
    'src/vendor/fonts/Inter.css',
    "quote-cjk-patch', Inter",
    '[data-ds-dark-theme] .panel',
    '@floating-ui/dom',
    'flip({ padding: 8 })',
    '--dsl-floating-available-height',
    'floatingContainer',
    'chat-in-dsh:zoom',
    'container-type: inline-size',
    'calc(100cqw - 16px)',
  ]
  for (const fragment of required) {
    assert.ok(patch.includes(fragment), `补丁缺少接线：${fragment}`)
  }
  const client = readFileSync(path.join(project, 'client.js'), 'utf8')
  assert.match(client, /chat-in-dsh:zoom/)
  const buildScript = readFileSync(path.join(project, 'scripts', 'build-webview.mjs'), 'utf8')
  assert.match(buildScript, /INTER-LICENSE\.txt/)
  assert.ok(existsSync(path.join(project, 'webview', 'licenses', 'INTER-LICENSE.txt')))
})

