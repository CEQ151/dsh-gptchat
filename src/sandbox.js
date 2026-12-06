import { spawn } from 'node:child_process'
import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { isolatedPython, windows } from './python-isolation.js'
import { getPythonRuntime, pythonPackages } from './python-runtime.js'

export const DEFAULT_TIMEOUT_MS = 8_000
export const MAX_TIMEOUT_MS = 15_000
const MIN_TIMEOUT_MS = 200
const MAX_CODE_BYTES = 64 * 1024
export const MAX_OUTPUT_BYTES = 16 * 1024
const maxRuns = 2
let activeRuns = 0

const bootstrap = `import resource, sys
resource.setrlimit(resource.RLIMIT_CPU, (int(sys.argv[2]), int(sys.argv[2])))
resource.setrlimit(resource.RLIMIT_FSIZE, (8 * 1024 * 1024, 8 * 1024 * 1024))
resource.setrlimit(resource.RLIMIT_NOFILE, (64, 64))
with open(sys.argv[1], encoding='utf-8') as handle:
    source = handle.read()
exec(compile(source, '<sandbox>', 'exec'), {'__name__': '__main__'})
`

const failed = (stderr) => ({
  ok: false, stdout: '', stderr, exitCode: -1, durationMs: 0,
  timedOut: false, truncated: false, sandboxed: false,
})

const limitedOutput = () => {
  const chunks = []
  let bytes = 0
  let truncated = false
  return {
    push(chunk) {
      const kept = chunk.subarray(0, MAX_OUTPUT_BYTES - bytes)
      if (kept.length > 0) chunks.push(kept)
      bytes += kept.length
      truncated ||= kept.length < chunk.length
    },
    result: () => Buffer.concat(chunks).toString('utf8'),
    truncated: () => truncated,
  }
}

export async function probePythonSandbox(home) {
  const runtime = await getPythonRuntime(home)
  return {
    state: runtime.state,
    available: runtime.state === 'ready',
    version: runtime.version ?? null,
    packages: runtime.state === 'ready' ? pythonPackages : [],
    isolation: runtime.state === 'ready' ? (windows ? 'AppContainer' : 'Seatbelt') : undefined,
    error: runtime.error,
  }
}

function runIsolated({ binary, command, args, options }, timeout, signal) {
  const startedAt = performance.now()
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      ...options,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    const stdout = limitedOutput()
    const stderr = limitedOutput()
    let timedOut = false
    let aborted = false
    let spawnError = false
    const abort = () => {
      aborted = true
      child.kill('SIGKILL')
    }
    const timer = setTimeout(() => {
      timedOut = true
      child.kill('SIGKILL')
    }, timeout)
    signal?.addEventListener('abort', abort, { once: true })
    if (signal?.aborted) abort()
    child.stdout.on('data', stdout.push)
    child.stderr.on('data', stderr.push)
    child.on('error', () => { spawnError = true })
    child.once('close', (code, terminationSignal) => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', abort)
      const raw = stderr.result()
      // The Windows AppContainer can load Python even when CPython cannot resolve its final path.
      const warning = `Failed to find real location of ${binary}\n`
      const diagnostics = (windows && raw.startsWith(warning) ? raw.slice(warning.length) : raw)
        .split(binary).join('python3')
      const stopped = timedOut ? '执行超时' : aborted ? '执行已取消' : ''
      resolve({
        ok: !spawnError && !timedOut && !aborted && code === 0,
        stdout: stdout.result(),
        stderr: [stopped, diagnostics].filter(Boolean).join('\n')
          || (spawnError ? '无法启动本地沙箱' : terminationSignal ? `沙箱进程已终止（${terminationSignal}）` : ''),
        exitCode: code ?? -1,
        durationMs: Math.ceil(performance.now() - startedAt),
        timedOut,
        truncated: stdout.truncated() || stderr.truncated(),
        sandboxed: !spawnError && !(windows && code === 125),
      })
    })
  })
}

export async function executePython({ home, code, timeoutMs = DEFAULT_TIMEOUT_MS, signal }) {
  if (typeof code !== 'string' || !code.trim()) return failed('代码不能为空')
  if (Buffer.byteLength(code, 'utf8') > MAX_CODE_BYTES) return failed('代码长度超出上限（64 KiB）')
  if (signal?.aborted) return failed('执行已取消')
  const runtime = await getPythonRuntime(home)
  if (runtime.state !== 'ready') return failed('隔离的 Python 环境尚未就绪')
  if (activeRuns >= maxRuns) return failed('Python 沙箱正忙，请稍后重试')

  activeRuns += 1
  let tmp
  try {
    const timeout = Math.max(MIN_TIMEOUT_MS, Math.min(MAX_TIMEOUT_MS, Math.round(Number(timeoutMs) || DEFAULT_TIMEOUT_MS)))
    const cpu = Math.ceil(timeout / 1000) + 1
    tmp = await mkdtemp(path.join(os.tmpdir(), 'dsh-gptchat-python-'))
    const workDir = await realpath(tmp)
    const script = path.join(workDir, 'script.py')
    await writeFile(script, code, { mode: 0o600 })
    const args = windows ? [script] : ['-c', bootstrap, script, String(cpu)]
    const launch = await isolatedPython(runtime, workDir, args)
    if (signal?.aborted) return failed('执行已取消')
    return await runIsolated(launch, timeout, signal)
  } finally {
    activeRuns -= 1
    if (tmp) await rm(tmp, { recursive: true, force: true }).catch(() => undefined)
  }
}
