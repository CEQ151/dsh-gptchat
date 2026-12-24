import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import test from 'node:test'
import * as plugin from '../index.js'
import { resolveUpstreamAuth } from '../src/webview.js'

// 可选真实宿主集成：目录内须有 package.json 与目标版本的 node_modules。
const hostRoot = process.env.DSH_GPTCHAT_HOST_ROOT

test('宿主声明同时覆盖已验证的 Desktop 和旧版本', () => {
  const pkg = createRequire(import.meta.url)('../package.json')
  assert.equal(pkg.engines.dsh, pkg.peerDependencies['@deepseek-ai/dsh'])
  const ranges = pkg.engines.dsh.split(' || ')
  for (const range of ['>=0.1.7-alpha.1 <0.3.0-0', '>=0.3.0-rc.1 <0.4.0-0', '0.4.0-alpha.1'])
    assert.ok(ranges.includes(range), range)
})

test('真实 DSH 运行时挂载、授权、HTTP 认证与卸载', { skip: !hostRoot }, async t => {
  const require = createRequire(path.join(hostRoot, 'package.json'))
  const load = name => import(pathToFileURL(require.resolve(name)).href)
  const { Context } = await load('@deepseek-ai/cordis')
  const { default: WebServer } = await load('@deepseek-ai/dsh-host-webserver')
  const Connection = await load('@deepseek-ai/dsh-client-connection')
  const { default: DeepSeekAuth } = await load('@deepseek-ai/dsh-deepseek-auth')
  const ctx = new Context()
  t.after(() => ctx.fiber.dispose())
  await ctx.plugin(WebServer, { host: '127.0.0.1', port: 0 })
  await ctx.plugin(Connection)
  ctx.provide('credentials', { resolve: async ref => ref === 'GPTCHAT_TEST_KEY' ? { value: 'sk-fixture' } : undefined })
  await ctx.plugin(DeepSeekAuth)
  ctx.effect(() => ctx.deepseekAuth.connect('api-key', 'deepseek-official', () => ({
    baseURL: 'https://api.deepseek.com', reference: 'GPTCHAT_TEST_KEY',
  })))
  const auth = await resolveUpstreamAuth(ctx, 'https://api.deepseek.com/anthropic')
  assert.equal(auth.source, 'api-key')
  assert.deepEqual(auth.headers, { 'x-api-key': 'sk-fixture' })
  assert.equal(await resolveUpstreamAuth(ctx, 'https://untrusted.example/anthropic'), undefined)
  const revoked = new AbortController()
  let rejected = false
  ctx.provide('deepseekAccount', { resolveRequestCredential: async () => ({
    headers: { 'x-dsh-auth-token': 'fixture-token', 'x-client-version': 'fixture' },
    revoked: revoked.signal,
    reject: async () => { rejected = true },
  }) })
  ctx.effect(() => ctx.deepseekAuth.connect('account', 'deepseek-account', () => ({ baseURL: 'https://api.deepseek.com' })))
  const account = await resolveUpstreamAuth(ctx, 'https://api.deepseek.com/anthropic')
  assert.equal(account.source, 'account')
  assert.equal(account.headers['x-client-version'], 'fixture')
  assert.equal(account.revoked, revoked.signal)
  await account.reject()
  assert.equal(rejected, true)
  const fiber = ctx.plugin(plugin)
  await fiber.await()
  const origin = ctx.webServer.getOrigin()
  assert.equal((await fetch(`${origin}/webchat/`)).status, 401)
  const peer = ctx.connection.createPeer({ principal: { kind: 'owner' } })
  ctx.connection.authentication.register({ authenticate: () => peer })
  const index = await fetch(`${origin}/webchat/`)
  assert.equal(index.status, 200)
  const html = await index.text()
  const token = /name="dsh-gptchat-runtime" content="([^"]+)"/u.exec(html)[1]
  const asset = /src="(static\/js\/[^"]+\.js)"/u.exec(html)[1]
  assert.equal((await fetch(`${origin}/webchat/${asset}`)).status, 200)
  assert.equal((await fetch(`${origin}/webchat/`, { headers: { origin: 'https://untrusted.example' } })).status, 403)
  assert.equal((await fetch(`${origin}/webchat/api/sandbox/not-found`)).status, 403)
  assert.equal((await fetch(`${origin}/webchat/api/sandbox/not-found`, {
    headers: { 'x-dsh-gptchat-runtime': token },
  })).status, 404)
  await fiber.dispose()
  assert.equal((await fetch(`${origin}/webchat/`)).status, 404)
})
