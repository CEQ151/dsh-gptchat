import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fetchUpstream, resolveUpstreamAuth } from '../src/webview.js'

const accountCtx = {
  get(name) {
    if (name === 'deepseekAccount') return { resolveToken: async () => 'account-token' }
    return undefined
  },
}

test('账户登录时使用 x-dsh-auth-token', async () => {
  const auth = await resolveUpstreamAuth(accountCtx, 'https://api.deepseek.com/anthropic')
  assert.equal(auth?.source, 'account')
  assert.deepEqual(auth?.headers, { 'x-dsh-auth-token': 'account-token' })
})

test('账户未登录时按设置里的 apiKeyEnv 取 API Key，用 x-api-key', async () => {
  const ctx = {
    get(name) {
      if (name === 'deepseekAccount') return { resolveToken: async () => undefined }
      if (name === 'settings') {
        return {
          describe: () => [
            {
              ns: 'llm-deepseek-api-key',
              value: { baseURL: 'https://api.deepseek.com/anthropic', apiKeyEnv: 'MY_DEEPSEEK_KEY' },
            },
          ],
        }
      }
      if (name === 'credentials') {
        return {
          resolve: async ref => (ref === 'MY_DEEPSEEK_KEY' ? { value: 'sk-test', source: 'stored' } : undefined),
        }
      }
      return undefined
    },
  }
  const auth = await resolveUpstreamAuth(ctx, 'https://api.deepseek.com/anthropic')
  assert.equal(auth?.source, 'api-key')
  assert.deepEqual(auth?.headers, { 'x-api-key': 'sk-test' })
})

test('设置里没有 apiKeyEnv 时回退 DEEPSEEK_API_KEY', async () => {
  const seen = []
  const ctx = {
    get(name) {
      if (name === 'deepseekAccount') return { resolveToken: async () => undefined }
      if (name === 'settings') return { describe: () => [] }
      if (name === 'credentials') {
        return {
          resolve: async ref => {
            seen.push(ref)
            return { value: 'sk-default', source: 'stored' }
          },
        }
      }
      return undefined
    },
  }
  const auth = await resolveUpstreamAuth(ctx, 'https://api.deepseek.com/anthropic')
  assert.deepEqual(seen, ['DEEPSEEK_API_KEY'])
  assert.equal(auth?.headers['x-api-key'], 'sk-default')
})

test('凭据服务缺失时读取环境变量', async () => {
  const previous = process.env.DEEPSEEK_API_KEY
  process.env.DEEPSEEK_API_KEY = 'sk-env'
  try {
    const ctx = {
      get(name) {
        if (name === 'deepseekAccount') return { resolveToken: async () => undefined }
        return undefined
      },
    }
    const auth = await resolveUpstreamAuth(ctx, 'https://api.deepseek.com/anthropic')
    assert.equal(auth?.headers['x-api-key'], 'sk-env')
  } finally {
    if (previous === undefined) delete process.env.DEEPSEEK_API_KEY
    else process.env.DEEPSEEK_API_KEY = previous
  }
})

test('账户和 API Key 都没有时返回 undefined', async () => {
  const previous = process.env.DEEPSEEK_API_KEY
  delete process.env.DEEPSEEK_API_KEY
  try {
    const ctx = {
      get(name) {
        if (name === 'deepseekAccount') return { resolveToken: async () => undefined }
        return undefined
      },
    }
    assert.equal(await resolveUpstreamAuth(ctx, 'https://api.deepseek.com/anthropic'), undefined)
  } finally {
    if (previous !== undefined) process.env.DEEPSEEK_API_KEY = previous
  }
})


test('新版统一授权绑定官方目标，保留授权头与退登生命周期', async () => {
  const revoked = new AbortController().signal
  const reject = async () => {}
  const calls = []
  const ctx = { get(name) {
    assert.equal(name, 'deepseekAuth')
    return { authorize: async request => {
      calls.push(request)
      return { kind: 'account', headers: { 'x-dsh-auth-token': 'token', 'x-client-version': 'test' }, revoked, reject }
    } }
  } }
  const auth = await resolveUpstreamAuth(ctx, 'https://api.deepseek.com/anthropic')
  assert.deepEqual(calls, [{
    consumer: 'dsh-gptchat', accepts: ['account', 'api-key'], billing: 'auto', route: 'deepseek-account',
    destination: { url: 'https://api.deepseek.com/anthropic' }, apiKeyHeaders: ['x-api-key'],
  }])
  assert.equal(auth.source, 'account')
  assert.equal(auth.headers['x-client-version'], 'test')
  assert.equal(auth.revoked, revoked)
  assert.equal(auth.reject, reject)
})

test('新版授权缺失或失败时不绕过目标绑定回读旧凭据', async () => {
  for (const fail of [false, true]) {
    const ctx = { get(name) {
      assert.equal(name, 'deepseekAuth', '不允许读取旧账号、设置或环境变量回退')
      return { authorize: async () => { if (fail) throw new Error('unresolved deployment') } }
    } }
    if (fail) await assert.rejects(resolveUpstreamAuth(ctx, 'https://api.deepseek.com/anthropic'), /unresolved deployment/)
    else assert.equal(await resolveUpstreamAuth(ctx, 'https://api.deepseek.com/anthropic'), undefined)
  }
})

test('上游 401 触发凭据失效，其他状态不清除账号', async t => {
  let rejected = 0
  for (const status of [200, 401, 403, 429, 500]) {
    t.mock.method(globalThis, 'fetch', async () => new Response('body', { status }))
    const result = await fetchUpstream({ reject: async () => { rejected += 1 } }, 'https://api.deepseek.com/files', {}, r => r.text())
    assert.equal(result, 'body')
    assert.equal(rejected, status >= 401 ? 1 : 0)
    t.mock.restoreAll()
  }
})

test('退出账号会中止正在读取的响应体，结束后撤下监听器', async t => {
  const account = new AbortController()
  let active = 0
  const add = account.signal.addEventListener.bind(account.signal)
  const remove = account.signal.removeEventListener.bind(account.signal)
  t.mock.method(account.signal, 'addEventListener', (...args) => { active += 1; add(...args) })
  t.mock.method(account.signal, 'removeEventListener', (...args) => { active -= 1; remove(...args) })
  let received
  const ready = new Promise(resolve => { received = resolve })
  t.mock.method(globalThis, 'fetch', async (_url, { signal }) => ({
    status: 200,
    text: () => new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true })
      received()
    }),
  }))
  const pending = fetchUpstream({ revoked: account.signal }, 'https://api.deepseek.com/files', {}, r => r.text())
  await ready
  assert.equal(active, 1)
  account.abort()
  await assert.rejects(pending, /账号已退出/)
  assert.equal(active, 0)
})

test('请求原有取消信号和已退出账号都能中止请求', async t => {
  t.mock.method(globalThis, 'fetch', async (_url, { signal }) => {
    signal.throwIfAborted()
    return new Response('ok')
  })
  const caller = AbortSignal.abort(new Error('caller cancelled'))
  await assert.rejects(fetchUpstream({}, 'https://api.deepseek.com/files', { signal: caller }, r => r.text()), /caller cancelled/)
  await assert.rejects(fetchUpstream({ revoked: AbortSignal.abort() }, 'https://api.deepseek.com/files', {}, r => r.text()), /账号已退出/)
})
