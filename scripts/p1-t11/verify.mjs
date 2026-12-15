import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const [base] = process.argv.slice(2)
const expected = {
  C: [
    '键线表示一对共用电子',
    '共用一对，氯另有三对孤电子',
    '电子云偏向氯，标记为部分电荷',
  ],
  B: [
    '受精卵在水中发育',
    '幼体用尾游泳，逐渐长出四肢',
    '成蛙繁殖，下一代从卵开始',
  ],
  E: ['利润 -12元', '利润 0元', '利润 12元'],
  T: ['可乘，剩余 20 分钟', '误船，迟到 15 分钟', '可乘，剩余 5 分钟'],
}
const labels = ['膜间隙', '基质', 'γ 旋转', 'F₁ 催化']
const manifest = JSON.parse(fs.readFileSync(path.join(base, 'manifest.json')))
assert.ok(['t10', 't12', 'points'].includes(manifest.mode))
const prototype = manifest.mode !== 'points'
const ids = manifest.mode === 't12' ? ['E', 'T'] : prototype ? Object.keys(expected) : ['wrong', 'correct']
let checked = 0
for (const id of ids) {
  const dir = path.join(base, id, '1')
  if (prototype) {
    assert.deepEqual(
      fs.readFileSync(path.join(dir, 'output.txt')),
      fs.readFileSync(
        path.join(import.meta.dirname, '../../docs/eval/p1-t10', id + '.md'),
      ),
    )
  }
  for (const width of [360, 666])
    for (const theme of ['light', 'dark']) {
      const prefix = path.join(dir, 'screens', width + '-' + theme + '-')
      for (const [step, index] of (prototype ? [0, 1, 2, 0] : [0]).entries()) {
        const file = prefix + ['initial', 'change-1', 'change-2', 'reset'][step]
        const data = JSON.parse(fs.readFileSync(file + '.json'))
        assert.ok(fs.statSync(file + '.png').size > 0)
        assert.equal(data.theme, theme)
        assert.equal(data.width, width - 40)
        assert.ok(data.scroll[0] <= data.width && data.scroll[1] <= data.height)
        if (prototype) {
          assert.ok(data.text.endsWith(expected[id][index]), file)
          if (step === 3)
            assert.deepEqual(
              data,
              JSON.parse(fs.readFileSync(prefix + 'initial.json')),
            )
        } else {
          const dots = data.svg.filter(
            (item) => item.startsWith('<circle') && item.includes('r="4.6"'),
          )
          assert.equal(dots.length, id === 'correct' ? 4 : 0)
          labels.forEach((label) =>
            assert.equal(data.text.includes(label), id === 'correct'),
          )
        }
        checked++
      }
    }
}
console.log(manifest.dsh, manifest.mode, checked)
