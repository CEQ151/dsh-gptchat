import assert from 'node:assert/strict'
import test from 'node:test'
import {
  extractReadableText,
  fetchReadableUrl,
  inferPdfFilename,
  isPrivateIp,
  validateFetchUrl,
} from '../src/web-fetch.js'

test('isPrivateIp 拦截回环、内网、链路本地与保留地址，放行公网 IP', () => {
  for (const blocked of [
    '127.0.0.1',
    '10.0.0.1',
    '172.16.5.1',
    '192.168.1.10',
    '169.254.169.254',
    '100.64.0.1',
    '0.0.0.0',
    '::1',
    'fc00::1',
    'fe80::1',
    '::ffff:127.0.0.1',
    '::ffff:192.168.0.1',
  ]) {
    assert.equal(isPrivateIp(blocked), true, `应拦截 ${blocked}`)
  }
  for (const allowed of ['8.8.8.8', '1.1.1.1', '93.184.216.34', '2606:2800:220:1:248:1893:25c8:1946']) {
    assert.equal(isPrivateIp(allowed), false, `应放行 ${allowed}`)
  }
})

test('validateFetchUrl 拒绝非 http(s)、认证链接与本机/内网目标', async () => {
  await assert.rejects(() => validateFetchUrl('file:///etc/passwd', { resolveDns: false }), /http/u)
  await assert.rejects(() => validateFetchUrl('http://user:pass@example.com', { resolveDns: false }), /认证/u)
  await assert.rejects(() => validateFetchUrl('http://localhost:8080/a', { resolveDns: false }), /内网|本机/u)
  await assert.rejects(() => validateFetchUrl('http://127.0.0.1/secret', { resolveDns: false }), /内网|本机/u)
  await assert.rejects(() => validateFetchUrl('http://169.254.169.254/latest/meta-data/', { resolveDns: false }), /内网|本机/u)
  await assert.rejects(() => validateFetchUrl('http://printer.local/', { resolveDns: false }), /内网|本机/u)
  const ok = await validateFetchUrl('https://93.184.216.34/doc', { resolveDns: false })
  assert.equal(ok.href, 'https://93.184.216.34/doc')
})

test('extractReadableText 优先提取主体内容并剥离脚本、样式与导航', () => {
  const html = `<!doctype html>
    <html>
      <head><title>测试页面 &amp; 指南</title><style>body{color:red}</style></head>
      <body>
        <nav>首页 | 登录</nav>
        <article>
          <h1>主标题</h1>
          <p>这是一段超过两百字的正文测试内容。${'深度学习与科学计算在现代科研中扮演着重要角色。'.repeat(12)}</p>
          <script>alert("xss")</script>
          <ul><li>要点一</li><li>要点二</li></ul>
        </article>
        <footer>版权所有</footer>
      </body>
    </html>`
  const extracted = extractReadableText(html, 'text/html; charset=utf-8', 1000)
  assert.equal(extracted.title, '测试页面 & 指南')
  assert.match(extracted.content, /# 主标题/u)
  assert.match(extracted.content, /- 要点一/u)
  assert.doesNotMatch(extracted.content, /alert\("xss"\)/u)
  assert.doesNotMatch(extracted.content, /首页 \| 登录/u)
  assert.doesNotMatch(extracted.content, /版权所有/u)
})

test('fetchReadableUrl 拦截重定向至内网地址并支持正常抓取', async () => {
  await assert.rejects(
    () => fetchReadableUrl('https://93.184.216.34/start', {
      resolveDns: false,
      fetchImpl: async () => new Response(null, { status: 302, headers: { location: 'http://127.0.0.1:9000/admin' } }),
    }),
    /内网|本机/u
  )

  const res = await fetchReadableUrl('https://93.184.216.34/article', {
    resolveDns: false,
    fetchImpl: async () => new Response('<html><head><title>Doc</title></head><body><p>Hello world</p></body></html>', {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    }),
  })
  assert.equal(res.ok, true)
  assert.equal(res.title, 'Doc')
  assert.equal(res.content, 'Hello world')
})

test('extractReadableText 支持长文档 offset 翻页切片且不丢字', () => {
  const body = '段落甲。'.repeat(400) + '段落乙。'.repeat(400)
  const page1 = extractReadableText(body, 'text/plain', 1500, 0)
  assert.equal(page1.truncated, true)
  assert.equal(page1.offset, 0)
  assert.equal(page1.nextOffset, 1500)
  const page2 = extractReadableText(body, 'text/plain', 1500, page1.nextOffset)
  assert.equal(page2.offset, 1500)
  const page3 = extractReadableText(body, 'text/plain', 1500, page2.nextOffset)
  assert.equal(page3.truncated, false)
  assert.equal(page1.content + page2.content + page3.content, body)
})

test('fetchReadableUrl 原生支持 PDF 链接（含 arXiv 无扩展名路径）并拒绝伪 PDF', async () => {
  assert.equal(inferPdfFilename(new URL('https://arxiv.org/pdf/2609.35561')), '2609.35561.pdf')
  assert.equal(
    inferPdfFilename(new URL('https://example.com/dl'), 'attachment; filename="paper.pdf"'),
    'paper.pdf'
  )

  const fakePdf = Buffer.from('%PDF-1.4\n%mock pdf content\n', 'ascii')
  let received = null
  const res = await fetchReadableUrl('https://93.184.216.34/pdf/2609.35561', {
    resolveDns: false,
    fetchImpl: async () => new Response(fakePdf, {
      status: 200,
      headers: { 'content-type': 'application/pdf' },
    }),
    pdfHandler: async (payload) => {
      received = payload
      return {
        title: 'RSI-Master',
        savedPath: 'input/2609.35561.pdf',
        totalPages: 18,
        pageStart: 1,
        pageEnd: 18,
        content: '--- Page 1/18 ---\nPaper body',
        offset: 0,
        totalChars: 28,
        truncated: false,
        nextOffset: null,
      }
    },
  })
  assert.equal(res.ok, true)
  assert.equal(res.kind, 'pdf')
  assert.equal(res.savedPath, 'input/2609.35561.pdf')
  assert.equal(res.totalPages, 18)
  assert.equal(received.filename, '2609.35561.pdf')
  assert.equal(received.buffer.equals(fakePdf), true)

  await assert.rejects(
    () => fetchReadableUrl('https://93.184.216.34/pdf/broken', {
      resolveDns: false,
      fetchImpl: async () => new Response('<html>not a pdf</html>', {
        status: 200,
        headers: { 'content-type': 'application/pdf' },
      }),
    }),
    /不是有效的 PDF/u
  )
})
