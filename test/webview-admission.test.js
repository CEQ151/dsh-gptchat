import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import test from 'node:test'
import { createWebview } from '../src/webview.js'

const owner = () => ({ principal: { kind: 'owner' }, signal: new AbortController().signal })

async function serve(t, connection, peer) {
  const handle = createWebview({ get: name => name === 'connection' ? connection : undefined }, '/nonexistent-gptchat-test-home')
  const server = createServer((req, res) => {
    handle(req, res, peer).catch(error => { res.writeHead(500); res.end(error.message) })
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(resolve => { server.closeAllConnections(); server.close(resolve) }))
  const root = `http://127.0.0.1:${server.address().port}/webchat`
  return (path = '/', headers = {}) => fetch(root + path, { headers })
}

test('新版 admit 放行所有者，Python 仍必须携带页面运行标记', async t => {
  const request = await serve(t, { admit: () => ({ peer: owner() }) })
  const index = await request()
  assert.equal(index.status, 200)
  const token = /name="dsh-gptchat-runtime" content="([^"]+)"/u.exec(await index.text())[1]
  assert.equal((await request('/api/sandbox/not-found')).status, 403)
  assert.equal((await request('/api/sandbox/not-found', { 'x-dsh-gptchat-runtime': token })).status, 404)
})

test('新版拒绝状态原样返回，认证异常和非所有者不会被桌面 Origin 绕过', async t => {
  for (const rejection of [401, 403, 503]) {
    const request = await serve(t, { admit: () => ({ rejection }) })
    assert.equal((await request('/', { origin: 'dsh-app://app' })).status, rejection)
  }
  const nonOwner = await serve(t, { admit: () => ({ peer: { principal: { kind: 'guest' } } }) })
  assert.equal((await nonOwner()).status, 403)
  const failure = await serve(t, { admit: () => { throw new Error('disposed') } })
  assert.equal((await failure()).status, 401)
})

test('新版 WebServer 已认证 Peer 可以进入页面和 Python，失效 Peer 被拒绝', async t => {
  const request = await serve(t, undefined, owner())
  const index = await request()
  assert.equal(index.status, 200)
  const token = /name="dsh-gptchat-runtime" content="([^"]+)"/u.exec(await index.text())[1]
  assert.equal((await request('/api/sandbox/not-found', { 'x-dsh-gptchat-runtime': token })).status, 404)
  const expired = await serve(t, undefined, { principal: { kind: 'owner' }, signal: AbortSignal.abort() })
  assert.equal((await expired()).status, 403)
})

test('旧版 requestRejection 保持有效，缺少认证服务时拒绝 Python', async t => {
  const admitted = await serve(t, { requestRejection: () => undefined })
  assert.equal((await admitted()).status, 200)
  const refused = await serve(t, { requestRejection: () => 403 })
  assert.equal((await refused()).status, 403)
  const absent = await serve(t, undefined)
  assert.equal((await absent('/api/sandbox/not-found')).status, 503)
})
