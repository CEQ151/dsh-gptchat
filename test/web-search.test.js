import assert from 'node:assert/strict'
import test from 'node:test'

import {
  SEARCH_TOOL,
  buildSearchRequest,
  describeSearchError,
  parseSearchResponse,
} from '../src/web-search.js'

test('搜索请求声明服务端搜索工具，不带思考', () => {
  const body = buildSearchRequest('DeepSeek V4.1 release notes')
  assert.deepEqual(body.tools, [SEARCH_TOOL])
  assert.equal(body.thinking.type, 'disabled')
  assert.equal(body.messages[0].role, 'user')
  assert.match(body.messages[0].content[0].text, /DeepSeek V4\.1 release notes/)
  assert.equal(body.stream, undefined)
})

test('搜索结果按 URL 去重、截断摘要并取发布时间', () => {
  const body = {
    content: [
      {
        type: 'web_search_tool_result',
        content: [
          { type: 'web_search_result', title: ' A ', url: 'https://a.example', snippet: 's1', page_age: '2026-09-10' },
          { type: 'web_search_result', title: 'A again', url: 'https://a.example', snippet: 's2' },
          { type: 'web_search_result', title: 'B', url: 'https://b.example', snippet: '', citations: [{ cited_text: 'cited' }] },
        ],
      },
    ],
  }
  assert.deepEqual(parseSearchResponse(body), [
    { title: 'A', url: 'https://a.example', snippet: 's1', publishedAt: '2026-09-10' },
    { title: 'B', url: 'https://b.example', snippet: 'cited', publishedAt: null },
  ])
})

test('搜索结果数量与摘要长度受上限约束', () => {
  const items = Array.from({ length: 20 }, (_, index) => ({
    type: 'web_search_result',
    title: `t${index}`,
    url: `https://e${index}.example`,
    snippet: 'x'.repeat(900),
  }))
  const results = parseSearchResponse({ content: [{ type: 'web_search_tool_result', content: items }] }, { maxResults: 3, maxSnippetChars: 10 })
  assert.equal(results.length, 3)
  assert.equal(results[0].snippet.length, 10)
})

test('没有搜索结果的响应返回空数组，认证失败给出登录提示', () => {
  assert.deepEqual(parseSearchResponse({ content: [{ type: 'text', text: 'hi' }] }), [])
  assert.match(describeSearchError(401, '{}'), /重新登录/)
  assert.match(describeSearchError(500, '{"error":{"message":"boom"}}'), /HTTP 500.*boom/)
})
