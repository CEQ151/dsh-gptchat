#!/usr/bin/env node
// Intelligent UI 证据批次的校验与重算。字段与口径见 docs/plans/p0/t02-evidence-format.md。
//
//   node scripts/evidence-batch.mjs derive   <batch-dir>  由各样本目录重算 results.csv 的内容
//   node scripts/evidence-batch.mjs check    <batch-dir>  校验结构、脱敏与校验和，并逐字段比对 results.csv
//   node scripts/evidence-batch.mjs aggregate <batch-dir>  按组 × 领域汇总计数与时延、费用统计
//   node scripts/evidence-batch.mjs checksums <batch-dir>  输出 checksums.sha256 的内容
//
// 虚构批（manifest.synthetic=true）必须加 --allow-synthetic，避免样例被当成评测结果。
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

/** 每百万 tokens 的人民币价格（单位：分），[空闲, 高峰]。与前端 usageBreakdown.ts 保持一致。 */
export const PRICE_TABLE = {
  'deepseek-flash': { hit: [2, 4], miss: [100, 200], output: [400, 800] },
  'deepseek-v4-pro': { hit: [15, 30], miss: [450, 900], output: [1350, 2700] },
}

/** 中国法定节假日（北京时间），来自国务院办公厅 2026、2027 年通知。 */
export const HOLIDAY_RANGES = [
  ['2026-01-01', '2026-01-03'], ['2026-02-15', '2026-02-23'], ['2026-04-04', '2026-04-06'],
  ['2026-05-01', '2026-05-05'], ['2026-06-19', '2026-06-21'], ['2026-09-25', '2026-09-27'],
  ['2026-10-01', '2026-10-07'], ['2027-01-01', '2027-01-03'], ['2027-02-05', '2027-02-13'],
  ['2027-04-03', '2027-04-05'], ['2027-05-01', '2027-05-05'], ['2027-06-09', '2027-06-09'],
  ['2027-09-15', '2027-09-15'], ['2027-10-01', '2027-10-07'],
]
const DAY_MS = 86_400_000
const HOLIDAYS = new Set(HOLIDAY_RANGES.flatMap(([start, end]) => {
  const days = []
  for (let day = Date.parse(`${start}T00:00:00Z`); day <= Date.parse(`${end}T00:00:00Z`); day += DAY_MS) {
    days.push(new Date(day).toISOString().slice(0, 10))
  }
  return days
}))

export const STAGES = ['request', 'selection', 'schema', 'runtime', 'layout', 'state', 'meaning', 'host', 'unknown']
export const BLOCKERS = [
  'key_label_lost', 'state_contradiction', 'hard_constraint_error',
  'fabricated_live_data', 'data_corruption', 'isolation_violation',
]
export const MODES = ['prototype', 'replay', 'live', 'live-replay', 'synthetic']
export const KINDS = ['main', 'tool_round', 'visual_phase', 'refine', 'search', 'title']
export const ENVIRONMENTS = ['360-dark', '360-light', '666-dark', '666-light']
export const THEMES = ['light', 'dark']
/** 每个样本都要逐项声明为 false 的脱敏检查项。 */
export const SCREEN_CHECKS = [
  'account_visible', 'sidebar_visible', 'url_bar_visible', 'real_conversation_visible', 'metadata_chunks',
]
const VERDICT = [true, false, null]
const COUNT = value => Number.isInteger(value) && value >= 0
export const COLUMNS = [
  'run_id', 'task_id', 'group', 'case_id', 'attempt', 'mode', 'build_sha', 'config_hash', 'model',
  'finish_reason', 'request_count', 'input_tokens', 'cache_hit_tokens', 'output_tokens',
  'first_readable_ms', 'first_interactive_ms', 'final_ms', 'cost_cny', 'cost_source', 'pricing_period',
  'coverage', 'readable', 'linked', 'hard_failure', 'failure_stage', 'external_fault', 'retry_of',
  'null_reasons', 'evidence_ref', 'reviewer',
]

