import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { collectPrimitives, publicCases, REGRESSION_IDS, SCORED_PUBLIC_IDS } from '../docs/eval/intelligent-ui-t01/data/cases.mjs'
import { buildModelPacket, buildPublicPacket, fileDigest, renderBank, sealedDirFromEnv } from '../docs/eval/intelligent-ui-t01/data/freeze.mjs'
import {
  enumerateB4,
  enumerateC6,
  enumerateT3,
  enumerateT6,
  evaluateB2,
  evaluateB4,
  evaluateB6,
  evaluateC3,
  evaluateC6,
  evaluateE3,
  evaluateE5,
  evaluateE6,
  evaluateT3,
  evaluateT4,
  evaluateT5,
  evaluateT6,
  r04Extrema,
  SLIDER_READOUTS,
} from '../docs/eval/intelligent-ui-t01/data/score.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dataDir = join(root, 'docs/eval/intelligent-ui-t01/data')
const bankRoot = join(root, 'docs/eval/intelligent-ui-t01')

function text(path) {
  return readFileSync(path, 'utf8')
}

function repoSources() {
  if (existsSync(join(root, '.git'))) {
    return execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' })
      .split('\0').filter(Boolean).map(name => join(root, name))
      .filter(path => existsSync(path) && statSync(path).isFile())
  }
  const files = []
  for (const name of readdirSync(root, { recursive: true })) {
    const path = join(root, name)
    if (statSync(path).isFile()) files.push(path)
  }
  return files
}

test('T6 边界按闭区间复算', () => {
  const rows = Object.fromEntries(enumerateT6().map((row) => [row.arrival, row]))
  assert.equal(rows['10:29'].feasible, true)
  assert.equal(rows['10:29'].early, 11)
  assert.equal(rows['10:29'].margin, 1)
  assert.equal(rows['10:29'].shortfall, 0)
  assert.equal(rows['10:30'].feasible, true)
  assert.equal(rows['10:30'].early, 10)
  assert.equal(rows['10:30'].margin, 0)
  assert.equal(rows['10:31'].feasible, false)
  assert.equal(rows['10:31'].early, 9)
  assert.equal(rows['10:31'].shortfall, 1)
  assert.equal(rows['10:20'].margin, 10)
  assert.equal(rows['10:40'].shortfall, 10)
  assert.equal(new Set(enumerateT6().map((row) => row.sourceId)).size, 1)
  assert.equal(rows['10:30'].sourceId, 'T6-SCHED-1')
  const direct = evaluateT6(10 * 60 + 30)
  assert.equal(direct.feasible, true)
  assert.throws(() => evaluateT6(10 * 60 + 41))
})

test('B4 二十七格与不变式', () => {
  const rows = enumerateB4()
  assert.equal(rows.length, 27)
  assert.equal(new Set(rows.map((row) => row.id)).size, 27)
  for (const row of rows) {
    assert.equal(row.oxphos, row.gradient)
    assert.equal(row.marker, 7 * row.gradient)
    assert.equal(row.slp, row.substrate)
    assert.notEqual(row.route, '仅氧化磷酸化')
    if (row.substrate === 0) assert.equal(row.oxphos, 0)
    if (row.oxygen === 0 || row.substrate === 0) assert.equal(row.etc, 0)
    if (row.oxygen === 2 && row.substrate === 2) assert.equal(row.etc, 2)
    if (row.etc === 0 || row.membrane === 0) assert.equal(row.gradient, 0)
    else assert.equal(row.gradient, Math.min(row.etc, row.membrane))
    assert.equal(row.marker === 0, row.gradient === 0)
  }
  const full = evaluateB4(2, 2, 2)
  assert.equal(full.etcLabel, '开通')
  assert.equal(full.gradientLabel, '可维持')
  assert.equal(full.route, '底物水平与氧化磷酸化')
  assert.equal(full.marker, 14)
  const anoxic = evaluateB4(0, 2, 2)
  assert.equal(anoxic.etcLabel, '停')
  assert.equal(anoxic.slpLabel, '开通')
  assert.equal(anoxic.route, '仅底物水平')
  assert.equal(anoxic.marker, 0)
  const uncoupled = evaluateB4(2, 0, 2)
  assert.equal(uncoupled.etcLabel, '开通')
  assert.equal(uncoupled.oxphosLabel, '停')
  assert.equal(uncoupled.uncoupled, true)
  assert.equal(uncoupled.marker, 0)
  const limited = evaluateB4(1, 1, 1)
  assert.equal(limited.etcLabel, '受限')
  assert.equal(limited.gradientLabel, '弱')
  assert.equal(limited.marker, 7)
  assert.deepEqual(limited.etcReasons, ['底物有限', '供氧有限'])
})

