import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import test from 'node:test'
import { createWebview } from '../src/webview.js'

async function fixture(t, kind = 'account') {
  let rejected = 0
  const calls = []
  const realFetch = globalThis.fetch
  t.mock.method(globalThis, 'fetch', async (target, init) => {
    if (new URL(target).hostname === '127.0.0.1') return realFetch(target, init)
    assert.equal(new URL(target).origin, 'https://api.deepseek.com')
    calls.push({ target, init })
    return new Response('{"error":{"message":"fixture unauthorized"}}', { status: 401 })
  })
  const ctx = { get(name) {
    if (name === 'connection') return { requestRejection: () => undefined }
    if (name === 'deepseekAuth') return { authorize: async () => ({
      kind,
      headers: kind === 'api-key' ? { 'x-api-key': 'sk-fixture' } : { 'x-dsh-auth-token': 'fixture-token', 'x-client-version': 'fixture' },
      reject: async () => { rejected += 1 },
    }) }
  } }
  const handle = createWebview(ctx, '/nonexistent-gptchat-test-home')
  const server = createServer((req, res) => {
    handle(req, res).catch(error => { res.writeHead(500); res.end(error.message) })
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(resolve => { server.closeAllConnections(); server.close(resolve) }))
  return { calls, rejected: () => rejected, root: `http://127.0.0.1:${server.address().port}/webchat` }
}

test('聊天、搜索、附件、语音、自检全部采用新版授权和 401 失效处理', async t => {
  const { calls, rejected, root } = await fixture(t)
  for (const [endpoint, body, status] of [
    ['/anthropic/v1/messages', { model: 'deepseek-flash', messages: [] }, 401],
    ['/api/search', { query: 'fixture' }, 502],
    ['/anthropic/v1/files', undefined, 401],
    ['/v1/tools/tts', { text: 'fixture' }, 401],
    ['/api/self-test', undefined, 200],
  ]) {
    const response = await fetch(root + endpoint, {
      method: body === undefined ? 'GET' : 'POST',
      ...(body === undefined ? {} : { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }),
    })
    assert.equal(response.status, status, endpoint)
    const text = await response.text()
    if (endpoint === '/api/self-test') assert.equal(JSON.parse(text).checks.find(check => check.name === 'messages').ok, false)
    else assert.match(text, /fixture unauthorized|登录/)
    assert.equal(calls.at(-1).init.headers['x-dsh-auth-token'], 'fixture-token')
    assert.equal(calls.at(-1).init.headers['x-client-version'], 'fixture')
    assert.equal(rejected(), calls.length)
  }
  assert.equal(calls.length, 5)
})

test('语音 API Key 来自宿主，浏览器占位 Authorization 不覆盖它', async t => {
  const { root, calls } = await fixture(t, 'api-key')
  const response = await fetch(root + '/v1/tools/tts', {
    method: 'POST', headers: { authorization: 'Bearer dsh', 'content-type': 'application/json' }, body: '{}',
  })
  assert.equal(response.status, 401)
  await response.text()
  assert.equal(calls[0].init.headers.authorization, 'Bearer sk-fixture')
  assert.equal(calls[0].init.headers['x-api-key'], 'sk-fixture')
})
