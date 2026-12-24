/**
 * 宿主侧轻量网页与 PDF 正文提取（read_url 客户端工具的后端）：
 * - 严格 SSRF 防护：拦截回环、内网、链路本地与保留地址，重定向逐跳复验；
 * - 支持 HTML/文本/JSON/XML（最高 4 MiB）与 PDF 文档（最高 32 MiB，如 arXiv PDF）；
 * - 正文单次最多返回 48,000 字符，支持 offset 翻页及 PDF page_start/page_end 按页读取；
 * - 独立于 DeepSeek 服务端 deepseek_read_url，不触发 32k 上下文限制。
 */
import { spawn } from 'node:child_process'
import { lookup } from 'node:dns/promises'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'

export const MAX_FETCH_BYTES = 4 * 1024 * 1024
export const MAX_PDF_BYTES = 32 * 1024 * 1024
export const MAX_EXTRACTED_CHARS = 48_000
export const MAX_ALLOWED_CHARS = 64_000
export const FETCH_TIMEOUT_MS = 30_000
const MAX_REDIRECTS = 5

const BLOCKED_HOSTNAMES = new Set(['localhost', 'localhost.localdomain', 'ip6-localhost', 'ip6-loopback'])

/** 判断 IPv4/IPv6 地址是否属于内网、回环、链路本地或保留网段。 */
export function isPrivateIp(rawIp) {
  if (typeof rawIp !== 'string') return true
  const ip = rawIp.trim().toLowerCase().replace(/^\[|\]$/gu, '')
  if (!ip) return true

  // IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1)
  const v4Mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/u)
  if (v4Mapped) return isPrivateIp(v4Mapped[1])

  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number)
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true
    const [a, b] = parts
    if (a === 0 || a === 10 || a === 127) return true
    if (a === 100 && b >= 64 && b <= 127) return true // CGNAT 100.64.0.0/10
    if (a === 169 && b === 254) return true // Link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true
    if (a === 192 && b === 168) return true
    if (a === 198 && (b === 18 || b === 19)) return true // Benchmark
    if (a >= 224) return true // Multicast & reserved
    return false
  }

  if (net.isIPv6(ip)) {
    if (ip === '::' || ip === '::1') return true
    const first = ip.split(':')[0] || '0'
    if (first.startsWith('fc') || first.startsWith('fd')) return true // Unique local fc00::/7
    if (first.startsWith('fe8') || first.startsWith('fe9') || first.startsWith('fea') || first.startsWith('feb')) return true // Link-local fe80::/10
    if (first.startsWith('ff')) return true // Multicast
    return false
  }

  return true
}

/** 校验 URL 协议与主机名，并在需要时通过 DNS 解析检查目标 IP。 */
export async function validateFetchUrl(rawUrl, { resolveDns = true } = {}) {
  let parsed
  try {
    parsed = new URL(String(rawUrl ?? '').trim())
  } catch {
    throw new Error('无效的网页链接')
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('只支持读取 http 或 https 链接')
  }
  if (parsed.username || parsed.password) {
    throw new Error('不支持包含认证信息的链接')
  }
  const host = parsed.hostname.toLowerCase().replace(/\.$/u, '')
  if (!host || BLOCKED_HOSTNAMES.has(host) || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('不允许访问本机或内网地址')
  }
  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new Error('不允许访问本机或内网 IP')
    return parsed
  }
  if (resolveDns) {
    let records
    try {
      records = await lookup(host, { all: true })
    } catch {
      throw new Error('无法解析目标域名')
    }
    if (!Array.isArray(records) || records.length === 0) {
      throw new Error('无法解析目标域名')
    }
    for (const record of records) {
      if (isPrivateIp(record.address)) {
        throw new Error('目标域名解析到内网或保留地址，已拒绝访问')
      }
    }
  }
  return parsed
}

function decodeHtmlEntities(text) {
  return text
    .replace(/&nbsp;/giu, ' ')
    .replace(/&amp;/giu, '&')
    .replace(/&lt;/giu, '<')
    .replace(/&gt;/giu, '>')
    .replace(/&quot;/giu, '"')
    .replace(/&#39;|&apos;/giu, "'")
    .replace(/&#(\d+);/gu, (_, code) => {
      const n = Number(code)
      return n >= 32 && n <= 0x10ffff ? String.fromCodePoint(n) : ''
    })
    .replace(/&#x([0-9a-f]+);/giu, (_, hex) => {
      const n = Number.parseInt(hex, 16)
      return n >= 32 && n <= 0x10ffff ? String.fromCodePoint(n) : ''
    })
}

