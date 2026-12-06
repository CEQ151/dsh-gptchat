/**
 * `/webchat` 的 HTTP 面：
 *   - 静态资源：托管官方 chat-demo 的构建产物（只打了品牌与转发落点的补丁）；
 *   - 接口转发：浏览器不持有 API Key，由宿主用 DSH 的账户凭据代发；
 *   - 自检：把浏览器实际会走的几条路径跑一遍。
 *
 * 网页版有自己的一套存储（上游的 IndexedDB），与 DSH 会话互不相干——
 * 这是产品决定：两边的系统提示词和工具都不同，混合只会让双方都失真。
 *
 * 注意：DSH 的 `resource` 路由只接 GET/HEAD，聊天是 POST，所以用 `handler`。
 */
import fs from 'node:fs'
import { randomBytes } from 'node:crypto'
import path from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'
import { DEFAULT_BASE_URL, TOKEN_HEADER, apiRoot, isInside } from './protocol.js'
import { ackPending, listPending, readDshSession, stageImport } from './dsh-import.js'
import { executePython, probePythonSandbox } from './sandbox.js'
import { startPythonRuntime } from './python-runtime.js'
import { runWebSyncAction } from './web-sync-actions.js'
import { webArchivePath, webFetchFile } from './web-sync-store.js'
import { buildSearchRequest, describeSearchError, parseSearchResponse } from './web-search.js'
import { PROVIDER_ROUTES, mergeModelCatalog, parseModelRef, resolveGatewayKey, stripDeepseekExtensions } from './models.js'

/** 构建产物位置（包内自带，安装即可用）。 */
const DIST = fileURLToPath(new URL('../webview/dist/', import.meta.url))

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.map': 'application/json; charset=utf-8',
}

const MAX_BODY = 64 * 1024 * 1024

/**
 * 页面启动前把"已经登录"的状态铺好：网页版要一个 API Key 才肯进主界面，
 * 这里塞一个占位值，真正的鉴权由宿主转发时完成。
 */
const BOOTSTRAP = `<script>(function(){try{var s=window.localStorage;
if(!s.getItem('chat-demo:api-key'))s.setItem('chat-demo:api-key','dsh');
if(!s.getItem('chat-demo:locale'))s.setItem('chat-demo:locale','zh-CN');
if(!s.getItem('chat-demo:thinking'))s.setItem('chat-demo:thinking','true');
}catch(e){}})();</script>`

/** 统一 JSON 响应。 */
export function sendJson(res, value, status = 200) {
  const body = JSON.stringify(value)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
  })
  res.end(body)
}

/** 读取请求体。 */
export async function readBody(req, maxBytes = MAX_BODY) {
  const chunks = []
  let total = 0
  for await (const chunk of req) {
    total += chunk.length
    if (total > maxBytes) throw new Error('请求体过大')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

/** 读取并解析 JSON 请求体。 */
async function readJsonBody(req, maxBytes) {
  const raw = await readBody(req, maxBytes)
  if (raw.length === 0) return {}
  return JSON.parse(raw.toString('utf8'))
}
/** 读取入口页并注入引导脚本；每次现读，避免插件升级后仍引用旧的资源名。 */
function readIndex(runtimeToken) {
  const html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8')
  const runtime = runtimeToken ? `<meta name="dsh-gptchat-runtime" content="${runtimeToken}">` : ''
  return html.replace(/<head>/iu, `<head>${runtime}${BOOTSTRAP}`)
}

async function sendFile(res, file) {
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404).end('not found')
    return
  }
  const type = MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream'
  res.writeHead(200, { 'content-type': type, 'content-length': fs.statSync(file).size })
  await pipeline(fs.createReadStream(file), res)
}

/** DSH 里模型设置默认使用的凭据名；安装可自定义 apiKeyEnv，优先按设置里的名字取。 */
const DEFAULT_API_KEY_REF = 'DEEPSEEK_API_KEY'

