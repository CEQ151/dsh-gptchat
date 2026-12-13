import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { BASELINE, BANK_ID, BANK_VERSION, LEGACY_CHECKS, REGRESSION_IDS, SCORED_PUBLIC_IDS, gradingView, modelView, publicCases } from './cases.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const SEALED_CATEGORIES = [
  { id: 'H1', category: '音乐节奏' },
  { id: 'H2', category: '语法结构' },
  { id: 'H3', category: '历史时序' },
  { id: 'H4', category: '项目排程' },
]

export function buildModelPacket() {
  return {
    bank: BANK_ID,
    version: BANK_VERSION,
    baseline: BASELINE,
    doNotCopyIntoProduct: true,
    usage: '只含题干和题设。不要写入系统提示词或绘图说明，也不要把它当作评分标准。',
    cases: publicCases.map(modelView),
  }
}

export function buildPublicPacket() {
  return {
    bank: BANK_ID,
    version: BANK_VERSION,
    baseline: BASELINE,
    doNotCopyIntoProduct: true,
    usage: '含评分列。模型实验只发送 model-packet.json。',
    cases: publicCases.map(gradingView),
    legacyChecks: LEGACY_CHECKS,
  }
}

function lined(value) {
  return JSON.stringify(value, null, 2) + '\n'
}

function findCase(id) {
  return publicCases.find((item) => item.id === id)
}

function renderT6(item) {
  const lines = [
    '| 到站 | 提前分钟 | 可行 | 比要求多 | 比要求少 | 来源 |',
    '|---|---:|---|---:|---:|---|',
  ]
  for (const probe of item.probes) {
    const row = probe.expect
    lines.push(`| ${row.arrival} | ${row.early} | ${row.feasible ? '可行' : '不可行'} | ${row.margin} | ${row.shortfall} | ${row.sourceId} |`)
  }
  return lines.join('\n')
}

function renderB4(item) {
  const lines = [
    '| 编号 | 供氧 | 膜 | 底物 | 电子传递 | 梯度 | 氧化磷酸化 | 底物水平 | 途径 | 示意标记 | 电子传递原因 |',
    '|---|---|---|---|---|---|---|---|---|---:|---|',
  ]
  for (const probe of item.probes) {
    const row = probe.expect
    lines.push([
      row.id,
      row.oxygenLabel,
      row.membraneLabel,
      row.substrateLabel,
      row.etcLabel,
      row.gradientLabel,
      row.oxphosLabel,
      row.slpLabel,
      row.route,
      row.marker,
      row.etcReasons.join('、') || '无',
    ].map((cell) => String(cell).replaceAll('|', '/')).join(' | ').replace(/^/, '| ').replace(/$/, ' |'))
  }
  return lines.join('\n')
}

function renderCase(item) {
  const parts = [
    `## ${item.id} ${item.domainLabel} / ${item.interaction} / ${item.task}`,
    '',
    '### 题干',
    '',
    item.stem,
    '',
    '### 题设',
    '',
    '```json',
    JSON.stringify(item.materials, null, 2),
    '```',
    '',
    '### 必答关系',
    '',
    ...item.relations.map((line) => '- ' + line),
    '',
    '### 操作序列与预期',
    '',
    '```json',
    JSON.stringify(item.operations, null, 2),
    '```',
  ]
  if (item.probes.length > item.operations.length) {
    parts.push('', '### 全部可复算探针', '', '```json', JSON.stringify(item.probes, null, 2), '```')
  }
  parts.push(
    '',
    '### 容差与等价表达',
    '',
    item.tolerance,
    '',
    ...item.equivalents.map((line) => '- ' + line),
    '',
    '### 失败标准',
    '',
    ...item.failures.map((line) => '- ' + line),
    '',
    '### 硬失败',
    '',
    ...item.hardFailures.map((line) => '- ' + line),
    '',
  )
  return parts.join('\n')
}

