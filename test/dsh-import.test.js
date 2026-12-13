import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'

import {
  ackPending,
  decompressSessionLog,
  listPending,
  parseSessionLog,
  stageImport,
} from '../src/dsh-import.js'

const line = (type, data, time) => JSON.stringify({ type, seq: 0, time, data })

/** 一条真实形状的日志：用户提问 → 上下文注入 → 两步 assistant。 */
const log = [
  JSON.stringify({ type: 'session', version: 4, id: 's1', createdAt: 1, cwd: 'C:/x', isSeeded: false, delegationDepth: 0 }),
  line('user/message', { id: 'u1', role: 'user', content: [{ type: 'text', text: '你好' }], source: { kind: 'user' } }, 10),
  line('user/message', { id: 'c1', role: 'user', content: [{ type: 'text', text: '时间快照' }], source: { kind: 'time-context' } }, 11),
  line('assistant/message', { turn: 1, step: 1, message: { id: 'a1', role: 'assistant', content: [{ type: 'reasoning', text: '想' }], source: { kind: 'model' } } }, 12),
  line('user/message', { id: 'c2', role: 'user', content: [{ type: 'text', text: '又一个快照' }], source: { kind: 'runtime-context' } }, 13),
  line('assistant/message', { turn: 1, step: 2, message: { id: 'a2', role: 'assistant', content: [{ type: 'reasoning', text: '一想' }, { type: 'text', text: '答' }], source: { kind: 'model' } } }, 14),
  JSON.stringify({ type: 'session/title', seq: 9, time: 15, data: { title: '测试会话' } }),
].join('\n')

test('导入：上下文注入不打断合并，回答与提问交替', () => {
  const session = parseSessionLog(log, 'fallback')
  assert.equal(session.title, '测试会话')
  assert.deepEqual(session.messages.map(message => message.role), ['user', 'assistant'])
  assert.equal(session.messages[0].content, '你好')
  assert.deepEqual(session.messages[1].blocks.map(block => block.type), ['thinking', 'text'])
})

test('导入：子代理会话不导入', () => {
  const head = JSON.stringify({ type: 'session', version: 4, id: 's2', createdAt: 1, cwd: 'C:/x', isSeeded: false, delegationDepth: 2 })
  assert.equal(parseSessionLog(head, 'x'), undefined)
})

test('导入：多帧 zstd 逐帧解压', () => {
  const frame = text => zlib.zstdCompressSync(Buffer.from(text))
  const buffer = Buffer.concat([frame('第一帧\n'), frame('第二帧\n')])
  assert.equal(decompressSessionLog(buffer), '第一帧\n第二帧\n')
})

test('导入暂存：旧操作的确认不会删除后来生成的新暂存', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-import-'))
  try {
    const session = { id: 's1', title: '测试', createdAt: 1, updatedAt: 2, messages: [] }
    const first = stageImport(home, session)
    assert.equal(listPending(home).length, 1)
    assert.equal(listPending(home)[0].importId, first.importId)

    const second = stageImport(home, session)
    assert.notEqual(second.importId, first.importId)
    assert.deepEqual(ackPending(home, [{ id: 's1', importId: first.importId }]), [])
    assert.deepEqual(ackPending(home, ['s1']), [])
    assert.equal(listPending(home).length, 1)

    assert.deepEqual(ackPending(home, [{ id: 's1', importId: second.importId }]), ['s1'])
    assert.equal(listPending(home).length, 0)
  } finally {
    fs.rmSync(home, { recursive: true, force: true })
  }
})


test('新版查询服务导入逻辑日志，不依赖 JSONL 文件', async () => {
  const { readHostDshSession } = await import('../src/dsh-import.js')
  const [header, ...events] = log.split('\n').map(JSON.parse)
  const seen = []
  const ctx = { get: name => name === 'sessionQuery' ? {
    readSession: async id => { seen.push(id); return { session: header, events } },
  } : undefined }
  const session = await readHostDshSession(ctx, '/nonexistent', 's1')
  assert.deepEqual(seen, ['s1'])
  assert.deepEqual(session, parseSessionLog(log, 's1'))
})

test('新版读取失败不回退旧日志；空会话与子代理仍不导入', async () => {
  const { readHostDshSession } = await import('../src/dsh-import.js')
  const ctx = { get: () => ({ readSession: async () => { throw new Error('storage unavailable') } }) }
  await assert.rejects(readHostDshSession(ctx, '/nonexistent', 's1'), /storage unavailable/)
  for (const session of [{ id: 'empty' }, { id: 'subagent', origin: 'subagent' }]) {
    const ctx = { get: () => ({ readSession: async () => ({ session, events: [] }) }) }
    assert.equal(await readHostDshSession(ctx, '/nonexistent', session.id), undefined)
  }
})

test('旧宿主没有查询服务时仍从 v4 JSONL 导入', async () => {
  const { readHostDshSession } = await import('../src/dsh-import.js')
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-import-legacy-'))
  try {
    const directory = path.join(home, 'sessions', 'workspace', 's1')
    fs.mkdirSync(directory, { recursive: true })
    fs.writeFileSync(path.join(directory, 'session.v4.jsonl'), log)
    assert.deepEqual(await readHostDshSession({ get: () => undefined }, home, 's1'), parseSessionLog(log, 's1'))
  } finally {
    fs.rmSync(home, { recursive: true, force: true })
  }
})
