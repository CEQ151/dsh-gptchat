/**
 * 宿主侧的联网搜索：用 DSH 账号令牌或 API Key 调 DeepSeek 的服务端搜索工具，
 * 把结果压缩成标题/链接/摘要，交给前端作为 tool_result 文本。
 *
 * 搜索工具本身不计费（2026-11-18 起），结果按模型 token 用量计费。
 */

/** 服务端搜索工具声明（Anthropic 标准工具名）。 */
export const SEARCH_TOOL = {
  type: 'web_search_20250305',
  name: 'web_search',
  max_uses: 5,
}

/** 单次搜索返回给模型的最大结果数与摘要长度。 */
export const MAX_RESULTS = 8
export const MAX_SNIPPET_CHARS = 400

/** 搜索请求体：一次独立的 Messages 调用，不带思考。 */
export function buildSearchRequest(query, model = 'deepseek-flash', maxTokens = 4096) {
  return {
    model,
    max_tokens: maxTokens,
    thinking: { type: 'disabled' },
    tools: [SEARCH_TOOL],
    messages: [
      {
        role: 'user',
        content: [{ type: 'text', text: `Perform a web search for the query: ${query}` }],
      },
    ],
  }
}

const trim = (value) => (typeof value === 'string' ? value.trim() : '')

const firstSnippet = (item) => {
  const direct = trim(item?.snippet)
  if (direct !== '') return direct
  const citations = Array.isArray(item?.citations) ? item.citations : []
  for (const citation of citations) {
    const cited = trim(citation?.cited_text)
    if (cited !== '') return cited
  }
  return ''
}

/**
 * 从 Messages 响应里取搜索结果的标题、链接、摘要与日期，按 URL 去重并截断。
 * @param {unknown} body 非流式 Messages 响应
 */
export function parseSearchResponse(body, { maxResults = MAX_RESULTS, maxSnippetChars = MAX_SNIPPET_CHARS } = {}) {
  const content = Array.isArray(body?.content) ? body.content : []
  const seen = new Set()
  const results = []
  for (const block of content) {
    if (block?.type !== 'web_search_tool_result') continue
    const items = Array.isArray(block.content) ? block.content : []
    for (const item of items) {
      if (item?.type !== 'web_search_result') continue
      const url = trim(item.url)
      if (url === '' || seen.has(url)) continue
      seen.add(url)
      results.push({
        title: trim(item.title),
        url,
        snippet: firstSnippet(item).slice(0, maxSnippetChars),
        publishedAt: trim(item.page_age) === '' ? null : trim(item.page_age),
      })
      if (results.length >= maxResults) return results
    }
  }
  return results
}

/** 从上游错误响应里取一句可读的报错。 */
export function describeSearchError(status, text) {
  let detail = ''
  try {
    const parsed = JSON.parse(text)
    detail = typeof parsed?.error === 'string' ? parsed.error : trim(parsed?.error?.message) || trim(parsed?.message)
  } catch {
    detail = trim(text).slice(0, 200)
  }
  return status === 401 || status === 403
    ? '联网搜索需要重新登录 DSH 的 DeepSeek 账户'
    : `联网搜索失败（HTTP ${status}）${detail === '' ? '' : `：${detail}`}`
}
