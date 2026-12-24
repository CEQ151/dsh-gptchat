import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import {
  normalizeProxyUrl,
  parseMacSystemProxy,
  readNetworkConfig,
  resolveEffectiveProxy,
  saveNetworkConfig,
} from '../src/network-config.js'

test('normalizeProxyUrl 校验合法代理协议并拒绝非法地址', () => {
  assert.equal(normalizeProxyUrl(''), '')
  assert.equal(normalizeProxyUrl('  http://127.0.0.1:7897/  '), 'http://127.0.0.1:7897')
  assert.equal(normalizeProxyUrl('socks5://127.0.0.1:1080'), 'socks5://127.0.0.1:1080')
  assert.throws(() => normalizeProxyUrl('ftp://127.0.0.1:21'), /仅支持/u)
  assert.throws(() => normalizeProxyUrl('not-a-url'), /格式无效/u)
})

test('parseMacSystemProxy 正确解析 macOS scutil --proxy 输出', () => {
  const enabled = `<dictionary> {
    HTTPEnable : 1
    HTTPPort : 7897
    HTTPProxy : 127.0.0.1
    HTTPSEnable : 1
    HTTPSPort : 7897
    HTTPSProxy : 127.0.0.1
  }`
  assert.equal(parseMacSystemProxy(enabled), 'http://127.0.0.1:7897')

  const socksOnly = `<dictionary> {
    HTTPEnable : 0
    SOCKSEnable : 1
    SOCKSPort : 1080
    SOCKSProxy : 127.0.0.1
  }`
  assert.equal(parseMacSystemProxy(socksOnly), 'socks5h://127.0.0.1:1080')

  const disabled = `<dictionary> {
    HTTPEnable : 0
    HTTPSEnable : 0
    SOCKSEnable : 0
  }`
  assert.equal(parseMacSystemProxy(disabled), '')
})

test('网络代理配置可持久化保存并优先于环境变量生效', async (context) => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'gptchat-net-'))
  context.after(() => rm(home, { recursive: true, force: true }))

  assert.deepEqual(await readNetworkConfig(home), { proxy: '' })
  const saved = await saveNetworkConfig(home, { proxy: 'http://127.0.0.1:8888' })
  assert.equal(saved.proxy, 'http://127.0.0.1:8888')
  assert.deepEqual(await readNetworkConfig(home), { proxy: 'http://127.0.0.1:8888' })

  const resolved = await resolveEffectiveProxy(home, { detectOs: false })
  assert.deepEqual(resolved, { proxy: 'http://127.0.0.1:8888', source: 'manual' })

  await saveNetworkConfig(home, { proxy: '' })
  assert.deepEqual(await readNetworkConfig(home), { proxy: '' })
})