test('其余公开题的抽样真值', () => {
  assert.equal(evaluateC3(500).concentrationMolPerL, '0.20')
  assert.equal(evaluateC3(1000).concentrationMolPerL, '0.10')
  assert.equal(evaluateC3(2000).concentrationMolPerL, '0.05')
  assert.equal(evaluateC3(500).amountMol, '0.10')
  assert.deepEqual(enumerateC6().map((row) => row.produced), [1, 2, 1, 3])
  assert.deepEqual(enumerateC6().map((row) => row.remainA), [2, 0, 6, 2])
  assert.ok(enumerateC6().every((row) => row.remainA >= 0 && row.remainB >= 0))
  assert.equal(evaluateC6(8, 3).limiting, 'B')
  assert.equal(evaluateB2().releasedCarbon, 6)
  assert.equal(evaluateB2().atomTracking, false)
  assert.deepEqual(evaluateE3(19), { quantity: 19, profit: -5, mark: '亏损', currency: '元' })
  assert.equal(evaluateE3(20).mark, '盈亏平衡')
  assert.equal(evaluateE3(21).profit, 5)
  assert.deepEqual(evaluateE5(2024).rows.map((row) => row.fixed), [75, 90, 60])
  assert.deepEqual(evaluateE5(2022).rows.map((row) => row.nominal), [50, 72, 60])
  assert.equal(evaluateE6(4, 3).remain, 0)
  assert.equal(evaluateE6(5, 3).over, 10)
  assert.equal(evaluateE6(5, 3).recommend, false)
  assert.equal(evaluateE6(3, 3).remain, 10)
  assert.equal(evaluateT3(2, 1).total, 460)
  assert.equal(evaluateT3(2, 1).perPerson, 230)
  assert.equal(evaluateT3(2, 3).lodging, 900)
  assert.equal(enumerateT3().length, 6)
  assert.deepEqual(evaluateT5('time').optima, ['甲', '丙'])
  assert.deepEqual(evaluateT5('cost').optima, ['乙', '丁'])
  assert.deepEqual(evaluateT5('walk').optima, ['丁'])
  const rainy = evaluateT4('雨', ['步行', '公交', '轮渡'])
  assert.equal(rainy.find((row) => row.id === '市博物馆').status, '可行')
  assert.ok(rainy.filter((row) => row.id !== '市博物馆').every((row) => row.status === '不可行'))
  const walk = evaluateT4('晴', ['步行'])
  assert.equal(walk.find((row) => row.id === '旧灯塔').status, '未知')
  assert.equal(walk.find((row) => row.id === '石窟').status, '不可行')
  const animals = evaluateB6(['林地'], ['浆果'])
  assert.equal(animals.find((row) => row.id === '灰獾').status, '未知')
  assert.equal(animals.find((row) => row.id === '白鹳').status, '未知')
  assert.equal(animals.find((row) => row.id === '石兔').status, '满足')
  const extrema = r04Extrema()
  assert.deepEqual(extrema.map((row) => row.kind), ['极小', '极大', '极小', '极大'])
  assert.ok(extrema.every((row, index) => index === 0 || row.x > extrema[index - 1].x))
  assert.deepEqual(SLIDER_READOUTS.map((row) => row.field), ['0.00', '0.50', '1.00'])
})

test('编号、操作和模型包边界', () => {
  assert.equal(SCORED_PUBLIC_IDS.length, 28)
  assert.equal(REGRESSION_IDS.length, 4)
  assert.deepEqual(REGRESSION_IDS, ['R01', 'R02', 'R03', 'R04'])
  const ids = publicCases.map((item) => item.id)
  assert.equal(new Set(ids).size, ids.length)
  const interactive = publicCases.filter((item) => item.interaction === 'I')
  assert.equal(interactive.length, 16)
  for (const item of interactive) {
    assert.deepEqual(item.operations.map((step) => step.step), ['initial', 'change-1', 'change-2', 'reset'])
    assert.deepEqual(item.operations[0].input, item.operations[3].input)
    assert.deepEqual(item.operations[0].expect, item.operations[3].expect)
    assert.notDeepEqual(item.operations[0].input, item.operations[1].input)
    assert.notDeepEqual(item.operations[1].input, item.operations[2].input)
  }
  const gaps = []
  for (const item of publicCases) {
    assert.ok(item.relations.length > 0)
    assert.ok(item.failures.length > 0)
    assert.ok(item.hardFailures.length > 0)
    assert.equal(typeof item.tolerance, 'string')
    if (item.stemCoversMaterials === false) continue
    const missing = collectPrimitives(item.materials).filter((value) => !item.stem.includes(String(value)))
    if (missing.length > 0) gaps.push(item.id + ': ' + missing.join('、'))
  }
  assert.deepEqual(gaps, [])
  const packet = buildModelPacket()
  const forbidden = ['relations', 'operations', 'probes', 'tolerance', 'equivalents', 'failures', 'hardFailures', 'graderOnly', 'expect']
  assert.equal(JSON.stringify(packet.cases).includes('"expect"'), false)
  for (const item of packet.cases) {
    for (const key of forbidden) assert.equal(Object.hasOwn(item, key), false)
  }
  assert.equal(packet.cases.length, 32)
})

