import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const moduleFile = 'src/services/chat/customInstructions.ts'
const patchPath = path.join(project, 'webview', 'patches', '0001-dsh-integration.patch')

function sourceFromPatch(file) {
  const lines = readFileSync(patchPath, 'utf8').replace(/\r\n/g, '\n').split('\n')
  const start = lines.findIndex(line => line.startsWith(`diff --git a/${file} b/${file}`))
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
  tempDir ??= mkdtempSync(path.join(tmpdir(), 'chat-in-dsh-custom-instructions-'))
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

const mod = await import(frontendModuleUrl(moduleFile))
const {
  CUSTOM_INSTRUCTIONS_KEY,
  DEFAULT_CUSTOM_INSTRUCTIONS,
  buildSystemPrompt,
  formatCustomInstructions,
  hasCustomInstructionsContent,
  loadCustomInstructions,
  resolveSystemPrompt,
  saveCustomInstructions,
  shouldApplyCustomInstructions,
} = mod

test.after(() => {
  if (tempDir) rmSync(tempDir, { recursive: true, force: true })
})

test('loadCustomInstructions：空存储或损坏 JSON 返回默认值', () => {
  assert.deepEqual(loadCustomInstructions(createMemoryStorage()), DEFAULT_CUSTOM_INSTRUCTIONS)
  assert.deepEqual(
    loadCustomInstructions(createMemoryStorage({ [CUSTOM_INSTRUCTIONS_KEY]: '{broken' })),
    DEFAULT_CUSTOM_INSTRUCTIONS
  )
})

test('saveCustomInstructions：开启或切到仅新对话时记录 enabledAt，仅改内容时保留', () => {
  const storage = createMemoryStorage()
  const first = saveCustomInstructions(
    { enabled: true, newChatsOnly: true, instructions: '用中文回答' },
    storage,
    1_700_000_000_000
  )
  assert.equal(first.enabled, true)
  assert.equal(first.newChatsOnly, true)
  assert.equal(first.enabledAt, 1_700_000_000_000)

  const edited = saveCustomInstructions(
    { nickname: 'cabbage', occupation: '大学工科学生' },
    storage,
    1_700_000_050_000
  )
  assert.equal(edited.enabledAt, 1_700_000_000_000)
  assert.equal(edited.instructions, '用中文回答')
  assert.equal(edited.nickname, 'cabbage')

  const disabled = saveCustomInstructions({ enabled: false }, storage, 1_700_000_060_000)
  assert.equal(disabled.enabled, false)

  const reEnabled = saveCustomInstructions({ enabled: true }, storage, 1_700_000_090_000)
  assert.equal(reEnabled.enabledAt, 1_700_000_090_000)
})

test('formatCustomInstructions：只包含非空字段，全空返回空串', () => {
  assert.equal(hasCustomInstructionsContent(DEFAULT_CUSTOM_INSTRUCTIONS), false)
  assert.equal(formatCustomInstructions(DEFAULT_CUSTOM_INSTRUCTIONS), '')

  const formatted = formatCustomInstructions({
    ...DEFAULT_CUSTOM_INSTRUCTIONS,
    instructions: '  一步一步讲解题目  ',
    nickname: 'cabbage',
    occupation: '  ',
    moreAboutYou: '喜欢电路与嵌入式',
  })
  assert.match(formatted, /\[User Custom Instructions\]/)
  assert.match(formatted, /一步一步讲解题目/)
  assert.match(formatted, /- Nickname: cabbage/)
  assert.doesNotMatch(formatted, /Occupation:/)
  assert.match(formatted, /- More about the user: 喜欢电路与嵌入式/)
})

test('buildSystemPrompt & shouldApplyCustomInstructions：全量模式与仅新对话模式边界', () => {
  const base = '该助手为DeepSeek，由深度求索公司创造。'
  const allChats = {
    ...DEFAULT_CUSTOM_INSTRUCTIONS,
    enabled: true,
    newChatsOnly: false,
    enabledAt: 2000,
    nickname: 'cabbage',
  }
  assert.equal(shouldApplyCustomInstructions(allChats, 1000), true)
  assert.equal(shouldApplyCustomInstructions(allChats, undefined), true)
  const merged = buildSystemPrompt(base, allChats, 1000)
  assert.ok(merged.startsWith(`${base}\n\n[User Custom Instructions]`))

  const newOnly = { ...allChats, newChatsOnly: true }
  assert.equal(shouldApplyCustomInstructions(newOnly, 1999), false)
  assert.equal(shouldApplyCustomInstructions(newOnly, 2000), true)
  assert.equal(shouldApplyCustomInstructions(newOnly, 2500), true)
  assert.equal(shouldApplyCustomInstructions(newOnly, undefined), false)
  assert.equal(buildSystemPrompt(base, newOnly, 1999), base)
  assert.ok(buildSystemPrompt(base, newOnly, 2000).includes('Nickname: cabbage'))

  const disabled = { ...allChats, enabled: false }
  assert.equal(buildSystemPrompt(base, disabled, 2500), base)

  const emptyEnabled = { ...DEFAULT_CUSTOM_INSTRUCTIONS, enabled: true }
  assert.equal(buildSystemPrompt(base, emptyEnabled, 2500), base)
})

test('resolveSystemPrompt：直接从 storage 读取并拼接', () => {
  const storage = createMemoryStorage()
  saveCustomInstructions(
    { enabled: true, newChatsOnly: false, instructions: '先给结论' },
    storage,
    1000
  )
  const prompt = resolveSystemPrompt('BASE', 500, storage)
  assert.ok(prompt.startsWith('BASE\n\n[User Custom Instructions]'))
  assert.ok(prompt.includes('先给结论'))
})
