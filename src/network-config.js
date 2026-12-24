/**
 * 可选网络代理配置（仅用于 Python 沙盒首次下载与 read_url 抓取海外网页/PDF；
 * DeepSeek 官方聊天与搜索接口国内直连，不经此代理）。
 * 配置文件保存在 $DSH_HOME/chat-in-dsh/network.json。
 */
import { execFile } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'

const exec = promisify(execFile)
const ALLOWED_PROTOCOLS = new Set(['http:', 'https:', 'socks5:', 'socks5h:'])

function configPath(home) {
  return path.resolve(home, 'chat-in-dsh', 'network.json')
}

/** 校验并规范化代理地址；空串表示关闭手动代理（恢复自动探测）。 */
export function normalizeProxyUrl(raw) {
  const value = typeof raw === 'string' ? raw.trim() : ''
  if (!value) return ''
  let parsed
  try {
    parsed = new URL(value)
  } catch {
    throw new Error('代理地址格式无效，请使用如 http://127.0.0.1:7897 或 socks5://127.0.0.1:7897')
  }
  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    throw new Error('代理协议仅支持 http、https 或 socks5')
  }
  if (!parsed.hostname) {
    throw new Error('代理地址缺少主机名')
  }
  return parsed.href.replace(/\/$/u, '')
}

export async function readNetworkConfig(home) {
  try {
    const text = await readFile(configPath(home), 'utf8')
    const data = JSON.parse(text)
    const proxy = normalizeProxyUrl(data?.proxy ?? '')
    return { proxy }
  } catch {
    return { proxy: '' }
  }
}

export async function saveNetworkConfig(home, { proxy }) {
  const normalized = normalizeProxyUrl(proxy)
  const file = configPath(home)
  await mkdir(path.dirname(file), { recursive: true, mode: 0o700 })
  await writeFile(file, JSON.stringify({ proxy: normalized }, null, 2) + '\n', { mode: 0o600 })
  return { proxy: normalized }
}

export function envProxyUrl(env = process.env) {
  return (
    env.HTTPS_PROXY || env.https_proxy ||
    env.HTTP_PROXY || env.http_proxy ||
    env.ALL_PROXY || env.all_proxy || ''
  ).trim()
}

/** 解析 macOS `scutil --proxy` 输出，提取系统代理地址（桌面 App 常不继承终端环境变量）。 */
export function parseMacSystemProxy(stdout) {
  const text = String(stdout ?? '')
  const pick = (enableKey, hostKey, portKey, scheme) => {
    const enabled = new RegExp(`\\b${enableKey}\\s*:\\s*1\\b`).test(text)
    if (!enabled) return ''
    const host = text.match(new RegExp(`\\b${hostKey}\\s*:\\s*([^\\s\\n]+)`))?.[1]
    const port = text.match(new RegExp(`\\b${portKey}\\s*:\\s*(\\d+)`))?.[1]
    if (!host || !port) return ''
    return `${scheme}://${host}:${port}`
  }
  return (
    pick('HTTPSEnable', 'HTTPSProxy', 'HTTPSPort', 'http') ||
    pick('HTTPEnable', 'HTTPProxy', 'HTTPPort', 'http') ||
    pick('SOCKSEnable', 'SOCKSProxy', 'SOCKSPort', 'socks5h') ||
    ''
  )
}

/** 解析 Windows `reg query "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings"` 输出。 */
export function parseWindowsSystemProxy(stdout) {
  const text = String(stdout ?? '')
  const enabledMatch = text.match(/\bProxyEnable\s+REG_DWORD\s+(0x[0-9a-f]+|\d+)/iu)
  if (!enabledMatch || Number.parseInt(enabledMatch[1], 0) !== 1) return ''
  const serverMatch = text.match(/\bProxyServer\s+REG_(?:SZ|EXPAND_SZ)\s+([^\r\n]+)/iu)
  const raw = serverMatch?.[1]?.trim() ?? ''
  if (!raw) return ''
  const formatCandidate = (value, defaultScheme = 'http') => {
    const trimmed = String(value ?? '').trim()
    if (!trimmed) return ''
    const withScheme = /^[a-z][a-z0-9+.-]*:\/\//iu.test(trimmed) ? trimmed : `${defaultScheme}://${trimmed}`
    try {
      return normalizeProxyUrl(withScheme)
    } catch {
      return ''
    }
  }
  if (!raw.includes('=')) {
    return formatCandidate(raw, 'http')
  }
  const byProto = new Map()
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=')
    if (idx <= 0) continue
    const key = part.slice(0, idx).trim().toLowerCase()
    const val = part.slice(idx + 1).trim()
    if (key && val) byProto.set(key, val)
  }
  return (
    formatCandidate(byProto.get('https'), 'http') ||
    formatCandidate(byProto.get('http'), 'http') ||
    formatCandidate(byProto.get('socks'), 'socks5h') ||
    ''
  )
}

async function detectOsSystemProxy() {
  if (process.platform === 'darwin') {
    try {
      const { stdout } = await exec('/usr/sbin/scutil', ['--proxy'], { timeout: 1500 })
      return parseMacSystemProxy(stdout)
    } catch {
      return ''
    }
  }
  if (process.platform === 'win32') {
    try {
      const regExe = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'reg.exe')
      const { stdout } = await exec(
        regExe,
        ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings'],
        { timeout: 1500, windowsHide: true }
      )
      return parseWindowsSystemProxy(stdout)
    } catch {
      return ''
    }
  }
  return ''
}

/**
 * 按优先级解析当前生效的代理：
 * 1. 用户在插件设置里手动填写的代理；
 * 2. 进程环境变量（HTTPS_PROXY / HTTP_PROXY / ALL_PROXY）；
 * 3. 系统网络代理（macOS scutil / Windows 注册表 Internet Settings）。
 */
export async function resolveEffectiveProxy(home, { detectOs = true } = {}) {
  const saved = home ? await readNetworkConfig(home) : { proxy: '' }
  if (saved.proxy) return { proxy: saved.proxy, source: 'manual' }
  const fromEnv = envProxyUrl()
  if (fromEnv) return { proxy: fromEnv, source: 'env' }
  if (detectOs) {
    const fromOs = await detectOsSystemProxy()
    if (fromOs) return { proxy: fromOs, source: 'system' }
  }
  return { proxy: '', source: 'none' }
}