test('冻结文件与清单摘要一致', () => {
  const model = text(join(dataDir, 'model-packet.json'))
  const published = text(join(dataDir, 'public-cases.json'))
  const bank = text(join(bankRoot, 'bank.md'))
  const manifest = JSON.parse(text(join(dataDir, 'manifest.json')))
  assert.equal(model, JSON.stringify(buildModelPacket(), null, 2) + '\n')
  assert.equal(published, JSON.stringify(buildPublicPacket(), null, 2) + '\n')
  assert.equal(bank, renderBank())
  assert.equal(manifest.baseline, '003303ab3c63ceb9e005e3e7526e32fe7db7468a')
  assert.equal(manifest.counts.scored, 32)
  assert.equal(manifest.counts.publicScored, 28)
  assert.equal(manifest.counts.sealed, 4)
  assert.equal(manifest.counts.regression, 4)
  for (const [name, digest] of Object.entries(manifest.files)) {
    const actual = fileDigest(join(bankRoot, name))
    assert.deepEqual(actual, digest)
  }
  assert.equal(bank.includes('10:30'), true)
  assert.equal(bank.includes('| O2M2S2 |'), true)
  assert.equal(published.includes('T6-SCHED-1'), true)
  assert.equal(model.includes('硬失败'), false)
})

test('仓库不记录隐藏题目录', () => {
  const sealed = sealedDirFromEnv()
  for (const file of repoSources()) {
    const source = text(file)
    assert.ok(!/T01_SEALED_DIR\s*=\s*["']?\//.test(source), file)
    if (sealed) assert.ok(!source.includes(basename(sealed)), file)
  }
})

test('隐藏题摘要可复核且不在仓库内', async (t) => {
  const manifest = JSON.parse(text(join(dataDir, 'manifest.json')))
  assert.deepEqual(manifest.sealed.map((item) => item.id), ['H1', 'H2', 'H3', 'H4'])
  for (const item of manifest.sealed) {
    assert.match(item.sha256, /^[0-9a-f]{64}$/)
    assert.equal(item.interaction, 'I')
    assert.equal(item.category.length > 0, true)
  }
  const repoFiles = repoSources()
  const sealedDir = sealedDirFromEnv()
  if (!sealedDir || !existsSync(sealedDir)) {
    t.skip('未设置 T01_SEALED_DIR，只核过清单格式')
    return
  }
  const score = await import(pathToFileURL(join(sealedDir, 'recompute-hidden.mjs')).href)
  for (const item of manifest.sealed) {
    const path = join(sealedDir, item.id + '.json')
    const raw = readFileSync(path)
    assert.equal(createHash('sha256').update(raw).digest('hex'), item.sha256)
    assert.equal(raw.length, item.bytes)
    const body = JSON.parse(raw.toString('utf8'))
    assert.equal(repoFiles.some((file) => text(file).includes(body.leakCanary)), false)
    assert.deepEqual(body.operations.map((step) => step.step), ['initial', 'change-1', 'change-2', 'reset'])
    for (const step of body.operations) {
      assert.deepEqual(step.expect, score.evaluateHidden(item.id, step.input))
    }
    const missing = collectPrimitives(body.materials).filter((value) => !body.stem.includes(String(value)))
    assert.deepEqual(missing, [], item.id)
  }
})

test('R03 的操作和探针均包含根、分支及叶节点', () => {
  const tree = publicCases.find(item => item.id === 'R03')
  const { branches, leavesPerBranch } = tree.materials
  const count = 1 + branches.length * (1 + leavesPerBranch)
  assert.equal(count, 17)
  assert.ok(tree.stem.includes(count + ' 节点'))
  assert.ok(tree.relations.includes('节点总数 ' + count))
  for (const input of [...tree.operations.map(op => op.input), ...tree.probes]) {
    assert.equal(tree.evaluate(input).nodes, count)
  }
})
