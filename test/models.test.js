import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { Readable } from 'node:stream'
import test from 'node:test'
import { officialModel } from '../src/models.js'
import { proxyMessages } from '../src/webview.js'

test('只接受 DeepSeek 官方模型，兼容曾使用的官方标识', () => {
  for (const value of ['deepseek-flash', 'deepseek-account/deepseek-v4-flash', 'deepseek-chat']) {
    assert.equal(officialModel(value), 'deepseek-flash')
  }
  assert.equal(officialModel('deepseek-official/deepseek-v4-pro'), 'deepseek-v4-pro')
  for (const value of ['opencode-go/deepseek-flash', 'claude-sonnet', null]) {
    assert.equal(officialModel(value), undefined)
  }
})

test('Messages 即使留有旧网关配置也只使用官方 API', async (t) => {
  const fetched = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(init.redirect, 'error')
    fetched.push([url, JSON.parse(init.body)])
    return new Response('{}', { status: 401 })
  })
  const ctx = { get: (key) => key === 'deepseekAccount' ? { resolveToken: async () => 'test' } : undefined }
  for (const [model, status] of [['deepseek-account/deepseek-flash', 401], ['opencode-go/deepseek-flash', 400]]) {
    const req = Readable.from([Buffer.from(JSON.stringify({ model, messages: [] }))])
    req.headers = {}
    const res = new EventEmitter()
    res.writeHead = (actual) => assert.equal(actual, status)
    res.end = () => { res.writableEnded = true }
    await proxyMessages(ctx, req, res)
    assert.equal(res.writableEnded, true)
  }
  assert.deepEqual(fetched, [['https://api.deepseek.com/anthropic/v1/messages', { model: 'deepseek-flash', messages: [] }]])
})