/** 脱敏规则。命中时只报告规则编号与行号，绝不回显命中内容。 */
const SENSITIVE = [
  ['api_key', /\bsk-[A-Za-z0-9_-]{16,}/u],
  ['bearer', /\bBearer\s+[A-Za-z0-9._~+/=-]{16,}/u],
  ['auth_header', /(?:x-api-key|x-dsh-auth-token|authorization|cookie|set-cookie)"?\s*[:=]\s*"?[^\s"',}]{6,}/iu],
  ['secret_field', /(?:api[_-]?key|access[_-]?token|userToken|refresh[_-]?token|client[_-]?secret|password|passwd)"?\s*[:=]\s*"?[^\s"',}]{4,}/iu],
  ['private_key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/u],
  ['login_url', /https?:\/\/[^\s"'<>]+[?#&](?:token|auth|ticket|key|secret|sig|code)=[^\s"'<>]+/iu],
  ['local_query_url', /https?:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?\/[^\s"'<>]*\?[^\s"'<>]+/iu],
  ['home_path', /\/(?:Users|home)\/[A-Za-z0-9._-]+\//u],
  ['email', /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/u],
  // 两侧不能是十六进制字符：SHA-256 里也会出现 11 位数字串。可以带 +86 或 86 前缀。
  ['cn_phone', /(?<![0-9a-fA-F])(?:\+?86[- ]?)?1[3-9]\d{9}(?![0-9a-fA-F])/u],
]
const PNG_FORBIDDEN_CHUNKS = new Set(['tEXt', 'iTXt', 'zTXt', 'eXIf'])
/** 不按内容判断、直接跳过的图片与归档。其余文件开头 8 KiB 内有 NUL 字节即视为二进制。 */
const BINARY_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.pdf', '.woff', '.woff2', '.ttf', '.otf',
  '.tgz', '.tar', '.gz', '.zip', '.bundle',
])
const looksBinary = buffer => buffer.subarray(0, 8192).includes(0)

const sha256 = data => createHash('sha256').update(data).digest('hex')
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value)

export function walk(dir, base = dir, out = []) {
  for (const name of readdirSync(dir).sort()) {
    const full = path.join(dir, name)
    if (statSync(full).isDirectory()) walk(full, base, out)
    else out.push(path.relative(base, full).split(path.sep).join('/'))
  }
  return out
}

/** 高峰：北京时间周一至周五（不含法定节假日）9:00–12:00、14:00–18:00。周末含调休上班均为空闲。 */
export function pricingPeriod(epochMs) {
  if (!Number.isFinite(epochMs)) return 'unknown'
  const beijing = new Date(epochMs + 8 * 3_600_000)
  const weekday = beijing.getUTCDay()
  if (weekday === 0 || weekday === 6 || HOLIDAYS.has(beijing.toISOString().slice(0, 10))) return 'offPeak'
  const hour = beijing.getUTCHours()
  return (hour >= 9 && hour < 12) || (hour >= 14 && hour < 18) ? 'peak' : 'offPeak'
}

/** 解析 `YYYY-MM-DDTHH:mm:ss.sss+HH:MM`（毫秒精度，必须带时区偏移），返回 UTC 毫秒；格式或日期非法时返回 null。 */
export function parseWallTime(text) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})\.(\d{3})([+-])(\d{2}):(\d{2})$/u.exec(text ?? '')
  if (!match) return null
  const [year, month, day, hour, minute, second] = match.slice(1, 7).map(Number)
  const offsetMinutes = Number(match[9]) * 60 + Number(match[10])
  if (hour > 23 || minute > 59 || second > 59 || Number(match[10]) > 59 || offsetMinutes > 24 * 60) return null
  const local = Date.UTC(year, month - 1, day, hour, minute, second, Number(match[7]))
  if (new Date(local).getUTCMonth() !== month - 1) return null
  return local - (match[8] === '+' ? offsetMinutes : -offsetMinutes) * 60_000
}

/** 与宿主白名单（src/models.js）一致：这四个旧名称都会被转发为 deepseek-flash，上游按 flash 计费。 */
const FLASH_ALIASES = new Set(['deepseek-v4-flash', 'deepseek-v4-flash-vision-exp', 'deepseek-chat', 'deepseek-reasoner'])
const priceKey = model => {
  const id = String(model).toLowerCase()
  return FLASH_ALIASES.has(id) ? 'deepseek-flash' : id
}

/** 单次请求费用，单位 1e-8 元；用量或价目缺失时返回 null，用量全为零时返回 0n。时段取该请求的开始时刻。 */
export function requestCost(usage, model, startEpochMs) {
  const rates = PRICE_TABLE[priceKey(model)]
  if (!usage || !rates || !Number.isFinite(startEpochMs)) return null
  const pick = rate => rate[pricingPeriod(startEpochMs) === 'peak' ? 1 : 0]
  const hit = usage.cache_read_input_tokens ?? 0
  const miss = usage.input_tokens + (usage.cache_creation_input_tokens ?? 0)
  return BigInt(hit) * BigInt(pick(rates.hit))
    + BigInt(miss) * BigInt(pick(rates.miss))
    + BigInt(usage.output_tokens) * BigInt(pick(rates.output))
}

/** 1e-8 元 → 最短十进制字符串，不四舍五入。 */
export const decimal8 = amount => {
  const digits = String(amount).padStart(9, '0')
  return `${digits.slice(0, -8)}.${digits.slice(-8)}`.replace(/0+$/u, '').replace(/\.$/u, '')
}

/** 十进制字符串 → 1e-8 元整数；超过 8 位小数时返回 null。 */
export const parseDecimal8 = text => {
  const match = /^(\d+)(?:\.(\d{1,8}))?$/u.exec(text ?? '')
  return match ? BigInt(match[1]) * 100_000_000n + BigInt((match[2] ?? '').padEnd(8, '0') || '0') : null
}

/** 递增键、无空白的 JSON，用于 config_hash 与固定资料指纹。 */
export function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`
  if (isObject(value)) {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(',')}}`
  }
  return JSON.stringify(value) ?? 'null'
}

export function domainOf(caseId) {
  const known = { C: 'chemistry', B: 'biology', E: 'economics', T: 'travel', H: 'transfer', N: 'negative', R: 'regression', S: 'synthetic' }
  return known[/^[A-Z]+/u.exec(caseId)?.[0]] ?? 'unknown'
}

function parseCsv(text) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') { field += '"'; index += 1 } else if (char === '"') quoted = false
      else field += char
    } else if (char === '"') quoted = true
    else if (char === ',') { row.push(field); field = '' }
    else if (char === '\n') { row.push(field); rows.push(row); row = []; field = '' }
    else if (char !== '\r') field += char
  }
  if (field !== '' || row.length > 0) { row.push(field); rows.push(row) }
  return rows
}

