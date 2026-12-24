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
  cleanupSandboxWorkspaces,
  ensureSessionWorkspace,
  executePython,
  getSandboxWorkspaceSummary,
  listSandboxFiles,
  openSessionWorkspaceDir,
  probePythonSandbox,
  resetSandboxWorkspace,
  sanitizeSandboxFilename,
  syncSandboxFile,
  windowsBootstrap,
} from '../src/sandbox.js'

let home = process.env.DSH_GPTCHAT_TEST_HOME
const provision = process.env.DSH_GPTCHAT_TEST_PROVISION === '1'
const native = { skip: home || provision ? false : '需要 DSH_GPTCHAT_TEST_HOME 或 DSH_GPTCHAT_TEST_PROVISION=1' }
const run = (code, options = {}) => executePython({ home, code, ...options })

test.before(async () => {
  if (!provision) return
  home = await mkdtemp(path.join(os.tmpdir(), '计算 test-'))
  const handler = createWebview({ get: () => ({ requestRejection: () => undefined }) }, home)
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
  const profile = buildSeatbeltProfile('/private/tmp/run', '/private/tmp/runtime', '/private/tmp/runtime/bin/python3', {
    readOnlyDirs: ['/private/tmp/input'],
    writableDirs: ['/private/tmp/output'],
  })
  assert.ok(profile.includes('(deny default)'))
  assert.ok(profile.includes('(deny network*)'))
  assert.ok(profile.includes('(allow process-exec (literal "/private/tmp/runtime/bin/python3"))'))
  assert.ok(profile.includes('(allow file-read* (subpath "/private/tmp/run") (subpath "/private/tmp/output") (subpath "/private/tmp/input")'))
  assert.ok(profile.includes('(allow file-write* (subpath "/private/tmp/run") (subpath "/private/tmp/output")'))
  assert.ok(!profile.includes('(allow file-write* (subpath "/private/tmp/input")'))
  assert.ok(!profile.includes('(subpath "/")'))
})

test('会话沙盒工作区支持安全文件名、附件同步、列举与重置', async (context) => {
  const testHome = await mkdtemp(path.join(os.tmpdir(), 'gptchat-ws-'))
  context.after(() => rm(testHome, { recursive: true, force: true }))
  assert.equal(sanitizeSandboxFilename('../../etc/passwd'), 'passwd')
  assert.equal(sanitizeSandboxFilename('..hidden.pdf'), 'hidden.pdf')

  const ws = await ensureSessionWorkspace(testHome, 'session-alpha')
  assert.ok(ws.inputDir.endsWith(path.sep + 'input'))
  assert.ok(ws.workDir.endsWith(path.sep + 'work'))
  assert.ok(ws.outputDir.endsWith(path.sep + 'output'))

  const synced = await syncSandboxFile({
    home: testHome,
    sessionId: 'session-alpha',
    name: '../report 2026.csv',
    buffer: Buffer.from('a,b\n1,2\n', 'utf8'),
  })
  assert.equal(synced.name, 'report 2026.csv')
  assert.equal(synced.path, 'input/report 2026.csv')
  const listed = await listSandboxFiles({ home: testHome, sessionId: 'session-alpha' })
  assert.equal(listed.input.length, 1)
  assert.equal(listed.input[0].name, 'report 2026.csv')

  const summary = await getSandboxWorkspaceSummary(testHome)
  assert.equal(summary.count, 1)
  assert.ok(summary.totalBytes >= 8)

  const cleaned = await cleanupSandboxWorkspaces(testHome)
  assert.equal(cleaned.removed, 1)
  const afterClean = await getSandboxWorkspaceSummary(testHome)
  assert.equal(afterClean.count, 0)

  await resetSandboxWorkspace({ home: testHome, sessionId: 'session-alpha' })
  const listedAfter = await listSandboxFiles({ home: testHome, sessionId: 'session-alpha' })
  assert.equal(listedAfter.input.length, 0)

  let launched = null
  const opened = await openSessionWorkspaceDir({
    home: testHome,
    sessionId: 'session-beta',
    spawnImpl: (command, args) => {
      launched = { command, args }
      return {
        once(event, cb) {
          if (event === 'spawn') queueMicrotask(cb)
        },
        unref() {},
      }
    },
  })
  assert.equal(opened.ok, true)
  assert.ok(launched.args[0].includes('workspaces'))
  assert.equal(opened.path, launched.args[0])
})

