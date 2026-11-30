/**
 * 官网登录态与同步接口的宿主侧存储。
 *
 * 保存网页 token / Cookie，转发会话列表、会话消息和附件下载；不向官网写聊天、
 * 不修改网页历史。凭据只留在本机 DSH_HOME。
 */
import fs from 'node:fs/promises'
import { createWriteStream } from 'node:fs'
import path from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'

const ORIGIN = 'https://chat.deepseek.com'
const ROOT = 'chat-in-dsh'
const TOKEN_FILE = 'web-token.json'

const rootPath = home => path.join(home, ROOT)
const jsonPath = home => path.join(rootPath(home), TOKEN_FILE)
const archivePath = (home, accountId = 'default') => path.join(
  rootPath(home),
  `web-export-${String(accountId).replace(/[^a-zA-Z0-9_-]/gu, '_')}.zip`
)

const removeArchives = async home => {
  const dir = rootPath(home)
  let names = []
  try {
    names = await fs.readdir(dir)
  } catch {
    return
  }
  await Promise.all(names
    .filter(name => /^web-export.*\.zip$/u.test(name))
    .map(name => fs.rm(path.join(dir, name), { force: true }).catch(() => undefined)))
}

export async function webArchivePath(home, accountId) {
  const current = await webAccount(home)
  if (!current.ok || current.account.id !== accountId) {
    throw new Error('导出包不属于当前官网账号')
  }
  return archivePath(home, accountId)
}

export async function saveWebToken(home, token, cookies = []) {
  if (typeof token !== 'string' || token.trim().length < 20) throw new Error('token 无效')
  let previousToken = ''
  try {
    previousToken = JSON.parse(await fs.readFile(jsonPath(home), 'utf8')).token ?? ''
  } catch {
    // 首次登录没有旧文件
  }
  if (previousToken && previousToken !== token.trim()) {
    // 切换账号后旧归档不能再被新账号的 bootstrap 读取。
    await removeArchives(home)
  }
  await fs.mkdir(rootPath(home), { recursive: true })
  const file = jsonPath(home)
  const serialized = cookies.map(cookie => ({
    name: cookie.name,
    value: cookie.value,
    domain: cookie.domain,
    path: cookie.path,
    secure: cookie.secure,
    httpOnly: cookie.httpOnly,
    expires: cookie.expires,
  }))
  await fs.writeFile(file, JSON.stringify({
    token: token.trim(),
    cookies: serialized,
    savedAt: new Date().toISOString(),
  }), { mode: 0o600 })
  try {
    await fs.chmod(file, 0o600)
  } catch {
    // Windows 上可能不支持 chmod；仍按用户目录私有文件处理。
  }
  return true
}

export async function hasWebToken(home) {
  try {
    const parsed = JSON.parse(await fs.readFile(jsonPath(home), 'utf8'))
    return typeof parsed.token === 'string' && parsed.token.length > 20
  } catch {
    return false
  }
}

async function loadWebToken(home) {
  const parsed = JSON.parse(await fs.readFile(jsonPath(home), 'utf8'))
  if (typeof parsed.token !== 'string' || parsed.token.length < 20) throw new Error('保存的 token 无效')
  return parsed.token
}

