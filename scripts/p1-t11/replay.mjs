import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { spawn, execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const [out, deps, chrome, mode = 'points'] = process.argv.slice(2)
const { chromium } = createRequire(path.resolve(deps, 'package.json'))(
  'playwright-core',
)
assert(['points', 't10', 't12'].includes(mode))
const root = path.resolve(import.meta.dirname, '../..')
process.chdir(root)
assert(path.isAbsolute(out) && !out.startsWith(root + '/'))
fs.mkdirSync(out, { mode: 0o700 })
const save = (file, data) =>
  fs.writeFileSync(
    path.join(out, file),
    typeof data === 'string' ? data : JSON.stringify(data, null, 2),
  )
const home = fs.mkdtempSync(path.join(os.tmpdir(), 't11-'))
const options = {
  cwd: home,
  env: { PATH: process.env.PATH, HOME: home, DSH_HOME: home + '/dsh' },
}
const dsh = (...args) => execFileSync('dsh', args, options).toString().trim()
const points = [
  ...fs
    .readFileSync('docs/plans/t11-preparation-draft.md', 'utf8')
    .matchAll(/````text\n([\s\S]*?)\n````/g),
]
const cases =
  mode !== 'points'
    ? [...(mode === 't12' ? 'ET' : 'CBET')].map((id) => ({
        id,
        text: fs.readFileSync('docs/eval/p1-t10/' + id + '.md', 'utf8'),
      }))
    : points.map(([_, text], i) => ({ id: i ? 'correct' : 'wrong', text }))
function stream(text) {
  let body = ''
  const emit = (type, data = {}) =>
    (body +=
      'event: ' +
      type +
      '\ndata: ' +
      JSON.stringify({ type, ...data }) +
      '\n\n')
  const usage = { input_tokens: 0, output_tokens: 0 }
  emit('message_start', {
    message: { id: 't11', role: 'assistant', model: 'deepseek-flash', usage },
  })
  emit('content_block_start', {
    index: 0,
    content_block: { type: 'text', text: '' },
  })
  emit('content_block_delta', { index: 0, delta: { type: 'text_delta', text } })
  emit('content_block_stop', { index: 0 })
  emit('message_delta', {
    delta: { stop_reason: 'end_turn', title: 'T11' },
    usage,
  })
  emit('message_stop')
  return body
}
dsh('plugin', '--profile', 'web', 'add', 'link:' + root)
const host = spawn(
  'dsh',
  ['web', '--host', '127.0.0.1', '--port', '0', '--no-open'],
  options,
)
let browser
try {
  const url = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('host timeout')), 15000)
    let log = ''
    for (const pipe of [host.stdout, host.stderr])
      pipe.on('data', (chunk) => {
        log += chunk
        const entry = log.match(
          /dsh web: (http:\/\/127\.0\.0\.1:\d+\/\?token=\S+)/,
        )
        if (entry) {
          clearTimeout(timer)
          resolve(entry[1])
        }
      })
  })
  browser = await chromium.launch({ executablePath: chrome })
  save('manifest.json', {
    dsh: dsh('--version'),
    chrome: browser.version(),
    head: execFileSync('git', ['rev-parse', 'HEAD']).toString().trim(),
    patch: createHash('sha256')
      .update(fs.readFileSync('webview/patches/0001-dsh-integration.patch'))
      .digest('hex'),
    mode,
  })
  for (const { id, text } of cases)
    await Promise.all(
      ['light', 'dark'].flatMap((theme) =>
        [360, 666].map(async (width) => {
          const ctx = await browser.newContext({
            viewport: { width: 1440, height: 1500 },
            colorScheme: theme,
            serviceWorkers: 'block',
          })
          let sent = false
          let fixture
          await ctx.route('**/*', (route) => {
            const u = new URL(route.request().url())
            if (u.origin !== new URL(url).origin) return route.abort()
            if (u.pathname.endsWith('/messages') && fixture && process.env.CHECK_DIRECT_UI === '1') {
              const system = JSON.stringify(route.request().postDataJSON().system)
              sent = system.includes('自定义交互用 ui 围栏') && system.includes('dsui-root')
            }
            if (u.pathname.endsWith('/messages'))
              return fixture
                ? route.fulfill({
                    contentType: 'text/event-stream',
                    body: stream(fixture),
                  })
                : route.abort()
            if (
              u.pathname.startsWith('/webchat/') &&
              route.request().method() === 'POST'
            )
              return route.abort()
            return route.continue()
          })
          const page = await ctx.newPage()
          page.setDefaultTimeout(6000)
          await page.goto(url, { waitUntil: 'domcontentloaded' })
          for (const label of ['继续', '稍后配置'])
            await page
              .getByText(label, { exact: true })
              .click({ timeout: 650 })
              .catch(() => {})
          await page.keyboard.press('Escape')
          await page
            .getByRole('button', { name: 'GPTChat', exact: true })
            .evaluate((el) => el.click())
          const panel = page.locator('iframe[title="GPTChat"]')
          const frame = panel.contentFrame()
          const input = frame.getByPlaceholder('给 DeepSeek 发送消息')
          await input.waitFor()
          await panel.evaluate((el, w) => {
            el.style.setProperty('width', w + 'px', 'important')
            el.style.setProperty('max-width', 'none', 'important')
          }, width)
          await frame
            .locator(theme === 'dark' ? 'body.dark' : 'body:not(.dark)')
            .waitFor()
          assert.equal(
            await frame.locator('html').evaluate((el) => el.clientWidth),
            width,
          )

          const dir = id + '/1'
          fs.mkdirSync(path.join(out, dir, 'screens'), { recursive: true })
          save(dir + '/output.txt', text)
          fixture = text

          await input.fill('T11')
          await frame
            .getByRole('button', { name: '发送', exact: true })
            .evaluate((el) => el.click())
          const card = frame.locator('iframe[sandbox="allow-scripts"]')
          const ui = card.contentFrame()
          await ui.locator('body').waitFor()
          await page.waitForTimeout(1300)
          if (process.env.CHECK_DIRECT_UI === '1') assert.ok(sent, 'missing ordinary UI contract')
          for (const [step, index] of (mode !== 'points'
            ? [0, 1, 2, 0]
            : [0]
          ).entries()) {
            if (step) {
              const button = ui.locator('nav button').nth(index)
              if (mode === 't12') {
                await button.focus()
                await page.keyboard.press(step === 2 ? 'Space' : 'Enter')
              } else {
                await button.evaluate((el) => el.click())
              }
            }
            if (mode !== 'points')
              assert.equal(
                await ui
                  .locator('nav button')
                  .nth(index)
                  .getAttribute('aria-pressed'),
                'true',
              )
            const filename =
              dir +
              '/screens/' +
              width +
              '-' +
              theme +
              '-' +
              ['initial', 'change-1', 'change-2', 'reset'][step]
            // Isolated, unsigned-in profiles display a host onboarding layer. Hide only
            // the overlay during capture, leaving the widget and authentication untouched.
            await card.screenshot({
              path: path.join(out, filename + '.png'),
              style:
                '[role="presentation"]:has([class$="_mask"]) { visibility: hidden !important }',
            })
            save(
              filename + '.json',
              await ui
                .locator('body')
                .evaluate((el) => ({
                  text: el.innerText,
                  width: innerWidth,
                  height: innerHeight,
                  scroll: [el.scrollWidth, el.scrollHeight],
                  theme: document.documentElement.dataset.theme,
                  svg: [...el.querySelectorAll('svg text,svg circle')].map(
                    (n) => n.outerHTML,
                  ),
                })),
            )
            console.log(filename)
          }
          await ctx.close()
        }),
      ),
    )
} finally {
  host.kill()
  await browser?.close()
}
