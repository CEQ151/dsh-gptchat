// Offline probe. Never use the user's browser storage or send a request.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import * as hooks from '../../test/fixtures/frontend-module-loader.mjs'
registerHooks(hooks)
const load = name => import('../../webview/vendor/chat-demo/src/services/chat/' + name + '.ts')
const p = await load('systemPrompts')
const ui = await load('generativeUi')
const pv = await load('progressiveVisual')
const defaults = { interactive: ui.GENERATIVE_UI_SYSTEM_PROMPT, visualPlanning: pv.PHASE1_PROGRESSIVE_PROMPT }
const chat = (interactive, staged) => p.composeChatSystemPrompt('base', { interactive, staged, python: false, search: false }, defaults)
const items = ['first', 'second'].map(id => ({ id, kind: 'ui', title: id, goal: 'demo' }))
const request = targetIds => pv.buildVisualPhaseRequest({
  model: 'deepseek-flash', baseSystem: 'base', question: 'demo', answerText: 'demo',
  spec: { version: 1, items }, targetIds,
})
const memory = new Map()
globalThis.localStorage = {
  getItem: k => memory.get(k) ?? null,
  setItem: (k, v) => memory.set(k, v),
  removeItem: k => memory.delete(k),
}
for (const custom of [null, 'LOCAL_TEST_ONLY', '', null]) {
  assert.ok(p.savePrompt('interactive', custom))
  const full = custom ?? defaults.interactive
  const partial = custom ?? ui.GENERATIVE_UI_RENDERING_PROMPT
  const delivery = request()
  const retry = request(['second'])
  assert.equal(retry.system, delivery.system)
  assert.ok(!retry.messages[0].content.includes('DS_VISUAL_ITEM: first'))
  assert.ok(retry.messages[0].content.includes('DS_VISUAL_ITEM: second'))
  assert.ok(chat(true, true).includes(defaults.visualPlanning))
  for (const value of [defaults.interactive, ui.GENERATIVE_UI_RENDERING_PROMPT, 'LOCAL_TEST_ONLY']) {
    assert.equal(chat(true, false).includes(value), full.includes(value))
    assert.equal(delivery.system.includes(value), partial.includes(value))
    assert.ok(!chat(false, false).includes(value))
  }
  assert.ok(!chat(true, true).includes('LOCAL_TEST_ONLY'))
  console.log(custom ?? 'default', 'OK')
}
