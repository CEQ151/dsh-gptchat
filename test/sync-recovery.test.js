import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'

// CI 没有 vendor。直接执行随补丁分发的恢复函数体，用 Map 模拟两张元数据表。
const patch = readFileSync(new URL('../webview/patches/0001-dsh-integration.patch', import.meta.url), 'utf8')
const source = patch.split('+++ b/src/services/chat/syncState.ts\n')[1].split('\ndiff --git ')[0]
const lines = source.split('\n').filter(line => line.startsWith('+')).map(line => line.slice(1))
const start = lines.findIndex(line => line.startsWith('export const recoverSyncJournal ='))
assert.notEqual(start, -1)
const end = lines.indexOf('}', start + 1)
assert.notEqual(end, -1)
const recover = '(async source => {\n' + lines.slice(start + 1, end).join('\n') + '\n})'

test('中断恢复保留已关联且已在本地删除的会话，包括删除标记尚未写入时', async () => {
  const keyOf = (source, id) => source + '\0' + id
  const key = id => keyOf('account', id)
  const sessions = new Map([
    [key('before-marker'), { remoteDigest: 'previous' }],
    [key('after-marker'), { deleted: true }],
    [key('still-local'), { remoteDigest: 'partial' }],
  ])
  const journal = new Map([[key('pending'), {
    key: key('pending'),
    ids: ['before-marker', 'after-marker', 'still-local', 'never-seen'],
  }]])
  const stores = { sessions, journal }
  const db = {
    get: (store, id) => stores[store].get(id),
    transaction: () => ({ objectStore: name => stores[name], done: Promise.resolve() }),
  }
  const run = runInNewContext(recover, {
    keyOf,
    getSyncDB: async () => db,
    loadSessionSummaries: async () => [{ id: 'still-local' }],
  })

  assert.equal(await run('account'), 4)
  assert.deepEqual(sessions.get(key('before-marker')), { remoteDigest: 'previous' })
  assert.deepEqual(sessions.get(key('after-marker')), { deleted: true })
  assert.equal(sessions.has(key('still-local')), false)
  assert.equal(sessions.has(key('never-seen')), false)
  assert.equal(await run('account'), 0)
})