/** 从 DSH 设置描述里找 DeepSeek API Key 提供方配置的凭据名。 */
function findApiKeyRef(ctx) {
  try {
    const descriptors = ctx.get('settings')?.describe?.() ?? []
    const stack = descriptors.map(descriptor => descriptor?.value)
    while (stack.length > 0) {
      const value = stack.pop()
      if (value === null || typeof value !== 'object') continue
      for (const [key, entry] of Object.entries(value)) {
        if (/apikeyenv/iu.test(key) && typeof entry === 'string' && entry.length > 0) return entry
        if (entry !== null && typeof entry === 'object') stack.push(entry)
      }
    }
  } catch {
    // 设置服务不可读时退回约定名
  }
  return DEFAULT_API_KEY_REF
}

/** 解析一次上游请求的鉴权头：账户登录用 x-dsh-auth-token，API Key 路由用 x-api-key。 */
export async function resolveUpstreamAuth(ctx, baseURL) {
  const token = await ctx.get('deepseekAccount')?.resolveToken(baseURL)
  if (token !== undefined) return { source: 'account', headers: { [TOKEN_HEADER]: token } }
  const ref = findApiKeyRef(ctx)
  let key
  try {
    const hit = await ctx.get('credentials')?.resolve(ref)
    key = hit?.value
  } catch {
    key = undefined
  }
  if (key === undefined || key.length === 0) {
    const ambient = process.env[ref]
    if (typeof ambient === 'string' && ambient.length > 0) key = ambient
  }
  if (key === undefined || key.length === 0) return undefined
  return { source: 'api-key', headers: { 'x-api-key': key } }
}

/**
 * 面板模型目录：只列出能直接转发 Anthropic Messages 的 provider。
 * 模型标识是 `provider/model`，转发时按 provider 选择落点与凭据。
 */
async function listPanelModels(ctx) {
  const llm = ctx.get('llm')
  if (llm === undefined || typeof llm.listProviders !== 'function') return []
  const catalogs = []
  for (const provider of llm.listProviders()) {
    if (typeof provider?.id !== 'string' || !Object.hasOwn(PROVIDER_ROUTES, provider.id)) continue
    try {
      const models = await llm.listModels(provider.id)
      catalogs.push({ provider: provider.id, models })
    } catch {
      // 单个 provider 的目录不可用时跳过，不影响其他模型
    }
  }
  return mergeModelCatalog(catalogs)
}

/** 解析这次请求的模型路由；不认识的 provider 返回 undefined。 */
function resolveRequestRoute(ctx, modelValue, config) {
  const parsed = parseModelRef(modelValue)
  if (parsed === undefined) {
    return { kind: 'deepseek', model: modelValue, baseURL: config.baseURL || process.env.DEEPSEEK_BASE_URL || DEFAULT_BASE_URL }
  }
  const route = PROVIDER_ROUTES[parsed.provider]
  if (route === undefined) return undefined
  if (route.kind === 'deepseek') {
    return { kind: 'deepseek', model: parsed.id, baseURL: config.baseURL || process.env.DEEPSEEK_BASE_URL || DEFAULT_BASE_URL }
  }
  return { kind: 'gateway', model: parsed.id, baseURL: route.baseURL, route }
}