/** 从 HTML 中提取标题与可读正文，去除脚本、样式和冗余导航，并支持 offset 翻页切片。 */
export function extractReadableText(
  raw,
  contentType = 'text/html',
  maxChars = MAX_EXTRACTED_CHARS,
  offset = 0
) {
  const input = String(raw ?? '')
  const lowerType = String(contentType ?? '').toLowerCase()
  const safeOffset = Math.max(0, Math.floor(Number(offset) || 0))
  const safeMax = Math.max(1000, Math.min(MAX_ALLOWED_CHARS, Math.floor(Number(maxChars) || MAX_EXTRACTED_CHARS)))

  let title = ''
  let fullText = ''

  if (!lowerType.includes('html')) {
    fullText = input.trim()
  } else {
    const titleMatch = input.match(/<title[^>]*>([\s\S]*?)<\/title>/iu)
    title = titleMatch ? decodeHtmlEntities(titleMatch[1]).replace(/\s+/gu, ' ').trim() : ''

    let scope = input
    const mainMatch = input.match(/<(?:article|main)\b[^>]*>([\s\S]*?)<\/(?:article|main)>/iu)
    if (mainMatch && mainMatch[1].replace(/<[^>]+>/gu, '').trim().length >= 200) {
      scope = mainMatch[1]
    } else {
      const bodyMatch = input.match(/<body\b[^>]*>([\s\S]*?)<\/body>/iu)
      if (bodyMatch) scope = bodyMatch[1]
    }

    let cleaned = scope
      .replace(/<!--[\s\S]*?-->/gu, ' ')
      .replace(/<(script|style|noscript|svg|template|iframe|canvas)\b[^>]*>[\s\S]*?<\/\1>/giu, ' ')
      .replace(/<(nav|footer|aside)\b[^>]*>[\s\S]*?<\/\1>/giu, ' ')
      .replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/giu, (_, level, body) => `\n\n${'#'.repeat(Number(level))} ${body}\n`)
      .replace(/<li\b[^>]*>/giu, '\n- ')
      .replace(/<(?:p|div|section|br|tr|blockquote|pre)\b[^>]*\/?>/giu, '\n')
      .replace(/<t[dh]\b[^>]*>/giu, ' | ')
      .replace(/<[^>]+>/gu, '')

    fullText = decodeHtmlEntities(cleaned)
      .replace(/\r\n?/gu, '\n')
      .replace(/[ \t]+\n/gu, '\n')
      .replace(/\n{3,}/gu, '\n\n')
      .replace(/[ \t]{2,}/gu, ' ')
      .trim()
  }

  const totalChars = fullText.length
  const slice = fullText.slice(safeOffset, safeOffset + safeMax)
  const nextOffset = safeOffset + slice.length < totalChars ? safeOffset + slice.length : null
  return {
    title,
    content: slice,
    offset: safeOffset,
    totalChars,
    truncated: nextOffset !== null,
    nextOffset,
  }
}

async function readLimitedBuffer(response, maxBytes) {
  const reader = response.body?.getReader()
  if (!reader) return Buffer.alloc(0)
  const chunks = []
  let total = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      const chunk = Buffer.from(value)
      const remain = maxBytes - total
      if (remain <= 0) break
      const kept = chunk.subarray(0, remain)
      chunks.push(kept)
      total += kept.length
      if (total >= maxBytes) break
    }
  } finally {
    await reader.cancel().catch(() => undefined)
  }
  return Buffer.concat(chunks)
}

