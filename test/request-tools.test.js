import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

// 回归：工具声明不再触发 32k 输入上限，也不会在最后一轮把 run_python 摘掉。
//
// 服务端工具（deepseek_web_search / deepseek_read_url）和 safety_check 会把单次输入限制在 32k tokens，
// 客户端自定义工具不受限。因此只在联网搜索开启时声明搜索工具，不声明读链接工具，也不带 safety_check。
// 模型对未声明工具的调用不会被上游解析，会以 DSML 原文作为正文返回，
// 所以同一条回复的每一轮（含达到调用上限的那一轮）都必须带同样的 run_python 声明。
//
// 这里不构建前端。优先读已打补丁的 vendor 源码；CI 里没有 vendor，就从补丁里还原。

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const vendorRoot = path.join(project, 'webview', 'vendor', 'chat-demo')
const patchFile = path.join(project, 'webview', 'patches', '0001-dsh-integration.patch')

function sourceFromPatch(file) {
  const lines = readFileSync(patchFile, 'utf8').replace(/\r\n/g, '\n').split('\n')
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

const source = (file) =>
  existsSync(path.join(vendorRoot, file))
    ? readFileSync(path.join(vendorRoot, file), 'utf8')
    : sourceFromPatch(file)

/** 还原到临时目录后导入。 */
let tempDir
async function importFrontend(file) {
  const vendorFile = path.join(vendorRoot, file)
  if (existsSync(vendorFile)) return import(pathToFileURL(vendorFile).href)
  tempDir ??= mkdtempSync(path.join(tmpdir(), 'chat-in-dsh-request-tools-'))
  for (const name of [file]) {
    writeFileSync(path.join(tempDir, path.basename(name)), sourceFromPatch(name), 'utf8')
  }
  return import(pathToFileURL(path.join(tempDir, path.basename(file))).href)
}

const requestTools = await importFrontend('src/services/chat/requestTools.ts')
const pythonSandbox = await importFrontend('src/services/chat/pythonSandbox.ts')
const webSearch = await importFrontend('src/services/chat/webSearch.ts')

test('两个开关都关闭时不声明任何工具', () => {
  assert.equal(requestTools.roundTools(undefined, undefined), undefined)
})

test('联网搜索是客户端工具，不再声明服务端搜索或读链接工具', () => {
  const tools = requestTools.roundTools(undefined, webSearch.WEB_SEARCH_TOOL)
  assert.deepEqual(tools, [webSearch.WEB_SEARCH_TOOL])
  assert.equal(tools[0].type, undefined)
  assert.equal(tools[0].name, 'web_search')
})

test('工具开关只增减对应工具，每一轮的声明相同', () => {
  const { RUN_PYTHON_TOOL } = pythonSandbox
  assert.deepEqual(requestTools.roundTools(RUN_PYTHON_TOOL, undefined), [RUN_PYTHON_TOOL])
  assert.deepEqual(
    [0, 1, 8, 100].map(() => requestTools.roundTools(RUN_PYTHON_TOOL, webSearch.WEB_SEARCH_TOOL)),
    Array(4).fill(requestTools.roundTools(RUN_PYTHON_TOOL, webSearch.WEB_SEARCH_TOOL))
  )
  assert.deepEqual(
    requestTools.roundTools(RUN_PYTHON_TOOL, webSearch.WEB_SEARCH_TOOL).map((tool) => tool.name),
    ['web_search', 'run_python']
  )
})

test('store.ts 的请求不带 safety_check 和服务端工具，工具声明只来自 roundTools', () => {
  const store = source('src/services/chat/store.ts')
  assert.doesNotMatch(store, /safety_check|SAFETY_CHECK/)
  assert.doesNotMatch(store, /deepseek_read_url|deepseek_web_search/)
  assert.match(store, /const requestTools = roundTools\(/)
  assert.doesNotMatch(store, /toolRound < MAX_TOOL_ROUNDS/)
  // 只开搜索、Python 沙箱不可用时，工具循环仍要执行搜索调用。
  assert.match(store, /\(!usePythonTool && !search\)/)
})

test('达到调用上限的那一轮仍声明 run_python，只是把调用标记为未执行', () => {
  const store = source('src/services/chat/store.ts')
  assert.match(store, /if \(toolRound >= MAX_TOOL_ROUNDS\) \{/)
  const guard = store.slice(store.indexOf('if (toolRound >= MAX_TOOL_ROUNDS) {'))
  assert.match(guard.slice(0, guard.indexOf('break')), /status: 'error'/)
  assert.ok(pythonSandbox.MAX_TOOL_ROUNDS >= 16, `上限为 ${pythonSandbox.MAX_TOOL_ROUNDS}`)
})
