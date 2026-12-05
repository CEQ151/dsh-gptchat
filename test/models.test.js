import assert from 'node:assert/strict'
import test from 'node:test'

import {
  PROVIDER_ROUTES,
  stripDeepseekExtensions,
  isServableProvider,
  mergeModelCatalog,
  modelRef,
  parseModelRef,
} from '../src/models.js'

test('模型标识按 provider/model 拆分', () => {
  assert.equal(modelRef('opencode-go', 'deepseek-v4.1-flash'), 'opencode-go/deepseek-v4.1-flash')
  assert.deepEqual(parseModelRef('opencode-go/deepseek-v4.1-flash'), {
    provider: 'opencode-go',
    id: 'deepseek-v4.1-flash',
  })
  assert.equal(parseModelRef('deepseek-flash'), undefined)
  assert.equal(parseModelRef('/x'), undefined)
  assert.equal(parseModelRef('x/'), undefined)
})

test('只有原生支持 Anthropic Messages 的 provider 进入面板', () => {
  assert.equal(isServableProvider('opencode-go'), true)
  assert.equal(isServableProvider('deepseek-official'), true)
  assert.equal(isServableProvider('zai-coding-cn'), false)
  assert.deepEqual(Object.keys(PROVIDER_ROUTES).sort(), [
    'deepseek-account',
    'deepseek-official',
    'opencode-go',
  ])
})

test('目录合并跳过不支持的 provider 并去重', () => {
  const models = mergeModelCatalog([
    { provider: 'opencode-go', models: [{ id: 'deepseek-v4.1-flash', name: 'DeepSeek V4.1 Flash' }] },
    { provider: 'zai-coding-cn', models: [{ id: 'glm-5.4', name: 'GLM 5.4' }] },
    { provider: 'deepseek-account', models: [{ id: 'deepseek-flash', name: 'DeepSeek Flash' }] },
    { provider: 'opencode-go', models: [{ id: 'deepseek-v4.1-flash', name: 'dup' }] },
  ])
  assert.deepEqual(models, [
    { ref: 'opencode-go/deepseek-v4.1-flash', provider: 'opencode-go', id: 'deepseek-v4.1-flash', name: 'DeepSeek V4.1 Flash' },
    { ref: 'deepseek-account/deepseek-flash', provider: 'deepseek-account', id: 'deepseek-flash', name: 'DeepSeek Flash' },
  ])
})

test('网关请求去掉 DeepSeek 专有字段与服务端工具', () => {
  const body = {
    model: 'deepseek-v4.1-flash',
    title: { enabled: true },
    safety_check: { level: 'high' },
    tools: [
      { name: 'web_search', description: 'x', input_schema: { type: 'object' } },
      { type: 'deepseek_web_search', name: 'deepseek_web_search' },
      { type: 'deepseek_read_url', name: 'deepseek_read_url' },
      { name: 'run_python', description: 'y', input_schema: { type: 'object' } },
    ],
  }
  stripDeepseekExtensions(body)
  assert.equal(body.title, undefined)
  assert.equal(body.safety_check, undefined)
  assert.deepEqual(body.tools.map((tool) => tool.name), ['web_search', 'run_python'])
})

test('只有服务端工具时整个 tools 字段被去掉', () => {
  const body = { tools: [{ type: 'deepseek_web_search', name: 'deepseek_web_search' }] }
  stripDeepseekExtensions(body)
  assert.equal(body.tools, undefined)
})

test('网关请求把 latest_reminder 并入下一条用户消息', () => {
  const body = {
    messages: [
      { role: 'latest_reminder', content: '当前时间：2026-12-05' },
      { role: 'user', content: '你好' },
      { role: 'assistant', content: [{ type: 'text', text: '在' }] },
      { role: 'latest_reminder', content: '地点：北京' },
      { role: 'user', content: [{ type: 'text', text: '继续' }] },
    ],
  }
  stripDeepseekExtensions(body)
  assert.deepEqual(body.messages, [
    { role: 'user', content: '当前时间：2026-12-05\n\n你好' },
    { role: 'assistant', content: [{ type: 'text', text: '在' }] },
    { role: 'user', content: [{ type: 'text', text: '地点：北京' }, { type: 'text', text: '继续' }] },
  ])
})