/** 官网文件 CDN：signed_path 要拼到 files.deepseeksvc.com/api，并补 ty 参数。 */
export async function webFetchFile(home, signedPath, kind = 'r') {
  if (typeof signedPath !== 'string' || !signedPath.startsWith('/file?')) {
    throw new Error('附件地址无效')
  }
  const suffix = `ty=${kind === 'p' ? 'p' : 'r'}`
  const url = new URL(`/api${signedPath}${signedPath.includes('?') ? '&' : '?'}${suffix}`, 'https://files.deepseeksvc.com')
  return fetch(url, {
    headers: {
      accept: '*/*',
      referer: `${ORIGIN}/`,
      'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/158 Safari/537.36',
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(180_000),
  })
}

export async function clearWebToken(home) {
  await fs.rm(jsonPath(home), { force: true })
  await removeArchives(home)
}

/**
 * 官网网页客户端的版本号。本轮消耗明细按客户端版本逐步开放；官网主包
 * main.b2127178f0.js 的 appVersion 为 2.10.0（2026-11-30 核对），不带这个头时
 * history_messages 不返回 usage_breakdown。官网升级后需要同步更新这里。
 */
const WEB_CLIENT_VERSION = '2.10.0'

/** 官网请求头使用 zh_CN / en_US 两种语言标记。 */
const webClientLocale = () =>
  Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase().startsWith('zh') ? 'zh_CN' : 'en_US'

const headers = token => ({
  authorization: `Bearer ${token}`,
  accept: 'application/json',
  'x-client-platform': 'web',
  'x-client-bundle-id': 'com.deepseek.chat',
  'x-client-version': WEB_CLIENT_VERSION,
  'x-client-locale': webClientLocale(),
  'x-client-timezone-offset': String(-new Date().getTimezoneOffset() * 60),
})

async function call(token, pathname) {
  const response = await fetch(`${ORIGIN}${pathname}`, {
    headers: headers(token),
    redirect: 'manual',
    signal: AbortSignal.timeout(45_000),
  })
  const text = await response.text()
  let body
  try {
    body = JSON.parse(text)
  } catch {
    body = { text: text.slice(0, 2_000) }
  }
  return { status: response.status, body }
}

const statusOf = body => body?.data?.biz_data ?? null

export async function webSessionList(home) {
  const token = await loadWebToken(home)
  const sessions = []
  const seenCursors = new Set()
  let cursor
  let hasMore = false
  for (let page = 0; page < 200; page += 1) {
    const params = new URLSearchParams({ count: '100' })
    if (cursor) {
      params.set('lte_cursor.updated_at', String(cursor.updated_at))
      params.set('lte_cursor.pinned', String(cursor.pinned))
    }
    const result = await call(token, `/api/v0/chat_session/fetch_page?${params}`)
    const data = result.body?.data?.biz_data
    if (!data || !Array.isArray(data.chat_sessions)) return { ok: false, result }
    sessions.push(...data.chat_sessions)
    hasMore = Boolean(data.has_more)
    if (!hasMore || data.chat_sessions.length === 0) break
    const last = data.chat_sessions.at(-1)
    cursor = { updated_at: last.updated_at, pinned: last.pinned }
    const signature = JSON.stringify(cursor)
    if (seenCursors.has(signature)) {
      return { ok: false, incomplete: true, error: '官网会话分页游标重复，列表可能不完整' }
    }
    seenCursors.add(signature)
    if (page === 199) {
      return { ok: false, incomplete: true, error: '官网会话列表分页超过上限，列表可能不完整' }
    }
  }
  if (sessions.some(session =>
    typeof session.id !== 'string' ||
    session.id.length === 0 ||
    typeof session.updated_at !== 'number'
  )) {
    return { ok: false, apiChanged: true }
  }
  return {
    ok: true,
    incomplete: hasMore,
    sessions: sessions.map(session => ({
      id: session.id,
      title: session.title ?? null,
      pinned: Boolean(session.pinned),
      updated_at: session.updated_at,
      inserted_at: session.inserted_at,
    })),
  }
}

export async function webSessionHistory(home, id) {
  const token = await loadWebToken(home)
  const result = await call(token, `/api/v0/chat/history_messages?chat_session_id=${encodeURIComponent(id)}`)
  const data = result.body?.data?.biz_data
  if (!data || typeof data.chat_session !== 'object' || !Array.isArray(data.chat_messages)) {
    return { ok: false, apiChanged: true, result }
  }
  return { ok: true, history: { chat_session: data.chat_session, chat_messages: data.chat_messages } }
}

export async function webAccount(home) {
  const token = await loadWebToken(home)
  const result = await call(token, '/api/v0/users/current')
  const user = result.body?.data?.biz_data
  if (!user) return { ok: false, result }
  const profile = user.id_profile || (Array.isArray(user.id_profiles) ? user.id_profiles[0] : undefined)
  return {
    ok: true,
    account: {
      id: typeof user.id === 'string' ? user.id : '',
      name: typeof profile?.name === 'string' ? profile.name : '',
      avatar: typeof profile?.picture === 'string' ? profile.picture : '',
      email: typeof user.email === 'string' ? user.email : '',
      mobile: typeof user.mobile_number === 'string' ? user.mobile_number : '',
    },
  }
}

export async function webBootstrap(home) {
  const token = await loadWebToken(home)
  const account = await webAccount(home)
  const accountId = account.ok ? account.account.id : 'default'
  const read = async () => {
    const response = await call(token, '/api/v0/download_export_history')
    return { response, data: statusOf(response.body) }
  }
  let current = await read()
  if (current.data?.status !== 'FINISHED') {
    if (!['PENDING', 'CREATED', 'INIT'].includes(current.data?.status)) {
      const start = await call(token, '/api/v0/export_all')
      if (start.body?.data?.biz_code === 1) {
        return { ok: false, rateLimited: true, start }
      }
      if (start.body?.data?.biz_code !== 0) return { ok: false, start }
    }
    for (let index = 0; index < 60; index += 1) {
      await new Promise(resolve => setTimeout(resolve, 3_000))
      current = await read()
      if (current.data?.status === 'FINISHED') break
      if (current.data?.status === 'EMPTY' || current.response.body?.data?.biz_code === 2) break
    }
  }
  if (current.data?.status !== 'FINISHED' || typeof current.data.history_download_url !== 'string') {
    return { ok: false, status: current.response }
  }
  const download = await fetch(current.data.history_download_url, {
    headers: { 'user-agent': 'chat-in-dsh-web-sync/1.5.0-alpha.1' },
    signal: AbortSignal.timeout(300_000),
  })
  if (!download.ok || !download.body) return { ok: false, downloadStatus: download.status }
  await fs.mkdir(rootPath(home), { recursive: true })
  const file = archivePath(home, accountId)
  try {
    await pipeline(Readable.fromWeb(download.body), createWriteStream(file, { mode: 0o600 }))
    await fs.chmod(file, 0o600).catch(() => undefined)
  } catch (error) {
    await fs.rm(file, { force: true }).catch(() => undefined)
    throw error
  }
  const size = (await fs.stat(file)).size
  return { ok: true, bytes: size, file, accountId, exportedAt: current.data.exported_at }
}