/** 上游请求原样转发，鉴权换成 DSH 的账户凭据或 API Key；SSE 直接透传。 */
export async function proxyMessages(ctx, config, req, res) {
  const controller = new AbortController()
  const onClose = () => {
    if (!res.writableEnded) controller.abort()
  }
  res.on('close', onClose)
  try {
    const raw = await readBody(req)
    if (controller.signal.aborted) return
    let parsedBody
    try {
      parsedBody = JSON.parse(raw.toString('utf8'))
    } catch {
      sendJson(res, { error: { message: '请求体不是合法 JSON' } }, 400)
      return
    }
    const target = resolveRequestRoute(ctx, parsedBody.model, config)
    if (target === undefined) {
      sendJson(res, { error: { message: `DSH 里没有可用的模型路由：${String(parsedBody.model)}` } }, 400)
      return
    }
    let body
    if (target.kind === 'gateway') {
      const key = await resolveGatewayKey(ctx, target.route)
      if (controller.signal.aborted) return
      if (key === undefined) {
        sendJson(res, { error: { message: '这个模型路由没有配置 API Key：请在 DSH 模型设置里填写' } }, 401)
        return
      }
      parsedBody.model = target.model
      stripDeepseekExtensions(parsedBody)
      body = Buffer.from(JSON.stringify(parsedBody))
      const beta = req.headers['anthropic-beta']
      const session = req.headers['x-dsh-chat-session']
      const upstream = await fetch(`${target.baseURL.replace(/\/+$/u, '')}/v1/messages`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'text/event-stream',
          'anthropic-version': '2023-06-01',
          'x-api-key': key,
          authorization: `Bearer ${key}`,
          ...(typeof beta === 'string' && beta.length > 0 ? { 'anthropic-beta': beta } : {}),
          ...(target.route.sessionHeader
            ? { 'x-opencode-session': typeof session === 'string' && session.length > 0 ? session : randomBytes(16).toString('hex') }
            : {}),
        },
        body,
        signal: controller.signal,
      })
      if (controller.signal.aborted) return
      if (!upstream.ok || upstream.body === null) {
        const text = await upstream.text().catch(() => '')
        if (!res.headersSent) {
          res.writeHead(upstream.status, { 'content-type': 'application/json; charset=utf-8' })
          res.end(text || JSON.stringify({ error: { message: '上游请求失败' } }))
        }
        return
      }
      res.writeHead(200, {
        'content-type': upstream.headers.get('content-type') ?? 'text/event-stream',
        'cache-control': 'no-cache',
        connection: 'keep-alive',
      })
      await pipeline(Readable.fromWeb(upstream.body), res)
      return
    }
    const baseURL = target.baseURL
    const auth = await resolveUpstreamAuth(ctx, baseURL)
    if (controller.signal.aborted) return
    if (auth === undefined) {
      sendJson(res, { error: { message: 'DSH 里没有可用的 DeepSeek 凭据：请登录 DeepSeek 账户，或在模型设置里配置 DeepSeek API Key' } }, 401)
      return
    }
    // DeepSeek 路由要把 provider 前缀去掉再转发；未带前缀时原样发送。
    if (target.model === parsedBody.model) {
      body = raw
    } else {
      parsedBody.model = target.model
      body = Buffer.from(JSON.stringify(parsedBody))
    }
    // 带附件的请求要原样带上浏览器发的 anthropic-beta（files-api-…），
    // 少了它上游会直接 400：Missing or invalid anthropic-beta header。
    const beta = req.headers['anthropic-beta']
    const upstream = await fetch(`${apiRoot(baseURL)}/messages`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'text/event-stream',
        'anthropic-version': '2023-06-01',
        ...(typeof beta === 'string' && beta.length > 0 ? { 'anthropic-beta': beta } : {}),
        ...auth.headers,
      },
      body,
      signal: controller.signal,
    })
    if (controller.signal.aborted) return
    if (!upstream.ok || upstream.body === null) {
      const text = await upstream.text().catch(() => '')
      if (!res.headersSent) {
        res.writeHead(upstream.status, { 'content-type': 'application/json; charset=utf-8' })
        res.end(text || JSON.stringify({ error: { message: '上游请求失败' } }))
      }
      return
    }
    res.writeHead(200, {
      'content-type': upstream.headers.get('content-type') ?? 'text/event-stream',
      'cache-control': 'no-cache',
      connection: 'keep-alive',
    })
    await pipeline(Readable.fromWeb(upstream.body), res)
  } catch (error) {
    if (controller.signal.aborted) return
    throw error
  } finally {
    res.off('close', onClose)
  }
}

/**
 * 联网搜索：用同一份凭据发一次独立的 Messages 请求，只把搜索结果的标题/链接/摘要回给前端。
 * 前端把它当作客户端工具结果，主对话请求因此不带服务端工具，可用满 1M 上下文。
 */