export function inferPdfFilename(urlObj, contentDisposition = '') {
  const dispMatch = /filename\*?=(?:UTF-8''|")?([^";\r\n]+)/iu.exec(String(contentDisposition ?? ''))
  if (dispMatch?.[1]) {
    try {
      const decoded = decodeURIComponent(dispMatch[1].replace(/"$/u, '').trim())
      if (decoded) return decoded.toLowerCase().endsWith('.pdf') ? decoded : `${decoded}.pdf`
    } catch {
      // ignore
    }
  }
  const seg = urlObj.pathname.split('/').filter(Boolean).pop() || 'document'
  const clean = seg.replace(/[^a-zA-Z0-9._-]/gu, '_')
  return clean.toLowerCase().endsWith('.pdf') ? clean : `${clean}.pdf`
}

function hasProxyEnv() {
  return Boolean(
    process.env.HTTPS_PROXY || process.env.https_proxy ||
    process.env.HTTP_PROXY || process.env.http_proxy ||
    process.env.ALL_PROXY || process.env.all_proxy
  )
}

function curlBinary() {
  if (process.platform === 'win32') {
    const root = process.env.SystemRoot || 'C:\\Windows'
    return path.join(root, 'System32', 'curl.exe')
  }
  return '/usr/bin/curl'
}

/** 在配置了代理时，通过系统 curl 发起请求（自动兼容 HTTP/HTTPS/SOCKS5 代理，禁用自动重定向由上层逐跳做 SSRF 校验）。 */
async function curlFetch(url, { headers = {}, signal, proxyUrl = '' } = {}) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'gptchat-fetch-'))
  const headerFile = path.join(dir, 'headers.txt')
  const args = [
    '-q', '--silent', '--show-error',
    '--proto', '=http,https',
    '--max-time', String(Math.ceil(FETCH_TIMEOUT_MS / 1000)),
    '--max-filesize', String(MAX_PDF_BYTES),
    '--dump-header', headerFile,
    '--output', '-',
  ]
  if (proxyUrl) {
    args.push('--proxy', proxyUrl)
  }
  for (const [k, v] of Object.entries(headers)) {
    args.push('-H', `${k}: ${v}`)
  }
  args.push(url)

  try {
    const { body, stderr, code } = await new Promise((resolve, reject) => {
      const child = spawn(curlBinary(), args, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
      const chunks = []
      let total = 0
      const errChunks = []
      const onAbort = () => child.kill('SIGKILL')
      signal?.addEventListener('abort', onAbort, { once: true })
      if (signal?.aborted) onAbort()
      child.stdout.on('data', (chunk) => {
        const remain = MAX_PDF_BYTES - total
        if (remain > 0) {
          const kept = chunk.subarray(0, remain)
          chunks.push(kept)
          total += kept.length
        }
      })
      child.stderr.on('data', (chunk) => errChunks.push(chunk))
      child.on('error', reject)
      child.once('close', (exitCode) => {
        signal?.removeEventListener('abort', onAbort)
        resolve({
          body: Buffer.concat(chunks),
          stderr: Buffer.concat(errChunks).toString('utf8').trim(),
          code: exitCode ?? -1,
        })
      })
    })
    if (signal?.aborted) throw new Error('请求已取消或超时')
    if (code !== 0) throw new Error(stderr || `curl 抓取失败（退出码 ${code}）`)

    const rawHeaders = await readFile(headerFile, 'utf8').catch(() => '')
    // 代理 CONNECT 隧道会先输出一段 HTTP/1.1 200 Connection established，取最后一段真实响应头
    const blocks = rawHeaders.trim().split(/\r?\n\r?\n/u).filter(Boolean)
    const lastBlock = blocks[blocks.length - 1] || ''
    const lines = lastBlock.split(/\r?\n/u)
    const statusMatch = /^HTTP\/[\d.]+\s+(\d{3})/iu.exec(lines[0] || '')
    const status = statusMatch ? Number(statusMatch[1]) : 200
    const respHeaders = new Headers()
    for (let i = 1; i < lines.length; i += 1) {
      const colon = lines[i].indexOf(':')
      if (colon > 0) {
        respHeaders.append(lines[i].slice(0, colon).trim(), lines[i].slice(colon + 1).trim())
      }
    }
    return new Response(body, { status, headers: respHeaders })
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => undefined)
  }
}

