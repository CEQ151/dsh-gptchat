import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

import * as frontendHooks from './fixtures/frontend-module-loader.mjs'

registerHooks(frontendHooks)

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const patchPath = path.join(project, 'webview', 'patches', '0001-dsh-integration.patch')

function sourceFromPatch(file) {
  const lines = readFileSync(patchPath, 'utf8').replace(/\r\n/g, '\n').split('\n')
  const start = lines.findIndex((line) => line.startsWith(`diff --git a/${file} b/${file}`))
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
  tempDir ??= mkdtempSync(path.join(tmpdir(), 'chat-in-dsh-py-sandbox-'))
  const target = path.join(tempDir, path.basename(file))
  writeFileSync(target, sourceFromPatch(file), 'utf8')
  return pathToFileURL(target).href
}

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial))
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null
    },
    setItem(key, value) {
      map.set(key, String(value))
    },
  }
}

const pySandbox = await import(frontendModuleUrl('src/services/chat/pythonSandbox.ts'))
const vendorSource = path.join(project, 'webview', 'vendor', 'chat-demo', 'src')
const hasVendor = existsSync(path.join(vendorSource, 'services', 'chat', 'reply.ts'))
const vendorRequired = { skip: hasVendor ? false : '需要 npm run prepare:webview' }

test.after(() => {
  if (tempDir) rmSync(tempDir, { recursive: true, force: true })
})

test('Python 沙箱配置默认开启，支持关闭与持久化', () => {
  const storage = createMemoryStorage()
  assert.deepEqual(pySandbox.loadPythonSandbox(storage), { enabled: true })

  pySandbox.savePythonSandbox({ enabled: false }, storage)
  assert.deepEqual(pySandbox.loadPythonSandbox(storage), { enabled: false })

  pySandbox.savePythonSandbox({ enabled: true }, storage)
  assert.deepEqual(pySandbox.loadPythonSandbox(storage), { enabled: true })
})

test('Python 沙箱工具定义与系统提示词拼接正确', () => {
  assert.equal(pySandbox.RUN_PYTHON_TOOL.name, 'run_python')
  assert.deepEqual(pySandbox.RUN_PYTHON_TOOL.input_schema.required, ['code'])

  const base = '基础提示'
  assert.equal(pySandbox.appendPythonSandboxPrompt(base, { enabled: false }), base)
  const combined = pySandbox.appendPythonSandboxPrompt(base, { enabled: true })
  assert.ok(combined.startsWith(base))
  assert.ok(combined.includes('run_python'))
})

test('formatSandboxToolResult 清晰格式化成功、出错与超时输出', () => {
  const okText = pySandbox.formatSandboxToolResult({
    ok: true,
    stdout: '42\n',
    stderr: '',
    exitCode: 0,
    durationMs: 35,
    timedOut: false,
    truncated: false,
  })
  assert.ok(okText.includes('exit_code=0'))
  assert.ok(okText.includes('42'))

  const timeoutText = pySandbox.formatSandboxToolResult({
    ok: false,
    stdout: '',
    stderr: '执行超时',
    exitCode: -1,
    durationMs: 8000,
    timedOut: true,
    truncated: true,
  })
  assert.ok(timeoutText.includes('[TIMEOUT]'))
  assert.ok(timeoutText.includes('已截断'))
})

test('reply.ts 流式解析 tool_use + input_json_delta 并构造多轮回传消息', vendorRequired, async () => {
  const replyMod = await import(pathToFileURL(path.join(vendorSource, 'services', 'chat', 'reply.ts')).href)
  let reply = {
    id: 'msg-1',
    role: 'assistant',
    createdAt: 1,
    model: 'deepseek-flash',
    prefix: true,
    status: 'pending',
    blocks: [],
  }
  const idxMap = new Map()
  reply = replyMod.applyEvent(
    reply,
    {
      type: 'content_block_start',
      index: 0,
      content_block: { type: 'tool_use', id: 'toolu_1', name: 'run_python', input: {} },
    },
    100,
    idxMap
  )
  reply = replyMod.applyEvent(
    reply,
    {
      type: 'content_block_delta',
      index: 0,
      delta: { type: 'input_json_delta', partial_json: '{"code":"print(2+' },
    },
    101,
    idxMap
  )
  reply = replyMod.applyEvent(
    reply,
    {
      type: 'content_block_delta',
      index: 0,
      delta: { type: 'input_json_delta', partial_json: '3)"}' },
    },
    102,
    idxMap
  )
  reply = replyMod.applyEvent(reply, { type: 'content_block_stop', index: 0 }, 103, idxMap)

  assert.equal(reply.prefix, false)
  assert.equal(reply.blocks.length, 1)
  assert.equal(reply.blocks[0].type, 'client_tool')
  assert.equal(reply.blocks[0].code, 'print(2+3)')

  const assistantParam = replyMod.toToolRoundAssistantParam(reply.blocks, false)
  assert.equal(assistantParam.role, 'assistant')
  assert.deepEqual(assistantParam.content, [
    { type: 'tool_use', id: 'toolu_1', name: 'run_python', input: { code: 'print(2+3)' } },
  ])
})

test('parseEvent.ts 正确放行 input_json_delta 而不是静默丢弃', vendorRequired, async () => {
  const parseEventMod = await import(pathToFileURL(path.join(vendorSource, 'services', 'api', 'parseEvent.ts')).href)
  const ev = parseEventMod.readMessageEvent({
    type: 'content_block_delta',
    index: 1,
    delta: { type: 'input_json_delta', partial_json: '{"code":"print(1)"}' },
  })
  assert.deepEqual(ev, {
    type: 'content_block_delta',
    index: 1,
    delta: { type: 'input_json_delta', partial_json: '{"code":"print(1)"}' },
  })
})
