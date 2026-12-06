import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { createServer as createHttpServer } from 'node:http'
import { createServer } from 'node:net'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { buildSeatbeltProfile } from '../src/python-isolation.js'
import { createWebview } from '../src/webview.js'
import {
  MAX_OUTPUT_BYTES,
  executePython,
  probePythonSandbox,
} from '../src/sandbox.js'

let home = process.env.DSH_GPTCHAT_TEST_HOME
const provision = process.env.DSH_GPTCHAT_TEST_PROVISION === '1'
const native = { skip: home || provision ? false : '需要 DSH_GPTCHAT_TEST_HOME 或 DSH_GPTCHAT_TEST_PROVISION=1' }
const run = (code, options = {}) => executePython({ home, code, ...options })

test.before(async () => {
  if (!provision) return
  home = await mkdtemp(path.join(os.tmpdir(), '计算 test-'))
  const handler = createWebview({ get: () => ({ requestRejection: () => undefined }) }, {}, home)
  const server = createHttpServer(handler)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  try {
    const endpoint = `http://127.0.0.1:${server.address().port}/webchat/`
    const html = await (await fetch(endpoint)).text()
    const token = html.match(/<meta name="dsh-gptchat-runtime" content="([^"]+)"/u)?.[1]
    assert.ok(token, '分发包入口页应提供计算运行标记')
    const headers = { 'x-dsh-gptchat-runtime': token }
    const denied = await fetch(endpoint + 'api/sandbox/setup', { method: 'POST' })
    assert.equal(denied.status, 403)
    await denied.arrayBuffer()
    const setup = await fetch(endpoint + 'api/sandbox/setup', { method: 'POST', headers })
    assert.equal(setup.status, 200)
    assert.equal((await setup.json()).state, 'installing')
    const deadline = Date.now() + 360_000
    let status
    do {
      await delay(500)
      status = await (await fetch(endpoint + 'api/sandbox/status', { headers })).json()
    } while (status.state === 'installing' && Date.now() < deadline)
    assert.equal(status.state, 'ready', status.error)
    assert.equal(status.isolation, process.platform === 'win32' ? 'AppContainer' : 'Seatbelt')
    const res = await fetch(endpoint + 'api/sandbox/exec', {
      method: 'POST', headers, body: JSON.stringify({ code: 'import sympy; print(sympy.sqrt(72))' }),
    })
    const result = await res.json()
    assert.equal(result.ok, true, result.stderr)
    assert.equal(result.stdout.trim(), '6*sqrt(2)')
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})

test.after(async () => {
  if (provision && home) await rm(home, { recursive: true, force: true })
})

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

test('受管环境在系统沙箱内执行精确数学与科学库计算', native, async () => {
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
  assert.equal(result.stdout.trim().replaceAll('\r\n', '\n'), '-2.0\n1/2\n1.0')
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
  for (const code of [
    `open(${JSON.stringify(sample)}).read()`,
    `open(${JSON.stringify(path.join(outside, 'write.txt'))}, 'w')`,
  ]) {
    const result = await run(code)
    assert.equal(result.ok, false)
    assert.match(result.stderr, /PermissionError|Operation not permitted/u)
  }
  // Windows network isolation may drop the connection attempt instead of returning access denied.
  const network = await run(`import socket; socket.create_connection(('127.0.0.1', ${server.address().port}), timeout=1)`)
  assert.equal(network.ok, false)
  assert.equal(network.timedOut, false)
  assert.match(network.stderr, process.platform === 'win32'
    ? /PermissionError|WinError 10013|TimeoutError: timed out/u
    : /PermissionError|Operation not permitted/u)
  assert.equal(connections, 0)
})

test('Windows AppContainer 的 Job Object 拒绝派生额外进程', {
  skip: native.skip || process.platform !== 'win32',
}, async () => {
  const result = await run('import subprocess, sys; subprocess.run([sys.executable, "-c", "print(123)"], check=True)')
  assert.equal(result.ok, false)
  assert.equal(result.sandboxed, true)
  assert.equal(result.stdout, '')
  assert.match(result.stderr, /PermissionError|WinError/u)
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
