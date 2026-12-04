import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import {
  MAX_OUTPUT_BYTES,
  buildSeatbeltProfile,
  executePython,
  probePythonSandbox,
} from '../src/sandbox.js'

const home = process.env.DSH_GPTCHAT_TEST_HOME
const native = { skip: home ? false : '需要已安装的候选运行环境 DSH_GPTCHAT_TEST_HOME' }
const run = (code, options = {}) => executePython({ home, code, ...options })

test('缺少受管运行环境时拒绝执行，不使用系统 Python', async (context) => {
  const empty = await mkdtemp(path.join(os.tmpdir(), 'gptchat-unavailable-'))
  context.after(() => rm(empty, { recursive: true, force: true }))
  const state = await probePythonSandbox(empty)
  assert.equal(state.available, false)
  assert.ok(['missing', 'unsupported'].includes(state.state))
  const result = await executePython({ home: empty, code: 'print(1)' })
  assert.equal(result.ok, false)
  assert.equal(result.sandboxed, false)
  assert.equal(result.stdout, '')
})

test('Seatbelt 配置默认拒绝，并将执行和读写限定到必要路径', () => {
  const profile = buildSeatbeltProfile('/private/tmp/run', '/private/tmp/runtime', '/private/tmp/runtime/bin/python3')
  assert.ok(profile.includes('(deny default)'))
  assert.ok(profile.includes('(deny network*)'))
  assert.ok(profile.includes('(allow process-exec (literal "/private/tmp/runtime/bin/python3"))'))
  assert.ok(profile.includes('(allow file-write* (subpath "/private/tmp/run")'))
  assert.ok(!profile.includes('(subpath "/")'))
})

test('受管环境在 Seatbelt 内执行精确数学与科学库计算', native, async () => {
  const info = await probePythonSandbox(home)
  assert.equal(info.available, true)
  assert.deepEqual(info.packages, ['numpy', 'scipy', 'sympy', 'mpmath'])
  const result = await run([
    'import numpy, scipy.linalg, sympy, mpmath',
    'print(scipy.linalg.det(numpy.array([[1,2],[3,4]])))',
    'print(sympy.Rational(1,3)+sympy.Rational(1,6))',
    'print(mpmath.cos(0))',
  ].join('\n'))
  assert.equal(result.ok, true, result.stderr)
  assert.equal(result.sandboxed, true)
  assert.equal(result.stdout.trim(), '-2.0\n1/2\n1.0')
})

test('计算进程读取宿主私有测试文件、写入外部目录和建立网络连接均被拦截', native, async (context) => {
  const outside = await mkdtemp(path.join(os.tmpdir(), 'gptchat-outside-'))
  context.after(() => rm(outside, { recursive: true, force: true }))
  const sample = path.join(outside, 'sample.txt')
  await writeFile(sample, 'private test fixture')
  let connections = 0
  const server = createServer((socket) => { connections += 1; socket.destroy() })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  context.after(() => new Promise((resolve) => server.close(resolve)))
  const checks = [
    `open(${JSON.stringify(sample)}).read()`,
    `open(${JSON.stringify(path.join(outside, 'write.txt'))}, 'w')`,
    `import socket; socket.create_connection(('127.0.0.1', ${server.address().port}), timeout=1)`,
  ]
  for (const code of checks) {
    const result = await run(code)
    assert.equal(result.ok, false)
    assert.match(result.stderr, /PermissionError|Operation not permitted/u)
  }
  assert.equal(connections, 0)
})

test('超时、取消和输出上限在已安装的本地运行环境生效', native, async () => {
  const slow = await run('while True:\n    pass', { timeoutMs: 400 })
  assert.equal(slow.ok, false)
  assert.equal(slow.timedOut, true)
  const controller = new AbortController()
  const cancelled = run('while True:\n    pass', { signal: controller.signal })
  setTimeout(() => controller.abort(), 150).unref()
  assert.match((await cancelled).stderr, /已取消/u)
  const output = await run('print("A" * 50000)')
  assert.equal(output.ok, true, output.stderr)
  assert.equal(output.truncated, true)
  assert.equal(Buffer.byteLength(output.stdout, 'utf8'), MAX_OUTPUT_BYTES)
})