async function proxySearch(ctx, config, req, res) {
  const baseURL = config.baseURL || process.env.DEEPSEEK_BASE_URL || DEFAULT_BASE_URL
  const auth = await resolveUpstreamAuth(ctx, baseURL)
  if (auth === undefined) {
    sendJson(res, { ok: false, error: 'DSH 里没有可用的 DeepSeek 凭据：请登录 DeepSeek 账户，或在模型设置里配置 DeepSeek API Key' }, 401)
    return
  }
  const body = await readJsonBody(req, 16 * 1024)
  const query = typeof body.query === 'string' ? body.query.trim() : ''
  if (query === '' || query.length > 2000) {
    sendJson(res, { ok: false, error: '搜索词为空或过长' }, 400)
    return
  }
  const controller = new AbortController()
  res.on('close', () => {
    if (!res.writableEnded) controller.abort()
  })
  try {
    const upstream = await fetch(`${apiRoot(baseURL)}/messages`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        'anthropic-version': '2023-06-01',
        ...auth.headers,
      },
      body: JSON.stringify(buildSearchRequest(query)),
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(120_000)]),
    })
    const text = await upstream.text()
    if (!upstream.ok) {
      sendJson(res, { ok: false, error: describeSearchError(upstream.status, text) }, 502)
      return
    }
    let parsed
    try {
      parsed = JSON.parse(text)
    } catch {
      sendJson(res, { ok: false, error: '联网搜索返回了无法解析的内容' }, 502)
      return
    }
    sendJson(res, { ok: true, results: parseSearchResponse(parsed) })
  } catch (error) {
    if (!res.headersSent) sendJson(res, { ok: false, error: String(error?.message ?? error) }, 502)
    else res.destroy()
  }
}

/** 附件上传转发：multipart 原样送到官方 Files API。 */
async function proxyFiles(ctx, config, req, res, pathname) {
  const baseURL = config.baseURL || process.env.DEEPSEEK_BASE_URL || DEFAULT_BASE_URL
  const auth = await resolveUpstreamAuth(ctx, baseURL)
  if (auth === undefined) {
    sendJson(res, { error: { message: 'DSH 里没有可用的 DeepSeek 凭据：请登录 DeepSeek 账户，或在模型设置里配置 DeepSeek API Key' } }, 401)
    return
  }
  const suffix = pathname.slice('/webchat/anthropic/v1'.length)
  // Anthropic 兼容的 /anthropic/v1/files 网关对 64MiB 以上请求返回 413；
  // 官方 Files API 根路径能接收 100MiB，因此只在已知官方端点改走根 /files。
  // 自定义兼容网关可能只实现 /anthropic/v1/files，必须保留原路径。
  let officialRoot
  try {
    const parsed = new URL(baseURL)
    if (parsed.hostname === 'api.deepseek.com') {
      officialRoot = parsed.origin
    }
  } catch {
    // 非 URL 配置按自定义网关处理。
  }
  const useRootFiles = officialRoot !== undefined && suffix.startsWith('/files')
  const target = useRootFiles ? `${officialRoot}${suffix}` : `${apiRoot(baseURL)}${suffix}`
  // 优先沿用浏览器发来的 beta 版本，没带时才用已知可用的那个。
  const clientBeta = req.headers['anthropic-beta']
  const headers = {
    'anthropic-version': '2023-06-01',
    'anthropic-beta': typeof clientBeta === 'string' && clientBeta.length > 0 ? clientBeta : 'files-api-2025-04-14',
    ...auth.headers,
  }
  if (useRootFiles && auth.source === 'api-key') {
    headers.authorization = `Bearer ${auth.headers['x-api-key']}`
  }
  const init = { method: req.method, headers }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const contentType = req.headers['content-type']
    if (typeof contentType === 'string') headers['content-type'] = contentType
    const contentLength = req.headers['content-length']
    if (typeof contentLength === 'string') headers['content-length'] = contentLength
    // 官方 Files API 根路径支持 100MiB；流式转发，不把整个 multipart 读进内存。
    init.body = Readable.toWeb(req)
    init.duplex = 'half'
  }
  const upstream = await fetch(target, init)
  const text = await upstream.text()
  res.writeHead(upstream.status, {
    'content-type': upstream.headers.get('content-type') ?? 'application/json; charset=utf-8',
  })
  res.end(text)
}