export function rowsToCsv(rows) {
  const cell = value => {
    const text = value === null || value === undefined ? '' : String(value)
    return /[",\n\r]/u.test(text) ? `"${text.replaceAll('"', '""')}"` : text
  }
  return [COLUMNS.join(','), ...rows.map(row => COLUMNS.map(column => cell(row[column])).join(','))].join('\n') + '\n'
}

export function pngInfo(buffer) {
  if (buffer.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') return null
  const info = { width: null, forbidden: [] }
  for (let offset = 8; offset + 12 <= buffer.length;) {
    const length = buffer.readUInt32BE(offset)
    const type = buffer.toString('latin1', offset + 4, offset + 8)
    if (type === 'IHDR') info.width = buffer.readUInt32BE(offset + 8)
    if (PNG_FORBIDDEN_CHUNKS.has(type)) info.forbidden.push(type)
    if (type === 'IEND') break
    offset += length + 12
  }
  return info
}

export function scanSensitive(text) {
  const hits = []
  for (const [rule, pattern] of SENSITIVE) {
    const match = pattern.exec(text)
    if (match) hits.push({ rule, line: text.slice(0, match.index).split('\n').length })
  }
  return hits
}

/** 由单个样本目录的 input / events / review / screens 重算一行。返回 { row, errors }。 */
export function deriveSample(batchDir, manifest, group, caseId, attempt) {
  const synthetic = manifest.synthetic === true
  const ref = `${group}/${caseId}/${attempt}`
  const dir = path.join(batchDir, ref)
  const errors = []
  const fail = (code, message) => errors.push({ code, file: ref, message })
  const readJson = name => JSON.parse(readFileSync(path.join(dir, name), 'utf8'))
  const input = readJson('input.json')
  const events = readJson('events.json')
  const review = readJson('review.json')
  const screens = readJson('screens/index.json')
  const reasons = {}

  if (input.case_id !== caseId || input.group !== group || input.attempt !== attempt) fail('E_ID', 'input.json 的 group / case_id / attempt 与目录不一致')
  if (!MODES.includes(input.mode)) fail('E_FIELD', `mode 非法：${input.mode}`)
  if (!['I', 'S'].includes(input.case_type) || !['I', 'S'].includes(review.case_type)) fail('E_FIELD', 'case_type 只能是 I 或 S')
  else if (input.case_type !== review.case_type) fail('E_FIELD', 'input.json 与 review.json 的 case_type 不一致')
  if (input.frozen_input_sha256 !== sha256(canonicalJson({ question: input.question, materials: input.materials }))) {
    fail('E_FIELD', 'frozen_input_sha256 与 question、materials 的规范化 JSON 摘要不符')
  }
  if ((input.mode === 'synthetic') !== synthetic) fail('E_SYNTHETIC', 'synthetic 样本只能出现在虚构批，虚构批也只能含 synthetic 样本')
  for (const field of ['task_id', 'model']) {
    if (typeof input[field] !== 'string' || input[field] === '') fail('E_FIELD', `input.json 缺少 ${field}`)
  }
  if (synthetic ? input.build_sha !== 'synthetic' : !/^[0-9a-f]{40}$/u.test(input.build_sha ?? '')) {
    fail('E_FIELD', `虚构批的 build_sha 必须写 synthetic，真实批必须是 40 位提交号（实际：${input.build_sha}）`)
  }

  // 事件：时钟起点是 send，t_ms 为相对毫秒，按 seq 递增且单调不减。
  const list = Array.isArray(events.events) ? events.events : []
  if (list[0]?.type !== 'send' || list[0]?.t_ms !== 0) fail('E_CLOCK', '首个事件必须是 t_ms=0 的 send')
  if (list.length !== 1 && list.slice(1).some(event => event.type === 'send')) fail('E_CLOCK', 'send 全程只能有一个')
  let previousTime = -1
  let previousSeq = 0
  for (const event of list) {
    if (!Number.isInteger(event.t_ms) || event.t_ms < 0) fail('E_CLOCK', 't_ms 必须是非负整数毫秒')
    if (event.t_ms < previousTime || event.seq <= previousSeq) fail('E_CLOCK', '事件必须按 seq 递增、t_ms 单调不减')
    previousTime = event.t_ms
    previousSeq = event.seq
  }
  const ofType = type => list.filter(event => event.type === type)
  const mark = type => ofType(type)[0]?.t_ms ?? null
  const starts = ofType('request_start')
  const ends = new Map(ofType('request_end').map(event => [event.id, event]))
  // 标了 recovered 的 error（例如自动重试后成功）不参与失败判定。
  const errorsInEvents = ofType('error')
  const activeErrors = errorsInEvents.filter(event => event.recovered !== true)
  const startById = new Map(starts.map(event => [event.id, event]))
  if (startById.size !== starts.length) fail('E_FIELD', 'request_start 的 id 重复')
  for (const start of starts) {
    if (!KINDS.includes(start.kind)) fail('E_FIELD', `request_start ${start.id} 的 kind 非法：${start.kind}`)
  }
  for (const end of ends.values()) {
    const start = startById.get(end.id)
    if (!start) fail('E_FIELD', `request_end ${end.id} 没有对应的 request_start`)
    else if (end.kind !== start.kind) fail('E_FIELD', `request_end ${end.id} 的 kind 必须与 request_start 一致`)
  }
  for (const event of errorsInEvents) {
    if (!STAGES.includes(event.stage)) fail('E_FIELD', `error 事件 seq ${event.seq} 需要合法的 stage`)
    if (typeof event.external !== 'boolean') fail('E_FIELD', `error 事件 seq ${event.seq} 需要写明 external 是否为 true`)
  }
  // 外部故障只能出自服务或宿主，按每个事件自己的环节核对。
  for (const event of activeErrors.filter(item => item.external === true)) {
    if (!['request', 'host'].includes(event.stage)) fail('E_REVIEW', `外部故障只能记在 request 或 host 环节（error 事件 seq ${event.seq}）`)
  }
  const sendEpoch = parseWallTime(events.send_wall_time)
  if (!Number.isFinite(sendEpoch)) {
    fail('E_FIELD', 'send_wall_time 必须是 YYYY-MM-DDTHH:mm:ss.sss+HH:MM')
    return { row: null, errors } // 没有时钟起点就无法计价，后面的字段不再重算。
  }

  // 用量：任一请求缺用量则合计未知，记 null 并注明原因，不做部分求和。
  let hit = 0
  let miss = 0
  let output = 0
  let cost = 0n
  const periods = new Set()
  const missingUsage = []
  for (const start of starts) {
    const end = ends.get(start.id)
    const usage = end?.usage
    // input_tokens 与 output_tokens 必填；两个缓存字段可以省略，按 0 计。
    const valid = usage && COUNT(usage.input_tokens) && COUNT(usage.output_tokens)
      && [usage.cache_creation_input_tokens, usage.cache_read_input_tokens].every(count => count === undefined || COUNT(count))
    if (!valid) {
      if (usage) fail('E_FIELD', `请求 ${start.id} 的用量必须是非负整数，input_tokens 与 output_tokens 必填`)
      missingUsage.push(start.id)
      continue
    }
    hit += end.usage.cache_read_input_tokens ?? 0
    miss += end.usage.input_tokens + (end.usage.cache_creation_input_tokens ?? 0)
    output += end.usage.output_tokens
    const amount = requestCost(end.usage, input.model, sendEpoch + start.t_ms)
    if (amount === null) { reasons.cost_cny = `price_unavailable:${input.model}`; continue }
    cost += amount
    periods.add(pricingPeriod(sendEpoch + start.t_ms))
  }
  const usageMissing = missingUsage.length > 0
  if (usageMissing) {
    reasons.input_tokens = `usage_missing:${missingUsage.join(',')}`
    for (const field of ['cache_hit_tokens', 'output_tokens', 'cost_cny']) reasons[field] = reasons.input_tokens
  }
  if (starts.length === 0) reasons.cost_cny = 'no_request'
  const costKnown = reasons.cost_cny === undefined
  if (!costKnown) { reasons.cost_source = reasons.cost_cny; reasons.pricing_period = reasons.cost_cny }

  const main = ofType('request_end').filter(event => event.kind === 'main').at(-1)
  const finishReason = main?.finish_reason ?? null
  if (finishReason === null) reasons.finish_reason = `no_finish:${errorsInEvents.at(-1)?.class ?? 'none'}`
  for (const [field, type] of [['first_readable_ms', 'first_readable'], ['first_interactive_ms', 'first_interactive'], ['final_ms', 'final']]) {
    if (mark(type) === null) reasons[field] = `no_mark:${type}`
  }

  // 评阅：五个维度取自 review.json，并与事件、截图索引交叉核对。
  const checks = Object.fromEntries((review.checks ?? []).map(check => [check.id, check]))
  const environments = checks.readable?.environments ?? []
  if (checks.readable?.pass !== false || environments.length > 0) {
    const actual = environments.map(env => `${env.width}-${env.theme}`).sort()
    if (JSON.stringify(actual) !== JSON.stringify(ENVIRONMENTS)) fail('E_REVIEW', 'readable 需要恰好 360/666 × light/dark 四个环境')
  }
  const worst = environments.some(env => env.pass === false)
  if (environments.length > 0 && (checks.readable?.pass === true) === worst) fail('E_REVIEW', 'readable 应取四个环境的最差结果')
  if (typeof checks.readable?.pass !== 'boolean') fail('E_REVIEW', 'readable 必须是 true 或 false')
  if (typeof checks.coverage?.pass !== 'boolean') fail('E_REVIEW', 'coverage 必须是 true 或 false')
  for (const id of ['semantic', 'isolation']) {
    if (!VERDICT.includes(checks[id]?.pass)) fail('E_REVIEW', `${id} 必须是 true、false 或 null`)
  }

  const actions = ofType('action')
  const resets = ofType('reset')
  // 每条操作都必须明确写 matches_truth；缺字段不算匹配。
  const allMatch = [...actions, ...resets].every(event => event.matches_truth === true)
  const interactive = mark('first_interactive') !== null
  if (review.case_type === 'I') {
    if (checks.linked?.pass === true) {
      if (actions.length < 2 || !allMatch || resets.length === 0 || !interactive) {
        fail('E_REVIEW', 'linked=true 需要至少两次匹配真值的状态变化和一次复位')
      }
    } else if (checks.linked?.pass === false) {
      if (allMatch && interactive) fail('E_REVIEW', 'linked=false 需要有不匹配真值的操作记录，或没有交付可操作图')
    } else {
      fail('E_REVIEW', 'I 题的 linked 必须是 true 或 false')
    }
  } else if (checks.linked?.pass != null) {
    fail('E_REVIEW', '非 I 题的 linked 应为 null')
  }

  const blockers = review.blockers ?? []
  for (const blocker of blockers) {
    if (!BLOCKERS.includes(blocker.category) || !STAGES.includes(blocker.stage) || !blocker.evidence) {
      fail('E_REVIEW', '阻断项需要合法的 category、stage 与 evidence')
    }
  }
  const failing = new Set([
    ...(review.checks ?? []).filter(check => check.pass === false).map(check => check.stage),
    ...blockers.map(blocker => blocker.stage),
    ...activeErrors.map(event => event.stage),
  ])
  const failureStage = STAGES.find(stage => failing.has(stage)) ?? ''
  const externalFault = activeErrors.some(event => event.external === true)
  // 五个维度都没有失败、没有阻断项、没有未恢复的错误，才算干净；此时不应有失败环节，反之必须能定位到一个环节。
  const clean = ['coverage', 'readable', 'linked', 'semantic', 'isolation'].every(id => checks[id]?.pass !== false) && blockers.length === 0
  if (clean === (failureStage !== '')) fail('E_REVIEW', 'failure_stage 与各维度结果不一致')

  for (const shot of screens.shots ?? []) {
    const file = path.join(dir, 'screens', shot.file)
    let buffer
    try { buffer = readFileSync(file) } catch { fail('E_SCREEN', `截图缺失：${shot.file}`); continue }
    if (sha256(buffer) !== shot.sha256) fail('E_SCREEN', `截图摘要不符：${shot.file}`)
    const info = pngInfo(buffer)
    if (!info) { fail('E_SCREEN', `不是 PNG：${shot.file}`); continue }
    if (info.width !== shot.css_width * screens.device_scale_factor) fail('E_SCREEN', `截图宽度与声明不符：${shot.file}`)
    if (info.forbidden.length > 0) fail('E_SCREEN', `截图含文字或 EXIF 元数据块：${shot.file}`)
    if (shot.file !== `${shot.css_width}-${shot.theme}-${shot.state}.png`) fail('E_SCREEN', `截图命名应为 宽度-主题-状态.png：${shot.file}`)
    if (!THEMES.includes(shot.theme)) fail('E_SCREEN', `截图主题只能是 light 或 dark：${shot.file}`)
  }
  if ((screens.shots ?? []).length === 0 && checks.coverage?.pass !== false) fail('E_SCREEN', '已交付内容的样本至少需要一张截图')
  const registered = new Map((screens.shots ?? []).map(shot => [shot.file, shot]))
  const referenced = new Set()
  for (const event of list) {
    for (const file of event.shots ?? []) {
      referenced.add(file)
      if (!registered.has(file)) fail('E_SCREEN', `事件 seq ${event.seq} 引用了未登记的截图：${file}`)
      else if (registered.get(file).t_ms !== event.t_ms) fail('E_SCREEN', `截图 ${file} 的时刻与引用它的事件不一致`)
    }
  }
  for (const file of registered.keys()) {
    if (!referenced.has(file)) fail('E_SCREEN', `截图 ${file} 没有对应的状态事件`)
  }
  for (const shot of screens.shots ?? []) {
    if (shot.pixel_width !== undefined && shot.pixel_width !== shot.css_width * screens.device_scale_factor) {
      fail('E_SCREEN', `截图 ${shot.file} 的 pixel_width 与 css_width × device_scale_factor 不一致`)
    }
  }
  for (const env of environments) {
    if (!(screens.shots ?? []).some(shot => shot.css_width === env.width && shot.theme === env.theme)) {
      fail('E_SCREEN', `环境 ${env.width}-${env.theme} 没有对应截图`)
    }
  }
  for (const name of new Set([...SCREEN_CHECKS, ...Object.keys(screens.checks ?? {})])) {
    if (screens.checks?.[name] !== false) fail('E_SCREEN', `脱敏检查项 ${name} 必须明确写 false`)
  }

  const row = {
    run_id: manifest.run_id,
    task_id: input.task_id,
    group,
    case_id: caseId,
    attempt,
    mode: input.mode,
    build_sha: input.build_sha,
    config_hash: synthetic ? 'synthetic' : sha256(canonicalJson(manifest.config ?? {})),
    model: input.model,
    finish_reason: finishReason,
    request_count: starts.length,
    input_tokens: usageMissing ? null : miss,
    cache_hit_tokens: usageMissing ? null : hit,
    output_tokens: usageMissing ? null : output,
    first_readable_ms: mark('first_readable'),
    first_interactive_ms: mark('first_interactive'),
    final_ms: mark('final'),
    cost_cny: costKnown ? decimal8(cost) : null,
    cost_source: costKnown ? 'estimated_local' : null,
    pricing_period: costKnown ? [...periods].sort().join('+') : null,
    coverage: checks.coverage?.pass ?? null,
    readable: checks.readable?.pass ?? null,
    linked: checks.linked?.pass ?? null,
    hard_failure: blockers.length > 0,
    failure_stage: failureStage,
    external_fault: externalFault,
    retry_of: input.retry_of ?? null,
    null_reasons: null,
    evidence_ref: ref,
    reviewer: (review.reviewers ?? []).map(reviewer => reviewer.id).join('|'),
  }
  for (const field of ['finish_reason', 'input_tokens', 'cache_hit_tokens', 'output_tokens', 'first_readable_ms', 'first_interactive_ms', 'final_ms', 'cost_cny', 'cost_source', 'pricing_period']) {
    // 缺失值一律是 null 并带原因码；有值就没有原因码。两者不同时成立即为错误，不能记零。
    if ((row[field] === null) !== (reasons[field] !== undefined)) fail('E_NULL', `${field} 的空值与原因码不配套`)
  }
  if (Object.keys(reasons).length > 0) {
    // 按列名的码位顺序排序，不依赖运行环境的区域设置。
    row.null_reasons = Object.entries(reasons).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([field, code]) => `${field}=${code}`).join(';')
  }
  return { row, errors }
}

export function deriveBatch(batchDir, { allowSynthetic = false } = {}) {
  const manifest = JSON.parse(readFileSync(path.join(batchDir, 'manifest.json'), 'utf8'))
  const errors = []
  if (manifest.synthetic === true) {
    errors.push(manifest.synthetic === allowSynthetic
      ? { code: 'W_SYNTHETIC', file: 'manifest.json', message: '虚构样例批：以下数字只演示口径，没有评测含义' }
      : { code: 'E_SYNTHETIC', file: 'manifest.json', message: '这是虚构样例批，只能加 --allow-synthetic 做格式演练，不得计分' })
  }
  if (!/^[0-9a-f]{40}$/u.test(manifest.baseline?.root_sha ?? '')) {
    errors.push({ code: 'E_FIELD', file: 'manifest.json', message: 'baseline.root_sha 必须是 40 位提交号' })
  }
  const rows = []
  for (const group of readdirSync(batchDir).sort()) {
    const groupDir = path.join(batchDir, group)
    if (!statSync(groupDir).isDirectory() || !/^[A-Z0-9]+$/u.test(group)) continue
    for (const caseId of readdirSync(groupDir).sort()) {
      const attempts = readdirSync(path.join(groupDir, caseId)).sort((a, b) => Number(a) - Number(b))
      for (const name of attempts) {
        const attempt = Number(name)
        if (!/^[1-9]\d*$/u.test(name)) { errors.push({ code: 'E_FIELD', file: `${group}/${caseId}/${name}`, message: 'attempt 目录必须是正整数' }); continue }
        let derived = { row: null, errors: [] }
        try { derived = deriveSample(batchDir, manifest, group, caseId, attempt) } catch (error) {
          derived.errors.push({ code: 'E_SCHEMA', file: `${group}/${caseId}/${attempt}`, message: `样本文件缺失或不是合法 JSON：${error.message}` })
        }
        errors.push(...derived.errors)
        if (derived.errors.length === 0) rows.push(derived.row)
      }
    }
  }
  for (const row of rows.filter(item => item.retry_of !== null)) {
    if (!rows.some(other => other.group === row.group && other.case_id === row.case_id && other.attempt === row.retry_of && other.retry_of === null)) {
      errors.push({ code: 'E_FIELD', file: row.evidence_ref, message: `retry_of=${row.retry_of} 没有指向首次结果行` })
    }
  }
  return { manifest, rows, errors }
}

function checkChecksums(batchDir, files, errors) {
  let listed
  try {
    listed = new Map(readFileSync(path.join(batchDir, 'checksums.sha256'), 'utf8').split('\n').filter(Boolean)
      .map(line => [line.slice(66), line.slice(0, 64)]))
  } catch {
    errors.push({ code: 'E_CHECKSUM', file: 'checksums.sha256', message: '缺少 checksums.sha256' })
    return
  }
  for (const relative of files) {
    if (relative === 'checksums.sha256') continue
    if (!listed.has(relative)) { errors.push({ code: 'E_CHECKSUM', file: relative, message: '未列入 checksums.sha256' }); continue }
    if (sha256(readFileSync(path.join(batchDir, relative))) !== listed.get(relative)) {
      errors.push({ code: 'E_CHECKSUM', file: relative, message: '与 checksums.sha256 不符' })
    }
    listed.delete(relative)
  }
  for (const stale of listed.keys()) errors.push({ code: 'E_CHECKSUM', file: stale, message: 'checksums.sha256 列出的文件不存在' })
}

/** 脱敏扫描覆盖批次内所有文本文件，不限于固定扩展名：脚本、页面、无扩展名的笔记都要扫到。 */
function checkDeidentification(batchDir, files, errors) {
  for (const relative of files) {
    const full = path.join(batchDir, relative)
    if (relative.endsWith('.png')) {
      const info = pngInfo(readFileSync(full))
      if (!info) errors.push({ code: 'E_SCREEN', file: relative, message: '不是 PNG' })
      else if (info.forbidden.length > 0) errors.push({ code: 'E_SCREEN', file: relative, message: 'PNG 含文字或 EXIF 元数据块' })
      continue
    }
    if (BINARY_EXTENSIONS.has(path.extname(relative).toLowerCase())) continue
    const buffer = readFileSync(full)
    if (looksBinary(buffer)) continue
    for (const hit of scanSensitive(buffer.toString('utf8'))) {
      errors.push({ code: 'E_SENSITIVE', file: relative, message: `疑似敏感信息（规则 ${hit.rule}，第 ${hit.line} 行）；内容不回显` })
    }
  }
}

export function checkBatch(batchDir, options = {}) {
  const { manifest, rows, errors } = deriveBatch(batchDir, options)
  const files = walk(batchDir)
  checkDeidentification(batchDir, files, errors)
  checkChecksums(batchDir, files, errors)
  let recorded
  try { recorded = parseCsv(readFileSync(path.join(batchDir, 'results.csv'), 'utf8')) } catch {
    errors.push({ code: 'E_CSV', file: 'results.csv', message: '缺少 results.csv' })
  }
  if (recorded && recorded[0]?.join(',') !== COLUMNS.join(',')) {
    errors.push({ code: 'E_CSV', file: 'results.csv', message: '表头与字段清单不一致' })
    recorded = undefined
  }
  if (recorded) {
    const expected = rows.map(row => COLUMNS.map(column => row[column]))
    for (let index = 1; index < recorded.length; index += 1) {
      if (!expected[index - 1]) { errors.push({ code: 'E_CSV', file: `results.csv:${index + 1}`, message: '多出一行' }); continue }
      if (recorded[index].length !== COLUMNS.length) {
        errors.push({ code: 'E_CSV', file: `results.csv:${index + 1}`, message: `列数应为 ${COLUMNS.length}，实际 ${recorded[index].length}` })
        continue
      }
      recorded[index].forEach((cell, column) => {
        const wanted = String(expected[index - 1][column] ?? '')
        if (cell !== wanted) {
          errors.push({ code: 'E_DERIVE', file: `results.csv:${index + 1}`, message: `${COLUMNS[column]} 记录为「${cell}」，重算为「${wanted}」` })
        }
      })
    }
    for (let index = recorded.length; index <= expected.length; index += 1) {
      errors.push({ code: 'E_CSV', file: `results.csv:${index + 1}`, message: '缺少重算出的一行' })
    }
  }
  return { manifest, rows, errors, hard: errors.filter(error => error.code.startsWith('E_')) }
}

function stats(values) {
  const sorted = values.filter(value => value !== null).sort((a, b) => a - b)
  if (sorted.length === 0) return { known: 0, median: null, p90: null, worst: null }
  const middle = Math.floor(sorted.length / 2)
  return {
    known: sorted.length,
    median: sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2,
    p90: sorted[Math.ceil((sorted.length * 9) / 10) - 1], // 第 ⌈0.9n⌉ 个；用整数乘法，避免 0.9 * n 的浮点误差
    worst: sorted.at(-1),
  }
}

const passCount = (subset, field) => [subset.filter(row => row[field] === true).length, subset.length]
const interactive = subset => subset.filter(row => row.linked !== null)

/** 第 7 节口径：首次结果进入分母，重试行不重复计数；另报剔除外部故障的敏感性结果。 */
export function aggregate(rows) {
  const groups = new Map()
  for (const row of rows.filter(item => item.retry_of === null)) {
    const key = `${row.group}/${domainOf(row.case_id)}`
    groups.set(key, [...(groups.get(key) ?? []), row])
  }
  return [...groups].map(([key, members]) => {
    const kept = members.filter(row => !row.external_fault)
    const amounts = members.flatMap(row => { const amount = parseDecimal8(row.cost_cny); return amount === null ? [] : [amount] })
    const stages = [...new Set(members.map(row => row.failure_stage).filter(Boolean))]
    return {
      key,
      n: members.length,
      external_faults: members.length - kept.length,
      coverage: passCount(members, 'coverage'),
      readable: passCount(members, 'readable'),
      linked: passCount(interactive(members), 'linked'),
      sensitivity: {
        coverage: passCount(kept, 'coverage'),
        readable: passCount(kept, 'readable'),
        linked: passCount(interactive(kept), 'linked'),
      },
      hard_failures: members.filter(row => row.hard_failure).map(row => `${row.case_id}/${row.attempt}`),
      stages: Object.fromEntries(stages.map(stage => [stage, members.filter(row => row.failure_stage === stage).length])),
      first_readable_ms: stats(members.map(row => row.first_readable_ms)),
      first_interactive_ms: stats(members.map(row => row.first_interactive_ms)),
      final_ms: stats(members.map(row => row.final_ms)),
      cost: {
        known: amounts.length,
        missing: members.length - amounts.length,
        total_cny: amounts.length ? decimal8(amounts.reduce((sum, amount) => sum + amount, 0n)) : null,
      },
    }
  })
}

const rate = ([pass, total]) => total === 0 ? '—' : `${pass}/${total}`
const formatStats = ({ known, median, p90, worst }) => known === 0 ? '无已知值' : `${known} 条已知，中位 ${median}，P90 ${p90}，最差 ${worst}`

function printAggregate(table) {
  for (const cell of table) {
    console.log(`${cell.key}：n=${cell.n}，外部故障 ${cell.external_faults}`)
    console.log(`  全样本     覆盖 ${rate(cell.coverage)}，可读 ${rate(cell.readable)}，联动 ${rate(cell.linked)}`)
    console.log(`  剔除外部后 覆盖 ${rate(cell.sensitivity.coverage)}，可读 ${rate(cell.sensitivity.readable)}，联动 ${rate(cell.sensitivity.linked)}`)
    console.log(`  首个可读 ${formatStats(cell.first_readable_ms)} ms`)
    console.log(`  首个可操作 ${formatStats(cell.first_interactive_ms)} ms`)
    console.log(`  最终稳定 ${formatStats(cell.final_ms)} ms`)
    console.log(`  费用 ${cell.cost.known} 条已知、${cell.cost.missing} 条缺失，合计 ${cell.cost.total_cny ?? '—'} 元（本地估算口径）`)
    console.log(`  硬阻断 ${cell.hard_failures.length ? cell.hard_failures.join('、') : '无'}；失败环节 ${JSON.stringify(cell.stages)}`)
  }
  console.log('\n是否达到第 7.2 节放行线由协调人按批次判定；工具只给出计数与统计。')
}

async function main(argv) {
  const [command, dir, ...flags] = argv
  if (!['derive', 'check', 'aggregate', 'checksums'].includes(command) || !statSync(dir ?? '', { throwIfNoEntry: false })?.isDirectory()) {
    console.error('用法：evidence-batch.mjs <derive|check|aggregate|checksums> <batch-dir> [--allow-synthetic] [--json]')
    return 2
  }
  if (command === 'checksums') {
    const files = walk(dir).filter(file => file !== 'checksums.sha256')
    process.stdout.write(files.map(file => `${sha256(readFileSync(path.join(dir, file)))}  ${file}\n`).join(''))
    return 0
  }
  const options = { allowSynthetic: flags.includes('--allow-synthetic') }
  // derive 用来生成 results.csv，所以不检查 results.csv 与校验和是否已经存在。
  const { manifest, rows, errors } = command === 'derive' ? deriveBatch(dir, options) : checkBatch(dir, options)
  const hard = errors.filter(error => error.code.startsWith('E_'))
  for (const warning of errors) if (!warning.code.startsWith('E_')) console.error(`${warning.code}  ${warning.file}：${warning.message}`)
  if (hard.length > 0) {
    for (const error of hard) console.error(`${error.code}  ${error.file}：${error.message}`)
    console.error(`\n${hard.length} 项未通过。`)
    return 1
  }
  if (command === 'derive') { process.stdout.write(rowsToCsv(rows)); return 0 }
  const table = aggregate(rows)
  if (command === 'aggregate') {
    if (flags.includes('--json')) console.log(JSON.stringify(table, null, 2))
    else printAggregate(table)
  } else {
    console.log(`check 通过：${rows.length} 行与重算结果逐字段一致。`)
  }
  return 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  process.exit(await main(process.argv.slice(2)))
}
