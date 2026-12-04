import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const webview = path.join(root, 'webview')
const vendor = path.join(webview, 'vendor', 'chat-demo')
const patch = path.join(webview, 'patches', '0001-dsh-integration.patch')
const upstream = 'cdf9617c5f265d58e0e1805635b2c10a3d41284d'

function run(command, args, { cwd = root, capture = false, env = process.env } = {}) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    env,
    shell: process.platform === 'win32' && command === 'pnpm',
    stdio: capture ? 'pipe' : 'inherit',
  })
  if (result.error) throw result.error
  return result
}

function requireSuccess(result, operation) {
  if (result.status !== 0) throw new Error(`${operation} 失败。${result.stderr?.trim() || ''}`)
}

if (!existsSync(path.join(vendor, '.git'))) {
  mkdirSync(path.dirname(vendor), { recursive: true })
  requireSuccess(run('git', ['clone', '--no-checkout', 'https://github.com/deepseek-ai/chat-demo.git', vendor]), '克隆 chat-demo')
  requireSuccess(run('git', ['checkout', '--detach', upstream], { cwd: vendor }), '切换到固定上游提交')
}

const head = run('git', ['rev-parse', 'HEAD'], { cwd: vendor, capture: true })
requireSuccess(head, '读取 chat-demo 上游提交')
if (head.stdout.trim() !== upstream) {
  throw new Error(`vendor/chat-demo 的 HEAD 需为 ${upstream}。请先保存本地改动，再切换上游提交。`)
}

const gitApply = (args) => run('git', ['apply', '--whitespace=nowarn', ...args, patch], { cwd: vendor, capture: true })
if (gitApply(['--reverse', '--check']).status !== 0) {
  requireSuccess(gitApply(['--check']), '检查集成补丁。请保存 vendor 改动并重新生成补丁')
  requireSuccess(gitApply([]), '应用集成补丁')
}

requireSuccess(run('pnpm', ['install', '--frozen-lockfile'], { cwd: vendor }), '安装锁定的前端依赖')
if (!process.argv.includes('--prepare')) {
  requireSuccess(run('pnpm', ['exec', 'rspack', 'build', '-c', 'rspack.config.ts'], {
    cwd: vendor,
    env: { ...process.env, NODE_ENV: 'production' },
  }), '构建前端')

  const staging = mkdtempSync(path.join(webview, '.dist-build-'))
  const target = path.join(webview, 'dist')
  const backup = path.join(staging, 'previous')
  const next = path.join(staging, 'next')
  try {
    cpSync(path.join(vendor, 'dist'), next, { recursive: true })
    mkdirSync(path.join(next, 'licenses'), { recursive: true })
    cpSync(path.join(webview, 'licenses', 'INTER-LICENSE.txt'), path.join(next, 'licenses', 'INTER-LICENSE.txt'))
    if (existsSync(target)) renameSync(target, backup)
    try {
      renameSync(next, target)
    } catch (error) {
      if (existsSync(backup)) renameSync(backup, target)
      throw error
    }
  } finally {
    if (existsSync(target) || !existsSync(backup)) rmSync(staging, { recursive: true, force: true })
  }
}
