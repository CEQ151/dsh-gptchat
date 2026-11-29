/**
 * 1.5.0-alpha 测试用登录窗口。
 *
 * 用系统 Edge/Chrome 打开官网登录页，用户像平时一样扫码/输密码，登录成功后
 * 通过 CDP 读取该浏览器里的 userToken，存进插件。正式产品是否保留这种方式
 * 由产品决策；这里先让登录态真正可用。
 */
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { existsSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

const BROWSERS = process.platform === 'darwin'
  ? [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
    ]
  : process.platform === 'linux'
    ? [
        '/usr/bin/google-chrome',
        '/usr/bin/google-chrome-stable',
        '/usr/bin/chromium',
        '/usr/bin/chromium-browser',
        '/usr/bin/microsoft-edge',
        '/usr/bin/microsoft-edge-stable',
      ]
    : [
        path.join(process.env['PROGRAMFILES'] ?? 'C:\\Program Files', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
        path.join(process.env['PROGRAMFILES(X86)'] ?? 'C:\\Program Files (x86)', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
        path.join(process.env['PROGRAMFILES'] ?? 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe'),
        path.join(process.env['PROGRAMFILES(X86)'] ?? 'C:\\Program Files (x86)', 'Google', 'Chrome', 'Application', 'chrome.exe'),
      ]

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

function browserExecutable() {
  return BROWSERS.find(candidate => existsSync(candidate))
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port
      server.close(() => resolve(port))
    })
  })
}

class Cdp {
  constructor(url) {
    this.nextId = 1
    this.pending = new Map()
    this.closed = false
    this.socket = new WebSocket(url)
  }

  ready() {
    return new Promise((resolve, reject) => {
      this.socket.addEventListener('open', resolve, { once: true })
      this.socket.addEventListener('error', reject, { once: true })
      this.socket.addEventListener('close', () => {
        this.closed = true
      })
      this.socket.addEventListener('message', event => {
        let message
        try {
          message = JSON.parse(String(event.data))
        } catch {
          return
        }
        if (message.id === undefined) return
        const waiter = this.pending.get(message.id)
        if (!waiter) return
        this.pending.delete(message.id)
        if (message.error) waiter.reject(new Error(message.error.message ?? 'CDP error'))
        else waiter.resolve(message.result)
      })
    })
  }

  send(method, params = {}) {
    const id = this.nextId++
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
      this.socket.send(JSON.stringify({ id, method, params }))
    })
  }

  close() {
    try {
      this.socket.close()
    } catch {
      // ignore
    }
  }
}

async function pageTarget(port, deadline) {
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/list`, {
        signal: AbortSignal.timeout(1_000),
      })
      if (response.ok) {
        const targets = await response.json()
        const page = targets.find(item => item.type === 'page' && item.webSocketDebuggerUrl)
        if (page) return page
      }
    } catch {
      // DevTools endpoint not ready yet.
    }
    await sleep(250)
  }
  return undefined
}

const TOKEN_EXPRESSION = `(() => {
  try {
    const raw = localStorage.getItem('userToken')
    if (!raw) return null
    const parsed = JSON.parse(raw)
    const value = parsed && typeof parsed === 'object' ? parsed.value : raw
    return typeof value === 'string' && value.length > 20 ? value : null
  } catch {
    return null
  }
})()`

/** 启动登录窗口，等用户完成登录，把 token 存入插件目录。 */
export async function captureBrowserLogin() {
  const executable = browserExecutable()
  if (!executable) throw new Error('没有找到 Edge/Chrome，暂时无法启动登录窗口')
  const port = await freePort()
  const profile = path.join(tmpdir(), `chat-in-dsh-login-${Date.now()}`)
  const child = spawn(executable, [
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--new-window',
    'https://chat.deepseek.com/sign_in',
  ], { stdio: 'ignore', windowsHide: false })

  const deadline = Date.now() + 10 * 60_000
  let cdp
  try {
    const target = await pageTarget(port, deadline)
    if (!target) throw new Error('登录窗口没有启动成功')
    cdp = new Cdp(target.webSocketDebuggerUrl)
    await cdp.ready()
    while (Date.now() < deadline) {
      if (child.exitCode !== null || cdp.closed || cdp.socket.readyState !== WebSocket.OPEN) {
        throw new Error('登录窗口已关闭，请重新点击切换账号')
      }
      try {
        const result = await cdp.send('Runtime.evaluate', {
          expression: TOKEN_EXPRESSION,
          returnByValue: true,
          awaitPromise: true,
        })
        const token = result?.result?.value
        if (typeof token === 'string' && token.length > 20) {
          let cookies = []
          try {
            await cdp.send('Network.enable')
            const cookieResult = await cdp.send('Network.getAllCookies')
            cookies = (cookieResult?.cookies ?? []).filter(cookie =>
              typeof cookie.domain === 'string' && /(?:^|\.)deepseek\.com$/u.test(cookie.domain)
            )
          } catch {
            // Cookie 抓不到时仍保存 token；附件下载会另行提示。
          }
          try {
            await cdp.send('Browser.close')
          } catch {
            // ignore
          }
          return { token, cookies }
        }
      } catch {
        // Page may be navigating; retry.
      }
      await sleep(1_000)
    }
    throw new Error('登录超时，请重试')
  } finally {
    cdp?.close()
    if (child.exitCode === null) child.kill()
    await sleep(300)
    await rm(profile, { recursive: true, force: true }).catch(() => {})
  }
}