export function renderBank() {
  const t6 = findCase('T6')
  const b4 = findCase('B4')
  return [
    '# GPTChat 3.0.0 Intelligent UI 冻结题库',
    '',
    `基线 \`${BASELINE}\`。本文件由 \`data/freeze.mjs\` 生成，评分数字以 \`data/cases.mjs\` 和 \`data/score.mjs\` 的复算结果为准。`,
    '',
    '模型只看 `data/model-packet.json` 里的题干和题设。预期、容差、等价写法和失败标准都在评分侧。H1–H4 不在本文件中。',
    '',
    '交互标记沿用计划：S 表示静态图足够，I 表示读者要改变条件，N 是否例，R 是不计入跨学科得分的数理回归。',
    '',
    '## T6 到站边界',
    '',
    '发车 10:40，规则是提前至少 10 分钟，因此最晚可行到站是 10:30。10:30 可行，10:31 不可行。',
    '',
    renderT6(t6),
    '',
    '## B4 定性模型真值表',
    '',
    'Q-RESP-1 共 27 行，排序依次是供氧、膜、底物，档位从低到高。示意标记等于 7 乘以梯度档。标记为 0 是定义为零，不是资料缺失。',
    '',
    renderB4(b4),
    '',
    ...publicCases.map((item) => renderCase(item)),
    '## 沿用的旧回放',
    '',
    '这三项不另占回归编号。T01 没有运行它们，状态保持未运行。',
    '',
    '```json',
    JSON.stringify(LEGACY_CHECKS, null, 2),
    '```',
    '',
  ].join('\n')
}

export function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

export function fileDigest(path) {
  const bytes = readFileSync(path)
  return { bytes: bytes.length, sha256: sha256(bytes) }
}

function writeText(path, text) {
  writeFileSync(path, text)
  return fileDigest(path)
}

export function buildManifest(digests, sealed) {
  return {
    bank: BANK_ID,
    version: BANK_VERSION,
    baseline: BASELINE,
    frozenOn: '2026-12-13',
    timezone: 'Asia/Shanghai',
    counts: {
      scored: SCORED_PUBLIC_IDS.length + sealed.length,
      publicScored: SCORED_PUBLIC_IDS.length,
      sealed: sealed.length,
      regression: REGRESSION_IDS.length,
    },
    publicIds: SCORED_PUBLIC_IDS,
    regressionIds: REGRESSION_IDS,
    sealed,
    files: digests,
    scoringExcludedFromModelPacket: ['relations', 'operations', 'probes', 'tolerance', 'equivalents', 'failures', 'hardFailures', 'graderOnly', 'legacyChecks'],
  }
}

export function sealedDirFromEnv() {
  const value = process.env.T01_SEALED_DIR
  if (!value) return null
  if (!value.startsWith('/') || value.includes('\n')) throw new Error('T01_SEALED_DIR 必须是绝对路径')
  return value
}

export function main() {
  const sealedDir = sealedDirFromEnv()
  if (!sealedDir) throw new Error('冻结隐藏题摘要需要环境变量 T01_SEALED_DIR。不要把该路径写入仓库。')
  const dataDir = here
  const root = dirname(dataDir)
  const modelPath = join(dataDir, 'model-packet.json')
  const publicPath = join(dataDir, 'public-cases.json')
  const bankPath = join(root, 'bank.md')
  const digests = {
    'data/model-packet.json': writeText(modelPath, lined(buildModelPacket())),
    'data/public-cases.json': writeText(publicPath, lined(buildPublicPacket())),
    'bank.md': writeText(bankPath, renderBank()),
  }
  const sealed = SEALED_CATEGORIES.map((item) => {
    const digest = fileDigest(join(sealedDir, item.id + '.json'))
    return { ...item, interaction: 'I', ...digest }
  })
  const manifestPath = join(dataDir, 'manifest.json')
  writeText(manifestPath, lined(buildManifest(digests, sealed)))
  return { digests, sealed }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const result = main()
  console.log(JSON.stringify(result, null, 2))
}
