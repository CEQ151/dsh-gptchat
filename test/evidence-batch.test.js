import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  HOLIDAY_RANGES, PRICE_TABLE, aggregate, canonicalJson, checkBatch, decimal8, deriveBatch, domainOf, parseDecimal8, parseWallTime,
  pricingPeriod, requestCost, rowsToCsv, scanSensitive,
} from '../scripts/evidence-batch.mjs'

const fixture = fileURLToPath(new URL('./fixtures/evidence-batch/', import.meta.url))
const script = fileURLToPath(new URL('../scripts/evidence-batch.mjs', import.meta.url))
const vendorUsage = fileURLToPath(new URL('../webview/vendor/chat-demo/src/services/chat/usageBreakdown.ts', import.meta.url))
const allow = { allowSynthetic: true }

function copyBatch(t) {
  const dir = mkdtempSync(path.join(tmpdir(), 'iui-evidence-'))
  cpSync(fixture, dir, { recursive: true })
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

const editJson = (file, change) => {
  const doc = JSON.parse(readFileSync(file, 'utf8'))
  change(doc)
  writeFileSync(file, `${JSON.stringify(doc, null, 2)}\n`)
}
const sample = (dir, id) => path.join(dir, 'SYN', id, '1')
const codes = result => result.errors.filter(error => error.code.startsWith('E_')).map(error => error.code)
const rowOf = (rows, id) => rows.find(row => row.case_id === id)

test('虚构样例批自洽：check 通过，results.csv 与重算结果逐字段一致', t => {
  const dir = copyBatch(t)
  const { rows, errors, hard } = checkBatch(dir, allow)
  assert.deepEqual(hard, [])
  assert.deepEqual(errors.map(error => error.code), ['W_SYNTHETIC'])
  assert.equal(rows.length, 3)
  assert.equal(readFileSync(path.join(dir, 'results.csv'), 'utf8'), rowsToCsv(rows))
})

test('虚构批未显式放行时拒绝计分，命令行退出码为 1', t => {
  const dir = copyBatch(t)
  assert.deepEqual(codes(checkBatch(dir)).slice(0, 1), ['E_SYNTHETIC'])
  const run = spawnSync(process.execPath, [script, 'check', dir], { encoding: 'utf8' })
  assert.equal(run.status, 1)
  assert.match(run.stderr, /E_SYNTHETIC/)
  const passed = spawnSync(process.execPath, [script, 'check', dir, '--allow-synthetic'], { encoding: 'utf8' })
  assert.equal(passed.status, 0)
  assert.match(passed.stdout, /check 通过：3 行/)
})

test('S01 的用量、费用与时钟可按口径手工重算', t => {
  const { rows } = checkBatch(copyBatch(t), allow)
  const row = rowOf(rows, 'S01-visit-window')
  assert.deepEqual(
    [row.request_count, row.input_tokens, row.cache_hit_tokens, row.output_tokens],
    [2, 6120 + 9450, 17890 + 14200, 1240 + 1860],
  )
  // 周一 10:02 为高峰：命中 4、未命中 200、输出 800，单位是分 / 百万 tokens。
  const cents = 17890 * 4 + 6120 * 200 + 1240 * 800 + 14200 * 4 + 9450 * 200 + 1860 * 800
  assert.equal(row.cost_cny, decimal8(BigInt(cents)))
  assert.equal(row.cost_cny, '0.0572236')
  assert.equal(row.pricing_period, 'peak')
  // 时间一律相对 send；首个可操作图出现在正文完成之后。
  assert.deepEqual([row.first_readable_ms, row.first_interactive_ms, row.final_ms], [1380, 13420, 13610])
  assert.equal(parseDecimal8(row.cost_cny), BigInt(cents))
})

test('计费时段按北京时间：工作日高峰、午间、周末与法定节假日', () => {
  const period = text => pricingPeriod(parseWallTime(text))
  assert.equal(period('2026-12-14T09:00:00.000+08:00'), 'peak')
  assert.equal(period('2026-12-14T11:59:00.000+08:00'), 'peak')
  assert.equal(period('2026-12-14T12:00:00.000+08:00'), 'offPeak')
  assert.equal(period('2026-12-14T14:00:00.000+08:00'), 'peak')
  assert.equal(period('2026-12-14T18:00:00.000+08:00'), 'offPeak')
  assert.equal(period('2026-12-12T10:00:00.000+08:00'), 'offPeak', '周六')
  assert.equal(period('2026-10-05T10:00:00.000+08:00'), 'offPeak', '国庆假期')
  assert.equal(period('2026-12-14T02:00:00.000+00:00'), 'peak', '同一时刻的 UTC 写法')
  assert.equal(period('2026-12-14T10:00:00.000+00:00'), 'offPeak', 'UTC 10:00 是北京时间 18:00，端点不含')
  assert.equal(parseWallTime('2026-02-30T10:00:00.000+08:00'), null)
  assert.equal(parseWallTime('2026-12-14T10:00:00.000'), null, '必须带时区偏移')
  assert.equal(parseWallTime('2026-12-14T10:00:00.000Z'), null, '时区要写成 +HH:MM')
  assert.equal(parseWallTime('2026-12-14T10:00:00+08:00'), null, '必须到毫秒：只到秒时离整点不到一秒的请求会判错时段')
  assert.equal(parseWallTime('2026-12-14T10:00+08:00'), null, '只到分钟不行')
  assert.equal(parseWallTime('2026-12-14T10:00:60.000+08:00'), null)
  assert.equal(pricingPeriod(null), 'unknown')
  assert.equal(requestCost({ input_tokens: 1, output_tokens: 0 }, 'deepseek-flash', NaN), null)
  assert.equal(period('2027-02-08T10:00:00.000+08:00'), 'offPeak', '2027 春节')
  // 费用以 1e-8 元的整数保存，空闲价是高峰价的一半。
  const token = { input_tokens: 1, output_tokens: 0 }
  assert.equal(requestCost(token, 'deepseek-flash', parseWallTime('2026-12-14T10:00:00.000+08:00')), 200n)
  assert.equal(requestCost(token, 'deepseek-flash', parseWallTime('2026-12-14T13:00:00.000+08:00')), 100n)
  assert.equal(requestCost({ ...token, cache_read_input_tokens: 1 }, 'deepseek-flash', parseWallTime('2026-12-14T10:00:00.000+08:00')), 204n)
  assert.equal(requestCost({ input_tokens: 1, output_tokens: 1 }, 'unknown-model', 0), null)
})

test('外部故障：用量与时延缺失记空值并带原因码，不得记零', t => {
  const dir = copyBatch(t)
  const row = rowOf(checkBatch(dir, allow).rows, 'S03-visit-window-upstream-error')
  for (const field of ['finish_reason', 'input_tokens', 'cache_hit_tokens', 'output_tokens', 'first_readable_ms', 'first_interactive_ms', 'cost_cny', 'cost_source', 'pricing_period']) {
    assert.equal(row[field], null, field)
    assert.match(row.null_reasons, new RegExp(`${field}=[a-z_]+:`), field)
  assert.match(row.null_reasons, /input_tokens=usage_missing:r1/u)
  }
  assert.equal(row.final_ms, 2010)
  assert.deepEqual([row.external_fault, row.failure_stage, row.hard_failure, row.coverage], [true, 'request', false, false])
  // 每个空值列一条，按列名的码位顺序排列；分号两侧没有空格。
  assert.equal(row.null_reasons, [
    'cache_hit_tokens=usage_missing:r1', 'cost_cny=usage_missing:r1', 'cost_source=usage_missing:r1',
    'finish_reason=no_finish:upstream_5xx', 'first_interactive_ms=no_mark:first_interactive',
    'first_readable_ms=no_mark:first_readable', 'input_tokens=usage_missing:r1', 'output_tokens=usage_missing:r1',
    'pricing_period=usage_missing:r1',
  ].join(';'))
  // 把空值改成 0 会被 check 发现。
  const file = path.join(dir, 'results.csv')
  writeFileSync(file, readFileSync(file, 'utf8').replace('deepseek-flash,,1,,', 'deepseek-flash,end_turn,1,0,'))
  const tampered = codes(checkBatch(dir, allow))
  assert.ok(tampered.includes('E_DERIVE'))
})

test('产品缺陷进入分母并构成硬阻断：S02 记为 state', t => {
  const row = rowOf(checkBatch(copyBatch(t), allow).rows, 'S02-visit-window-stale')
  assert.deepEqual([row.coverage, row.readable, row.linked, row.hard_failure, row.failure_stage, row.external_fault], [true, true, false, true, 'state', false])
  assert.equal(row.pricing_period, 'offPeak', '周六 16:30 为空闲')
  assert.equal(row.cost_cny, decimal8(BigInt(12600 * 2 + 7300 * 100 + 1540 * 400)))
})

test('汇总口径：首次结果进分母、重试行不重复计数、另报剔除外部故障的结果', t => {
  const rows = checkBatch(copyBatch(t), allow).rows
  const [cell] = aggregate(rows)
  assert.equal(cell.n, 3)
  assert.deepEqual([cell.coverage, cell.readable, cell.linked], [[2, 3], [2, 3], [1, 3]])
  assert.deepEqual(cell.sensitivity, { coverage: [2, 2], readable: [2, 2], linked: [1, 2] })
  assert.deepEqual(cell.final_ms, { known: 3, median: 5600, p90: 13610, worst: 13610 })
  assert.deepEqual(cell.first_interactive_ms, { known: 2, median: (5470 + 13420) / 2, p90: 13420, worst: 13420 })
  assert.equal(cell.cost.total_cny, '0.0709356')
  assert.deepEqual(cell.cost, { known: 2, missing: 1, total_cny: '0.0709356' })
  assert.deepEqual(cell.hard_failures, ['S02-visit-window-stale/1'])
  assert.deepEqual(cell.stages, { state: 1, request: 1 })
  const retry = { ...rows[2], attempt: 2, retry_of: 1, external_fault: false, coverage: true, readable: true, linked: true }
  const withRetry = aggregate([...rows, retry])[0]
  assert.equal(withRetry.n, 3, '重试行不进分母')
  assert.equal(aggregate([...rows, { ...rows[0], group: 'A', case_id: 'C1', retry_of: null }]).length, 2, '不同组分开汇总')
  assert.equal(domainOf('B3'), 'biology')
  assert.equal(domainOf('R01'), 'regression')
})

test('真实批次路径：提交号与配置摘要的来源、重试行、跨时段计价、虚构样本不得混入', t => {
  const dir = copyBatch(t)
  const config = { thinking: 'on', search: 'off', interactive_view: 'on', python: 'off' }
  editJson(path.join(dir, 'manifest.json'), doc => { doc.synthetic = false; doc.config = config })
  const ids = ['S01-visit-window', 'S02-visit-window-stale', 'S03-visit-window-upstream-error']
  for (const id of ids) editJson(path.join(sample(dir, id), 'input.json'), doc => { doc.mode = 'live'; doc.build_sha = 'a'.repeat(40) })
  // S01 改为周一 11:59 发送，第二阶段整体后移 90 秒：第一个请求落在高峰，第二个落在午间空闲。
  editJson(path.join(sample(dir, 'S01-visit-window'), 'events.json'), doc => {
    doc.send_wall_time = '2026-12-14T11:59:00.000+08:00'
    for (const event of doc.events) if (event.seq >= 6) event.t_ms += 90_000
  })
  editJson(path.join(sample(dir, 'S01-visit-window'), 'screens', 'index.json'), doc => {
    for (const shot of doc.shots) shot.t_ms += 90_000
  })
  const real = deriveBatch(dir)
  assert.deepEqual(codes(real), [], '真实批次不需要 --allow-synthetic')
  const row = rowOf(real.rows, 'S01-visit-window')
  assert.equal(row.config_hash, createHash('sha256').update(canonicalJson(config)).digest('hex'))
  assert.equal(row.build_sha, 'a'.repeat(40))
  assert.equal(row.mode, 'live')
  assert.equal(row.final_ms, 103610)
  assert.equal(row.pricing_period, 'offPeak+peak')
  assert.equal(row.cost_cny, decimal8(BigInt(17890 * 4 + 6120 * 200 + 1240 * 800 + 14200 * 2 + 9450 * 100 + 1860 * 400)))
  assert.equal(row.cost_cny, '0.0400496')

  const first = path.join(dir, 'SYN', 'S03-visit-window-upstream-error', '1')
  cpSync(first, path.join(dir, 'SYN', 'S03-visit-window-upstream-error', '2'), { recursive: true })
  editJson(path.join(dir, 'SYN', 'S03-visit-window-upstream-error', '2', 'input.json'), doc => { doc.attempt = 2; doc.retry_of = 1 })
  const withRetry = deriveBatch(dir)
  assert.equal(withRetry.rows.length, 4)
  assert.equal(aggregate(withRetry.rows)[0].n, 3, '重试行不进分母')

  editJson(path.join(sample(dir, 'S02-visit-window-stale'), 'input.json'), doc => { doc.mode = 'synthetic' })
  assert.ok(codes(deriveBatch(dir)).includes('E_SYNTHETIC'), '真实批次里的虚构样本要被拒绝')
  editJson(path.join(sample(dir, 'S02-visit-window-stale'), 'input.json'), doc => { doc.mode = 'live' })
  editJson(path.join(sample(dir, 'S02-visit-window-stale'), 'input.json'), doc => { doc.build_sha = 'synthetic' })
  assert.ok(codes(deriveBatch(dir)).includes('E_FIELD'), '真实批次的 build_sha 必须是提交号')
})

test('评阅与事件交叉核对：无证据的联动通过、缺失原因码和失败环节次序都会被拦下', t => {
  const dir = copyBatch(t)
  const events = path.join(sample(dir, 'S01-visit-window'), 'events.json')
  editJson(events, doc => { doc.events = doc.events.filter(event => event.type !== 'reset') })
  assert.ok(codes(checkBatch(dir, allow)).includes('E_REVIEW'), 'linked=true 需要复位记录')

  const dir15 = copyBatch(t)
  editJson(path.join(sample(dir15, 'S01-visit-window'), 'events.json'), doc => { delete doc.events.at(-1).matches_truth })
  assert.ok(codes(checkBatch(dir15, allow)).includes('E_REVIEW'), '复位记录没有写 matches_truth 时不能记联动通过')

  const dir2 = copyBatch(t)
  editJson(path.join(sample(dir2, 'S01-visit-window'), 'events.json'), doc => {
    doc.events = doc.events.filter(event => event.type !== 'first_interactive')
  })
  const result = checkBatch(dir2, allow)
  assert.ok(codes(result).includes('E_REVIEW'), '没有可操作图时不能记联动通过')
  assert.equal(rowOf(result.rows, 'S01-visit-window'), undefined, '出错的样本不进入结果行')

  const dir3 = copyBatch(t)
  editJson(path.join(sample(dir3, 'S01-visit-window'), 'review.json'), doc => { doc.checks[0].pass = false; delete doc.checks[0].stage })
  assert.ok(codes(checkBatch(dir3, allow)).includes('E_REVIEW'), 'coverage 为 false 时必须写明失败环节')
  editJson(path.join(sample(dir3, 'S01-visit-window'), 'review.json'), doc => { doc.checks[0].stage = 'meaning' })
  assert.equal(rowOf(checkBatch(dir3, allow).rows, 'S01-visit-window').failure_stage, 'meaning')

  const dir4 = copyBatch(t)
  editJson(path.join(sample(dir4, 'S02-visit-window-stale'), 'review.json'), doc => {
    doc.checks.find(check => check.id === 'linked').stage = 'meaning'
    doc.blockers[0].stage = 'meaning'
  })
  assert.equal(rowOf(checkBatch(dir4, allow).rows, 'S02-visit-window-stale').failure_stage, 'meaning')
})

test('用量必须是能逐项相加的非负整数；结果表的列数必须与表头一致', t => {
  const dir = copyBatch(t)
  editJson(path.join(sample(dir, 'S01-visit-window'), 'events.json'), doc => { doc.events[6].usage.input_tokens = '6120' })
  const found = codes(checkBatch(dir, allow))
  assert.ok(found.includes('E_FIELD') && found.includes('E_DERIVE'), '字符串用量不能被当成数字相加')
  const file = path.join(dir, 'results.csv')
  writeFileSync(file, `${readFileSync(file, 'utf8').trimEnd()},多余的一列\n`)
  assert.ok(codes(checkBatch(dir, allow)).includes('E_CSV'))
})

test('截图与状态事件互相印证：时刻、登记与引用都要对得上', t => {
  const dir = copyBatch(t)
  const index = path.join(sample(dir, 'S01-visit-window'), 'screens', 'index.json')
  editJson(index, doc => { doc.shots[0].t_ms = 24410 })
  assert.ok(codes(checkBatch(dir, allow)).includes('E_SCREEN'), '截图时刻必须等于引用它的事件')

  const dir2 = copyBatch(t)
  editJson(path.join(sample(dir2, 'S01-visit-window'), 'events.json'), doc => { doc.events.at(-1).shots = ['360-light-s0-default.png'] })
  assert.ok(codes(checkBatch(dir2, allow)).includes('E_SCREEN'), '事件不能引用未登记的截图')

  const dir3 = copyBatch(t)
  editJson(path.join(sample(dir3, 'S01-visit-window'), 'screens', 'index.json'), doc => { doc.shots.pop() })
  const removed = codes(checkBatch(dir3, allow))
  assert.ok(removed.includes('E_SCREEN'), '登记的截图必须被某个事件引用')

  const dir4 = copyBatch(t)
  editJson(path.join(sample(dir4, 'S01-visit-window'), 'screens', 'index.json'), doc => { doc.shots[0].pixel_width = 720 })
  assert.ok(codes(checkBatch(dir4, allow)).includes('E_SCREEN'), 'pixel_width 可省略，写了就必须自洽')
})

test('已恢复的错误不计入失败；未恢复的错误必须伴随失败维度；请求的 kind 必须首尾一致', t => {
  const recovered = dir => editJson(path.join(sample(dir, 'S01-visit-window'), 'events.json'), doc => {
    const rest = doc.events.filter(event => event.seq >= 10)
    for (const event of rest) event.seq += 1
    doc.events = [...doc.events.filter(event => event.seq < 10),
      { seq: 10, t_ms: 13610, type: 'error', class: 'network_retry', stage: 'request', external: true, recovered: true }, ...rest]
  })
  const dir = copyBatch(t)
  recovered(dir)
  runAndRefreshChecksums(dir)
  const fine = checkBatch(dir, allow)
  assert.deepEqual(codes(fine), [], '自动重试成功的错误不改变结论')
  assert.deepEqual([rowOf(fine.rows, 'S01-visit-window').external_fault, rowOf(fine.rows, 'S01-visit-window').failure_stage], [false, ''])

  const dir2 = copyBatch(t)
  recovered(dir2)
  editJson(path.join(sample(dir2, 'S01-visit-window'), 'events.json'), doc => { delete doc.events.at(-4).recovered })
  assert.ok(codes(checkBatch(dir2, allow)).includes('E_REVIEW'), '有未恢复的错误事件时，各维度不能全部通过')

  const dir3 = copyBatch(t)
  editJson(path.join(sample(dir3, 'S01-visit-window'), 'events.json'), doc => {
    doc.events.find(event => event.type === 'request_end' && event.id === 'r2').kind = 'main'
  })
  assert.ok(codes(checkBatch(dir3, allow)).includes('E_FIELD'), 'request_end 的 kind 必须与 request_start 一致')

  const dir4 = copyBatch(t)
  editJson(path.join(sample(dir4, 'S03-visit-window-upstream-error'), 'events.json'), doc => {
    doc.events.splice(2, 0, { t_ms: 100, type: 'request_start', id: 'r9', kind: 'tool_round' })
    doc.events.forEach((event, index) => { event.seq = index + 1 })
  })
  const row = rowOf(checkBatch(dir4, allow).rows, 'S03-visit-window-upstream-error')
  assert.equal(row.request_count, 2, '发出过就算一次，即使没有结束')
  assert.match(row.null_reasons, /usage_missing:r1,r9/u, '缺用量的请求全部列出')
})

test('事件时钟：首个事件必须是 send，t_ms 单调不减', t => {
  const dir = copyBatch(t)
  editJson(path.join(sample(dir, 'S01-visit-window'), 'events.json'), doc => { doc.events[2].t_ms = 7000 })
  const found = codes(checkBatch(dir, allow))
  assert.ok(found.includes('E_CLOCK'))
  const dir2 = copyBatch(t)
  editJson(path.join(sample(dir2, 'S01-visit-window'), 'events.json'), doc => { doc.send_wall_time = '2026-12-14 10:02' })
  assert.ok(codes(checkBatch(dir2, allow)).includes('E_FIELD'))
})

test('截图：摘要、命名、声明宽度与元数据块都被核对', t => {
  const dir = copyBatch(t)
  const index = path.join(sample(dir, 'S01-visit-window'), 'screens', 'index.json')
  const png = path.join(sample(dir, 'S01-visit-window'), 'screens', '360-light-s2-queue-15.png')
  editJson(index, doc => { doc.shots[0].css_width = 666 })
  assert.ok(codes(checkBatch(dir, allow)).includes('E_SCREEN'), '声明宽度与像素不符')

  const dir2 = copyBatch(t)
  editJson(path.join(sample(dir2, 'S01-visit-window'), 'screens', 'index.json'), doc => { doc.shots[0].sha256 = '0'.repeat(64) })
  assert.ok(codes(checkBatch(dir2, allow)).includes('E_SCREEN'), '摘要不符')

  const dir3 = copyBatch(t)
  const file = path.join(sample(dir3, 'S01-visit-window'), 'screens', '360-light-s2-queue-15.png')
  // 在 IHDR 之后插入一个 tEXt 块，模拟带元数据的截图；文件不登记进索引，只看脱敏扫描。
  const buffer = readFileSync(file)
  const data = Buffer.from('Software\0sips', 'latin1')
  const chunk = Buffer.alloc(data.length + 12)
  chunk.writeUInt32BE(data.length, 0)
  chunk.write('tEXt', 4, 'latin1')
  data.copy(chunk, 8)
  const ihdrEnd = 8 + 12 + buffer.readUInt32BE(8)
  writeFileSync(path.join(dir3, 'SYN', 'S01-visit-window', '1', 'screens', 'extra.png'), Buffer.concat([buffer.subarray(0, ihdrEnd), chunk, buffer.subarray(ihdrEnd)]))
  const withText = checkBatch(dir3, allow).errors
  assert.ok(withText.some(error => error.code === 'E_SCREEN' && /元数据/.test(error.message)), '文字元数据块')

  const dir4 = copyBatch(t)
  editJson(path.join(sample(dir4, 'S02-visit-window-stale'), 'screens', 'index.json'), doc => {
    doc.shots = doc.shots.filter(shot => shot.theme !== 'dark' || shot.css_width !== 360)
  })
  assert.ok(codes(checkBatch(dir4, allow)).includes('E_SCREEN'), '被评阅的环境必须有对应截图')
})

test('脱敏规则：凭据、登录地址与个人路径会被拦下，报错不回显内容', () => {
  const secret = 'sk-abcdefghijklmnopqrstuvwx'
  const hits = scanSensitive(`请求头 x-api-key: ${secret}\n地址 http://127.0.0.1:5173/?token=abcdef\n家目录 /Users/someone/Desktop/a.png`)
  assert.deepEqual(hits.map(hit => hit.rule).sort(), ['api_key', 'auth_header', 'home_path', 'local_query_url', 'login_url', 'secret_field'])
  assert.equal(scanSensitive('{"input_tokens": 5210, "cache_read_input_tokens": 18340}').length, 0, '用量字段不是敏感信息')
  assert.equal(scanSensitive('http://127.0.0.1:5173/').length, 0, '不带查询串的本机地址可以保留')
  // 每条规则只报告第一次命中，所以两种写法分开测。
  assert.deepEqual(scanSensitive('联系电话 13812345678').map(hit => hit.rule), ['cn_phone'])
  assert.deepEqual(scanSensitive('备用 +8613987654321').map(hit => hit.rule), ['cn_phone'])
  assert.equal(scanSensitive('摘要 3f13912345678c0de 172acf7a4fec61e7').length, 0, 'SHA-256 里的数字串不是手机号')
})

test('脱敏规则作用于整个批次：新增文件里的凭据使 check 失败', t => {
  const dir = copyBatch(t)
  writeFileSync(path.join(dir, 'SYN', 'S01-visit-window', '1', 'notes.txt'), `调试记录 Authorization: Bearer ${'q'.repeat(24)}\n`)
  const { hard } = checkBatch(dir, allow)
  assert.ok(hard.some(error => error.code === 'E_SENSITIVE' && error.file.endsWith('notes.txt')))
  for (const error of hard) assert.ok(!error.message.includes('q'.repeat(24)), '报错不回显命中内容')
  runAndRefreshChecksums(dir)
  assert.deepEqual(codes(checkBatch(dir, allow)).filter(code => code !== 'E_SENSITIVE'), [])
})

test('脱敏扫描按内容覆盖所有文本文件，不限于固定扩展名；二进制不会被当成文本', t => {
  const dir = copyBatch(t)
  const secret = `sk-${'a'.repeat(20)}`
  const root = path.join(dir, 'SYN', 'S01-visit-window', '1')
  // 手写原型、回放页面、采集脚本、无扩展名的笔记：都要扫到。
  for (const name of ['prototype.html', 'replay.js', 'capture.py', 'notes', 'data.pak']) writeFileSync(path.join(root, name), `<!-- ${secret} -->\n`)
  // 内容是二进制：开头有 NUL 字节，或是按扩展名跳过的归档。
  writeFileSync(path.join(root, 'blob.bin'), Buffer.concat([Buffer.from([0, 1, 2]), Buffer.from(secret)]))
  writeFileSync(path.join(root, 'archive.tgz'), Buffer.from(secret))
  const { hard } = checkBatch(dir, allow)
  assert.deepEqual(
    hard.filter(error => error.code === 'E_SENSITIVE').map(error => path.basename(error.file)).sort(),
    ['capture.py', 'data.pak', 'notes', 'prototype.html', 'replay.js'],
  )
})

test('校验和：文件被改动或未列入清单都会被发现', t => {
  const dir = copyBatch(t)
  const readme = path.join(dir, 'README.md')
  writeFileSync(readme, `${readFileSync(readme, 'utf8')}追加一句\n`)
  const found = codes(checkBatch(dir, allow))
  assert.equal(found.filter(code => code === 'E_CHECKSUM').length, 1)
  assert.ok(found.every(code => code === 'E_CHECKSUM'), '改说明文件不应影响结果重算')
  runAndRefreshChecksums(dir)
  assert.deepEqual(codes(checkBatch(dir, allow)), [])
  writeFileSync(path.join(dir, 'stray.txt'), '没有登记的文件\n')
  assert.ok(codes(checkBatch(dir, allow)).includes('E_CHECKSUM'))
})

test('价目表与节假日和前端 usageBreakdown.ts 保持一致', t => {
  let source
  try { source = readFileSync(vendorUsage, 'utf8') } catch {
    t.skip('需要 npm run prepare:webview')
    return
  }
  for (const [model, rates] of Object.entries(PRICE_TABLE)) {
    const match = new RegExp(`'${model}': \\{ hit: \\[(\\d+), (\\d+)\\], miss: \\[(\\d+), (\\d+)\\], output: \\[(\\d+), (\\d+)\\] \\}`).exec(source)
    assert.ok(match, model)
    const [hit, miss, output] = [match.slice(1, 3), match.slice(3, 5), match.slice(5, 7)].map(pair => pair.map(Number))
    assert.deepEqual([rates.hit, rates.miss, rates.output], [hit, miss, output])
  }
  const block = /const HOLIDAY_RANGES[^=]*= \[([\s\S]*?)\]\n/u.exec(source)?.[1]
  assert.ok(block)
  const ranges = [...block.matchAll(/\['(\d{4}-\d{2}-\d{2})', '(\d{4}-\d{2}-\d{2})'\]/gu)].map(match => [match[1], match[2]])
  assert.deepEqual(HOLIDAY_RANGES, ranges)
})

test('用量校验：没有 usage 按缺用量处理，缓存字段可省略，全零记 0 元，旧模型名称按宿主白名单计价', t => {
  const usage = doc => doc.events.find(event => event.type === 'request_end' && event.id === 'r1').usage
  const peak = parseWallTime('2026-12-14T10:00:00.000+08:00')
  assert.equal(requestCost({ input_tokens: 0, output_tokens: 0 }, 'deepseek-flash', peak), 0n, '用量全为零是已知值 0，不是缺失')
  // 宿主白名单把四个旧名称都转发为 deepseek-flash，上游按 flash 计费。
  for (const alias of ['deepseek-v4-flash', 'deepseek-v4-flash-vision-exp', 'deepseek-chat', 'deepseek-reasoner']) {
    assert.equal(requestCost({ input_tokens: 1, output_tokens: 1 }, alias, peak), 1000n, alias)
  }
  assert.equal(requestCost({ input_tokens: 1, output_tokens: 1 }, 'some-other-model', peak), null)

  // request_end 没有 usage：按缺用量处理并注明原因，不做部分求和。
  const dir = copyBatch(t)
  editJson(path.join(sample(dir, 'S01-visit-window'), 'events.json'), doc => { delete doc.events.find(event => event.type === 'request_end' && event.id === 'r1').usage })
  refreshDerived(dir)
  const partial = checkBatch(dir, allow)
  assert.deepEqual(codes(partial), [])
  const partialRow = rowOf(partial.rows, 'S01-visit-window')
  assert.match(partialRow.null_reasons, /^cache_hit_tokens=usage_missing:r1;/u)
  assert.deepEqual([partialRow.input_tokens, partialRow.cache_hit_tokens, partialRow.output_tokens, partialRow.cost_cny], [null, null, null, null])

  // 写了 usage 却缺必填计数：是格式错误，要给出明确原因而不是崩溃。
  const dirMalformed = copyBatch(t)
  editJson(path.join(sample(dirMalformed, 'S01-visit-window'), 'events.json'), doc => { delete usage(doc).input_tokens })
  const malformed = checkBatch(dirMalformed, allow).errors
  assert.ok(malformed.some(error => error.code === 'E_FIELD' && /input_tokens 与 output_tokens 必填/u.test(error.message)))
  assert.ok(!malformed.some(error => error.code === 'E_SCHEMA'))

  const dir2 = copyBatch(t)
  editJson(path.join(sample(dir2, 'S01-visit-window'), 'events.json'), doc => {
    delete doc.events.find(event => event.type === 'request_end' && event.id === 'r2').usage.cache_read_input_tokens
    delete doc.events.find(event => event.type === 'request_end' && event.id === 'r2').usage.cache_creation_input_tokens
  })
  const sparse = rowOf(checkBatch(dir2, allow).rows, 'S01-visit-window')
  assert.deepEqual([sparse.cache_hit_tokens, sparse.input_tokens], [17890, 6120 + 9450], '省略的缓存字段按 0 计')

  const dir3 = copyBatch(t)
  editJson(path.join(sample(dir3, 'S01-visit-window'), 'events.json'), doc => { doc.events.find(event => event.type === 'request_end').usage = {} })
  assert.ok(codes(checkBatch(dir3, allow)).includes('E_FIELD'), '写了 usage 却没有计数是错误')

  const dir4 = copyBatch(t)
  editJson(path.join(sample(dir4, 'S01-visit-window'), 'events.json'), doc => {
    doc.events = doc.events.filter(event => !['request_start', 'request_end'].includes(event.type))
    doc.events.forEach((event, index) => { event.seq = index + 1 })
  })
  refreshDerived(dir4)
  const silent = checkBatch(dir4, allow)
  assert.deepEqual(codes(silent), [])
  const silentRow = rowOf(silent.rows, 'S01-visit-window')
  assert.deepEqual(
    ['request_count', 'input_tokens', 'cache_hit_tokens', 'output_tokens'].map(name => silentRow[name]),
    [0, 0, 0, 0], '没有发出请求时 tokens 确实为零',
  )
  // 费用三列共用同一个原因码；结束原因另记 no_finish。
  assert.equal(silentRow.null_reasons, 'cost_cny=no_request;cost_source=no_request;finish_reason=no_finish:none;pricing_period=no_request')
})

test('五个维度都参与失败判定；外部故障按事件自身的环节核对', t => {
  const dir = copyBatch(t)
  editJson(path.join(sample(dir, 'S01-visit-window'), 'review.json'), doc => { doc.checks.find(check => check.id === 'semantic').pass = false })
  refreshDerived(dir)
  const semantic = checkBatch(dir, allow)
  assert.deepEqual(codes(semantic), [], '语义失败是合法的评阅结果')
  assert.equal(rowOf(semantic.rows, 'S01-visit-window').failure_stage, 'meaning')

  const dir2 = copyBatch(t)
  const edit2 = (file, change) => editJson(path.join(sample(dir2, 'S03-visit-window-upstream-error'), file), change)
  edit2('events.json', doc => { doc.events[2].stage = 'state' })
  edit2('review.json', doc => { for (const check of doc.checks) check.stage = 'state' })
  assert.ok(codes(checkBatch(dir2, allow)).includes('E_REVIEW'), '外部故障只能出自 request 或 host')

  // 宿主故障加上无关的显示失败：首个失败环节取次序最靠前的 layout，外部故障不算硬阻断。
  const dir3 = copyBatch(t)
  const edit3 = (file, change) => editJson(path.join(sample(dir3, 'S03-visit-window-upstream-error'), file), change)
  edit3('events.json', doc => { doc.events[2].stage = 'host' })
  edit3('review.json', doc => {
    for (const [id, stage] of [['coverage', 'layout'], ['readable', 'layout'], ['linked', 'state']]) {
      doc.checks.find(check => check.id === id).stage = stage
    }
  })
  const mixed = rowOf(checkBatch(dir3, allow).rows, 'S03-visit-window-upstream-error')
  assert.deepEqual([mixed.failure_stage, mixed.external_fault, mixed.hard_failure], ['layout', true, false])
})

test('P90 取第 ⌈0.9n⌉ 个，不受浮点误差影响；中位数可以是 .5', () => {
  const latency = values => aggregate(values.map((ms, index) => ({ group: 'A', case_id: `C${index}`, retry_of: null, first_readable_ms: ms })))[0].first_readable_ms
  for (const n of [1, 2, 3, 9, 10, 11, 19, 20, 21, 30, 99, 100, 101, 1000]) {
    assert.equal(latency(Array.from({ length: n }, (_, index) => index + 1)).p90, Math.ceil((n * 9) / 10), `n=${n}`)
  }
  assert.equal(latency([5, 1, 3]).median, 3)
  assert.equal(latency([4, 1]).median, 2.5)
  assert.deepEqual(latency([5, null, 1]), { known: 2, median: 3, p90: 5, worst: 5 })
})

test('输入完整性：固定资料指纹、题型、请求类别、时钟起点、截图主题与脱敏检查项', t => {
  const mutated = (file, change) => {
    const dir = copyBatch(t)
    editJson(path.join(sample(dir, 'S01-visit-window'), file), change)
    return codes(checkBatch(dir, allow))
  }
  assert.ok(mutated('input.json', doc => { doc.question = `${doc.question}再加一个条件` }).includes('E_FIELD'), '改了题设就要重算 frozen_input_sha256')
  assert.ok(mutated('input.json', doc => { doc.case_type = 'S' }).includes('E_FIELD'), 'input 与 review 的题型要一致')
  assert.ok(mutated('events.json', doc => { doc.events[1].kind = 'answer' }).includes('E_FIELD'), '请求类别只能取规定的几种')
  assert.ok(mutated('events.json', doc => { doc.events.splice(1, 0, { seq: 99, t_ms: 0, type: 'send' }) }).includes('E_CLOCK'), 'send 全程只能有一个')
  assert.ok(mutated('screens/index.json', doc => { delete doc.checks.metadata_chunks }).includes('E_SCREEN'), '五项脱敏检查必须逐项写明')
  assert.ok(mutated('screens/index.json', doc => { doc.shots[0].theme = 'blue' }).includes('E_SCREEN'), '主题只能是 light 或 dark')
})

function runAndRefreshChecksums(dir) {
  const run = spawnSync(process.execPath, [script, 'checksums', dir], { encoding: 'utf8' })
  assert.equal(run.status, 0)
  writeFileSync(path.join(dir, 'checksums.sha256'), run.stdout)
}

/** 改动样本文件后重新生成 results.csv 与校验和，使断言只落在被测规则上。 */
function refreshDerived(dir) {
  const derived = spawnSync(process.execPath, [script, 'derive', dir, '--allow-synthetic'], { encoding: 'utf8' })
  assert.equal(derived.status, 0, derived.stderr)
  writeFileSync(path.join(dir, 'results.csv'), derived.stdout)
  runAndRefreshChecksums(dir)
}