/** 语音接口转发：ASR 收 multipart、TTS 回 PCM 流，浏览器不持有凭据。 */
async function proxyTools(ctx, config, req, res, pathname) {
  const baseURL = config.baseURL || process.env.DEEPSEEK_BASE_URL || DEFAULT_BASE_URL
  const auth = await resolveUpstreamAuth(ctx, baseURL)
  if (auth === undefined) {
    sendJson(res, { error: { message: 'DSH 里没有可用的 DeepSeek 凭据：请登录 DeepSeek 账户，或在模型设置里配置 DeepSeek API Key' } }, 401)
    return
  }
  const root = baseURL.replace(/\/+$/u, '').replace(/\/anthropic$/u, '')
  const target = `${root}${pathname.slice('/webchat'.length)}`
  const controller = new AbortController()
  res.on('close', () => {
    if (!res.writableEnded) controller.abort()
  })
  const headers = {
    'anthropic-version': '2023-06-01',
    ...auth.headers,
    ...(req.headers.authorization === undefined ? {} : { authorization: req.headers.authorization }),
  }
  const contentType = req.headers['content-type']
  if (typeof contentType === 'string') headers['content-type'] = contentType
  if (typeof req.headers.accept === 'string') headers.accept = req.headers.accept
  const init = { method: req.method, headers, signal: controller.signal }
  if (req.method !== 'GET' && req.method !== 'HEAD') init.body = await readBody(req)
  const upstream = await fetch(target, init)
  res.writeHead(upstream.status, {
    'content-type': upstream.headers.get('content-type') ?? 'application/octet-stream',
    'cache-control': 'no-store',
  })
  if (upstream.body === null) {
    res.end()
    return
  }
  await pipeline(Readable.fromWeb(upstream.body), res)
}

/** 自检：入口页、静态资源、一次真实生成。 */
async function selfTest(ctx, config) {
  const checks = []
  const add = (name, ok, detail) => checks.push({ name, ok, detail })
  try {
    add('index', readIndex().includes('chat-demo:api-key'), `${readIndex().length} bytes`)
  } catch (error) {
    add('index', false, String(error?.message ?? error))
  }
  const main = (() => {
    try {
      return /src="(static\/js\/[^"]+\.js)"/u.exec(readIndex())?.[1]
    } catch {
      return undefined
    }
  })()
  add('static', main !== undefined && fs.existsSync(path.join(DIST, main)), main ?? 'not found')
  try {
    const baseURL = config.baseURL || process.env.DEEPSEEK_BASE_URL || DEFAULT_BASE_URL
    const auth = await resolveUpstreamAuth(ctx, baseURL)
    if (auth === undefined) throw new Error('没有可用的 DeepSeek 凭据：账户未登录且未配置 API Key')
    const response = await fetch(`${apiRoot(baseURL)}/messages`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'text/event-stream',
        'anthropic-version': '2023-06-01',
        ...auth.headers,
      },
      body: JSON.stringify({
        model: auth.source === 'api-key' ? 'deepseek-chat' : 'deepseek-flash',
        messages: [{ role: 'user', content: '只回复两个字：收到' }],
        thinking: { type: 'disabled' },
        stream: true,
      }),
      signal: AbortSignal.timeout(60_000),
    })
    const text = await response.text()
    add('messages', response.ok && text.includes('message_stop'), `${response.status} · ${text.length} bytes`)
  } catch (error) {
    add('messages', false, String(error?.message ?? error))
  }
  return { ok: checks.every(check => check.ok), checks }
}

/**
 * 插件路由不在 DSH 的 /api 信任栅栏内，必须自己调用 Connection 的
 * Host/Origin 校验和浏览器认证；否则任何网页都能借已登录的 DSH 调用转发接口。
 * 桌面 App 自身窗口（dsh-app:）不走浏览器 Cookie，直接放行。
 * @returns {number | undefined} 拒绝状态码，放行时为 undefined
 */
function untrustedRejection(ctx, req) {
  const origin = String(req.headers?.origin ?? '')
  if (origin === 'dsh-app://app') return undefined
  let connection
  try {
    connection = ctx.get('connection')
  } catch {
    return undefined
  }
  if (connection === undefined || typeof connection.requestRejection !== 'function') return undefined
  try {
    return connection.requestRejection(req)
  } catch {
    return 401
  }
}

function sandboxAdmission(ctx, req, token) {
  try {
    const connection = ctx.get('connection')
    if (typeof connection?.requestRejection !== 'function') return 503
    return connection.requestRejection(req) ?? (req.headers['x-dsh-gptchat-runtime'] === token ? undefined : 403)
  } catch {
    return 401
  }
}
/**
 * 建立请求处理器（Node 原生 req/res）。
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {{ baseURL?: string }} config
 * @param {string} home DSH_HOME，用来读 DSH 会话与存放待导入暂存
 */