test('windowsBootstrap 为单行无双引号脚本且注入 INPUT_DIR/OUTPUT_DIR', () => {
  assert.equal(windowsBootstrap.includes('\n'), false)
  assert.equal(windowsBootstrap.includes('"'), false)
  assert.match(windowsBootstrap, /SANDBOX_INPUT_DIR/u)
  assert.match(windowsBootstrap, /SANDBOX_OUTPUT_DIR/u)
  assert.match(windowsBootstrap, /INPUT_DIR/u)
  assert.match(windowsBootstrap, /OUTPUT_DIR/u)
  assert.match(windowsBootstrap, /__main__/u)
})

test('受管环境在系统沙箱内执行精确数学与科学库计算', native, async () => {
  const info = await probePythonSandbox(home)
  assert.equal(info.available, true)
  assert.deepEqual(info.packages, [
    'numpy', 'scipy', 'sympy', 'mpmath',
    'pandas', 'matplotlib', 'pypdf', 'pdfplumber', 'openpyxl', 'python-docx', 'python-pptx', 'reportlab', 'pillow',
  ])
  const result = await run([
    'import numpy, scipy.linalg, sympy, mpmath, pandas, matplotlib, pypdf, pdfplumber, openpyxl, docx, pptx, reportlab, PIL',
    'print(scipy.linalg.det(numpy.array([[1,2],[3,4]])))',
    'print(sympy.Rational(1,3)+sympy.Rational(1,6))',
    'print(mpmath.cos(0))',
  ].join('\n'))
  assert.equal(result.ok, true, result.stderr)
  assert.equal(result.sandboxed, true)
  assert.equal(result.stdout.trim().replaceAll('\r\n', '\n'), '-2.0\n1/2\n1.0')
})

test('会话沙盒端到端：中文 matplotlib 出图、Excel 导出、跨轮保留与产物读取', native, async (context) => {
  const sessionId = `e2e-session-${Date.now()}`
  context.after(() => resetSandboxWorkspace({ home, sessionId }))

  const step1 = await run([
    'import os, pandas as pd, matplotlib.pyplot as plt',
    'df = pd.DataFrame({"指标": ["甲", "乙", "丙"], "得分": [45.2, 54.5, 66.4]})',
    'df.to_csv("intermediate.csv", index=False)',
    'df.to_excel(os.path.join(OUTPUT_DIR, "summary.xlsx"), index=False)',
    'fig, ax = plt.subplots(figsize=(4, 3))',
    'ax.bar(df["指标"], df["得分"])',
    'ax.set_title("中文测试分布图")',
    'fig.savefig(os.path.join(OUTPUT_DIR, "chart.png"), dpi=100, bbox_inches="tight")',
    'print("STEP1_OK")',
  ].join('\n'), { sessionId, timeoutMs: 25_000 })
  assert.equal(step1.ok, true, step1.stderr)
  assert.equal(step1.stdout.trim(), 'STEP1_OK')
  assert.equal(step1.artifacts.length, 2)
  assert.ok(step1.artifacts.some((a) => a.name === 'summary.xlsx' && !a.isImage))
  assert.ok(step1.artifacts.some((a) => a.name === 'chart.png' && a.isImage))

  // 第二轮无需重写，直接读取第一轮保存在 work/ 的中间文件
  const step2 = await run([
    'import pandas as pd',
    'df = pd.read_csv("intermediate.csv")',
    'print(len(df), round(df["得分"].mean(), 2))',
  ].join('\n'), { sessionId })
  assert.equal(step2.ok, true, step2.stderr)
  assert.equal(step2.stdout.trim(), '3 55.37')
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