export async function fetchReadableUrl(
  rawUrl,
  {
    signal,
    fetchImpl = fetch,
    resolveDns = true,
    offset = 0,
    maxChars = MAX_EXTRACTED_CHARS,
    pageStart,
    pageEnd,
    pdfHandler,
    proxyUrl = '',
  } = {}
) {
  let currentUrl = await validateFetchUrl(rawUrl, { resolveDns })
  const controller = new AbortController()
  const onAbort = () => controller.abort()
  signal?.addEventListener('abort', onAbort, { once: true })
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)

  try {
    const effectiveProxy = typeof proxyUrl === 'string' ? proxyUrl.trim() : ''
    const useCurl = fetchImpl === fetch && (Boolean(effectiveProxy) || hasProxyEnv())
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      const reqHeaders = {
        'user-agent': 'Mozilla/5.0 (compatible; GPTChat/3.0; +https://deepseek.com)',
        accept: 'text/html,application/xhtml+xml,application/pdf,text/plain,text/markdown,application/json;q=0.9,*/*;q=0.1',
        'accept-language': 'zh-CN,zh;q=0.9,en;q=0.8',
      }
      let response
      try {
        response = useCurl
          ? await curlFetch(currentUrl.href, { headers: reqHeaders, signal: controller.signal, proxyUrl: effectiveProxy })
          : await fetchImpl(currentUrl.href, {
              method: 'GET',
              redirect: 'manual',
              signal: controller.signal,
              headers: reqHeaders,
            })
      } catch (err) {
        if (controller.signal.aborted && !signal?.aborted) {
          throw new Error(
            effectiveProxy || hasProxyEnv()
              ? '连接目标网页超时，请检查代理是否可用，或将 PDF 下载后直接拖入聊天框'
              : '连接目标网页超时；若是海外论文或网站且未开启代理，可将 PDF 下载后直接拖入聊天框，或在「设置 → 实验性功能 → 网络代理」中填写代理'
          )
        }
        throw err
      }

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location')
        await response.body?.cancel().catch(() => undefined)
        if (!location) throw new Error(`网页重定向缺少目标地址（HTTP ${response.status}）`)
        if (hop === MAX_REDIRECTS) throw new Error('网页重定向次数过多')
        const nextUrl = new URL(location, currentUrl)
        currentUrl = await validateFetchUrl(nextUrl.href, { resolveDns })
        continue
      }

      if (!response.ok) {
        await response.body?.cancel().catch(() => undefined)
        throw new Error(`目标网页返回 HTTP ${response.status}`)
      }

      const contentType = response.headers.get('content-type') || 'text/html'
      const lowerType = contentType.toLowerCase()
      const looksLikePdf = lowerType.includes('application/pdf')
        || (lowerType.includes('octet-stream') && /\.pdf(?:$|\?)|\/pdf\//iu.test(currentUrl.pathname))

      if (looksLikePdf) {
        const buffer = await readLimitedBuffer(response, MAX_PDF_BYTES)
        const isPdfMagic = buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-'
        if (!isPdfMagic) {
          throw new Error('目标链接返回的不是有效的 PDF 文件')
        }
        const filename = inferPdfFilename(currentUrl, response.headers.get('content-disposition') ?? '')
        if (typeof pdfHandler === 'function') {
          const handled = await pdfHandler({
            url: currentUrl.href,
            filename,
            buffer,
            offset,
            maxChars,
            pageStart,
            pageEnd,
            signal: controller.signal,
          })
          return {
            ok: true,
            kind: 'pdf',
            url: currentUrl.href,
            title: handled.title || filename,
            filename,
            ...handled,
          }
        }
        return {
          ok: true,
          kind: 'pdf',
          url: currentUrl.href,
          title: filename,
          filename,
          content: `[PDF 已下载：${filename}，大小 ${buffer.length} 字节；请启用本地 Python 沙箱以提取正文]`,
          truncated: false,
          offset: 0,
          totalChars: 0,
          nextOffset: null,
        }
      }

      const allowed = lowerType.includes('text/')
        || lowerType.includes('html')
        || lowerType.includes('json')
        || lowerType.includes('xml')
      if (!allowed) {
        await response.body?.cancel().catch(() => undefined)
        throw new Error(`不支持直接读取该内容类型（${contentType.split(';')[0]}）`)
      }

      const buf = await readLimitedBuffer(response, MAX_FETCH_BYTES)
      const extracted = extractReadableText(buf.toString('utf8'), contentType, maxChars, offset)
      return {
        ok: true,
        kind: lowerType.includes('html') ? 'html' : 'text',
        url: currentUrl.href,
        ...extracted,
      }
    }
    throw new Error('网页重定向次数过多')
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }
}