export function createWebview(ctx, config, home) {
  const runtimeToken = randomBytes(24).toString('base64url')
  return async function handle(req, res) {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    const { pathname } = url
    const method = (req.method ?? 'GET').toUpperCase()
    const isGet = method === 'GET' || method === 'HEAD'

    // 与 DSH 自己的 /api 一样要求可信 Host/Origin 与已登录浏览器凭据。
    const rejection = untrustedRejection(ctx, req)
    if (rejection !== undefined) {
      sendJson(res, { error: { message: rejection === 403 ? '请求来源不受信任' : '需要 DSH 登录' } }, rejection)
      return
    }

    // ---- 官网同步 ----
    if (pathname === '/webchat/api/web-sync/action' && method === 'POST') {
      try {
        const body = await readJsonBody(req)
        sendJson(res, await runWebSyncAction(home, body))
      } catch (error) {
        sendJson(res, { ok: false, error: String(error?.message ?? error) }, 400)
      }
      return
    }
    if (pathname === '/webchat/api/web-sync/archive' && isGet) {
      try {
        const accountId = url.searchParams.get('account') ?? ''
        await sendFile(res, await webArchivePath(home, accountId))
      } catch (error) {
        sendJson(res, { error: String(error?.message ?? error) }, 404)
      }
      return
    }
    if (pathname === '/webchat/api/web-sync/file' && method === 'POST') {
      try {
        const body = await readJsonBody(req)
        const upstream = await webFetchFile(home, String(body.signedPath ?? ''), body.kind === 'p' ? 'p' : 'r')
        const type = upstream.headers.get('content-type') ?? 'application/octet-stream'
        if (!upstream.ok || type.includes('text/html')) {
          const error = upstream.status === 401 || upstream.status === 403
            ? '官网附件需要重新登录'
            : upstream.status === 404
              ? '附件链接已失效'
              : type.includes('text/html')
                ? '官网返回了网页而不是附件'
                : `下载附件失败（HTTP ${upstream.status}）`
          sendJson(res, { error }, 502)
          return
        }
        const length = upstream.headers.get('content-length')
        res.writeHead(200, {
          'content-type': type,
          'cache-control': 'no-store',
          ...(length ? { 'content-length': length } : {}),
        })
        await pipeline(Readable.fromWeb(upstream.body), res)
      } catch (error) {
        if (!res.headersSent) sendJson(res, { error: String(error?.message ?? error) }, 502)
        else res.destroy(error)
      }
      return
    }

    // ---- 从 DSH 一次性导入 ----
    if (pathname === '/webchat/api/import/stage' && method === 'POST') {
      const body = await readJsonBody(req)
      const sessionId = String(body.sessionId ?? '')
      const session = readDshSession(home, sessionId)
      if (session === undefined) {
        sendJson(res, { ok: false, error: '找不到这条会话，或它没有可导入的内容' }, 404)
        return
      }
      const staged = stageImport(home, session)
      sendJson(res, { ok: true, id: session.id, title: session.title, messages: session.messages.length, importId: staged.importId })
      return
    }
    if (pathname === '/webchat/api/import/pending' && isGet) {
      sendJson(res, listPending(home))
      return
    }
    if (pathname === '/webchat/api/import/ack' && method === 'POST') {
      const body = await readJsonBody(req)
      const ids = Array.isArray(body.ids) ? body.ids.map(String) : []
      // 新前端带 imports（含 importId）；兼容旧版只有 ids 的确认请求。
      const imports = Array.isArray(body.imports)
        ? body.imports
        : ids.map(id => ({ id }))
      sendJson(res, { removed: ackPending(home, imports) })
      return
    }
    if (pathname === '/webchat/api/self-test' && isGet) {
      try {
        sendJson(res, await selfTest(ctx, config))
      } catch (error) {
        sendJson(res, { ok: false, error: String(error?.message ?? error) }, 500)
      }
      return
    }

    // 联网搜索：与消息转发同一份凭据，结果按模型 token 计费。
    if (pathname === '/webchat/api/search' && method === 'POST') {
      try {
        await proxySearch(ctx, config, req, res)
      } catch (error) {
        if (!res.headersSent) sendJson(res, { ok: false, error: String(error?.message ?? error) }, 502)
        else res.destroy()
      }
      return
    }

    // Python 操作独立要求宿主认证与同源页面发出的运行标记。
    if (pathname.startsWith('/webchat/api/sandbox/')) {
      const rejection = sandboxAdmission(ctx, req, runtimeToken)
      if (rejection !== undefined) {
        sendJson(res, { state: 'unsupported', error: '当前 DSH 宿主无法认证此 Python 请求' }, rejection)
        return
      }
    }
    if (pathname === '/webchat/api/sandbox/status' && isGet) {
      try {
        sendJson(res, await probePythonSandbox(home))
      } catch (error) {
        sendJson(res, { available: false, error: String(error?.message ?? error) }, 500)
      }
      return
    }
    if (pathname === '/webchat/api/sandbox/setup' && method === 'POST') {
      try {
        const body = await readJsonBody(req, 1024)
        await startPythonRuntime(home, { retry: body.retry === true })
        sendJson(res, await probePythonSandbox(home))
      } catch {
        sendJson(res, { state: 'error', error: '无法启动 Python 环境安装' }, 400)
      }
      return
    }
    if (pathname === '/webchat/api/sandbox/exec' && method === 'POST') {
      const controller = new AbortController()
      res.on('close', () => {
        if (!res.writableEnded) controller.abort()
      })
      try {
        const body = await readJsonBody(req, 256 * 1024)
        const result = await executePython({
          home,
          code: typeof body.code === 'string' ? body.code : '',
          timeoutMs: typeof body.timeoutMs === 'number' ? body.timeoutMs : undefined,
          signal: controller.signal,
        })
        if (!res.destroyed) sendJson(res, result)
      } catch (error) {
        if (!res.destroyed && !res.headersSent) {
          sendJson(res, { ok: false, stderr: String(error?.message ?? error) }, 400)
        }
      }
      return
    }

    // 上游前端用一个 Key 做入口校验，宿主给个假的即可。
    if (pathname === '/webchat/models' && isGet) {
      sendJson(res, { object: 'list', data: [{ id: 'deepseek-flash', object: 'model' }] })
      return
    }

    if (pathname === '/webchat/api/models' && isGet) {
      try {
        sendJson(res, { models: await listPanelModels(ctx) })
      } catch (error) {
        sendJson(res, { models: [], error: String(error?.message ?? error) }, 500)
      }
      return
    }

    if (pathname === '/webchat/anthropic/v1/messages' && method === 'POST') {
      try {
        await proxyMessages(ctx, config, req, res)
      } catch (error) {
        if (!res.headersSent) sendJson(res, { error: { message: String(error?.message ?? error) } }, 502)
        else res.destroy()
      }
      return
    }

    if (pathname.startsWith('/webchat/anthropic/v1/files')) {
      try {
        await proxyFiles(ctx, config, req, res, pathname)
      } catch (error) {
        if (!res.headersSent) sendJson(res, { error: { message: String(error?.message ?? error) } }, 502)
        else res.destroy()
      }
      return
    }

    // 语音输入 / 回答朗读：/webchat/v1/tools/asr、/webchat/v1/tools/tts
    if (pathname.startsWith('/webchat/v1/tools/') && method === 'POST') {
      try {
        await proxyTools(ctx, config, req, res, pathname)
      } catch (error) {
        if (!res.headersSent) sendJson(res, { error: { message: String(error?.message ?? error) } }, 502)
        else res.destroy()
      }
      return
    }

    if (pathname === '/webchat' || pathname === '/webchat/') {
      const html = readIndex(runtimeToken)
      res.writeHead(200, {
        'content-type': MIME['.html'],
        'cache-control': 'no-store',
        'content-length': Buffer.byteLength(html),
      })
      res.end(method === 'HEAD' ? undefined : html)
      return
    }

    if (pathname === '/webchat/brand-mark.svg') {
      await sendFile(res, path.join(DIST, '..', 'brand-mark.svg'))
      return
    }

    if (pathname.startsWith('/webchat/')) {
      const target = path.resolve(DIST, pathname.slice('/webchat/'.length))
      if (!isInside(path.resolve(DIST), target)) {
        res.writeHead(403).end('forbidden')
        return
      }
      await sendFile(res, target)
      return
    }

    res.writeHead(404).end('not found')
  }
}



