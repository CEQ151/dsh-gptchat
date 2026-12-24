import { spawn } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { lstat, mkdir, mkdtemp, readdir, realpath, rm, stat, symlink, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { isolatedPython, windows } from './python-isolation.js'
import { getPythonRuntime, pythonPackages } from './python-runtime.js'

export const DEFAULT_TIMEOUT_MS = 12_000
export const MAX_TIMEOUT_MS = 30_000
const MIN_TIMEOUT_MS = 200
const MAX_CODE_BYTES = 64 * 1024
export const MAX_OUTPUT_BYTES = 16 * 1024
export const MAX_SYNC_FILE_BYTES = 50 * 1024 * 1024
export const MAX_WORKSPACE_BYTES = 100 * 1024 * 1024
export const MAX_ARTIFACTS_PER_RUN = 5
export const MAX_ARTIFACT_BYTES = 20 * 1024 * 1024
const WORKSPACE_TTL_MS = 30 * 60 * 1000
const MAX_ACTIVE_WORKSPACES = 12
const maxRuns = 2
let activeRuns = 0

/** @type {Map<string, { home: string, sessionId: string, root: string, inputDir: string, workDir: string, outputDir: string, lastUsedAt: number, artifacts: Map<string, { id: string, name: string, mime: string, size: number, isImage: boolean, filePath: string }> }>} */
const workspaces = new Map()

const MIME_BY_EXT = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  pdf: 'application/pdf',
  csv: 'text/csv; charset=utf-8',
  tsv: 'text/tab-separated-values; charset=utf-8',
  txt: 'text/plain; charset=utf-8',
  md: 'text/markdown; charset=utf-8',
  json: 'application/json; charset=utf-8',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  zip: 'application/zip',
}

const PREVIEWABLE_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif'])

const bootstrap = `import os, resource, sys
resource.setrlimit(resource.RLIMIT_CPU, (int(sys.argv[2]), int(sys.argv[2])))
resource.setrlimit(resource.RLIMIT_FSIZE, (32 * 1024 * 1024, 32 * 1024 * 1024))
resource.setrlimit(resource.RLIMIT_NOFILE, (128, 128))
with open(sys.argv[1], encoding='utf-8') as handle:
    source = handle.read()
ns = {'__name__': '__main__'}
if os.environ.get('SANDBOX_INPUT_DIR'):
    ns['INPUT_DIR'] = os.environ['SANDBOX_INPUT_DIR']
if os.environ.get('SANDBOX_OUTPUT_DIR'):
    ns['OUTPUT_DIR'] = os.environ['SANDBOX_OUTPUT_DIR']
exec(compile(source, '<sandbox>', 'exec'), ns)
`

export const windowsBootstrap = "import os, pathlib, sys; ns = {'__name__': '__main__', **({'INPUT_DIR': os.environ['SANDBOX_INPUT_DIR']} if os.environ.get('SANDBOX_INPUT_DIR') else {}), **({'OUTPUT_DIR': os.environ['SANDBOX_OUTPUT_DIR']} if os.environ.get('SANDBOX_OUTPUT_DIR') else {})}; exec(compile(pathlib.Path(sys.argv[1]).read_text(encoding='utf-8'), '<sandbox>', 'exec'), ns)"

const failed = (stderr) => ({
  ok: false, stdout: '', stderr, exitCode: -1, durationMs: 0,
  timedOut: false, truncated: false, sandboxed: false, artifacts: [],
})

const limitedOutput = (limit = MAX_OUTPUT_BYTES) => {
  const chunks = []
  let bytes = 0
  let truncated = false
  return {
    push(chunk) {
      const kept = chunk.subarray(0, limit - bytes)
      if (kept.length > 0) chunks.push(kept)
      bytes += kept.length
      truncated ||= kept.length < chunk.length
    },
    result: () => Buffer.concat(chunks).toString('utf8'),
    truncated: () => truncated,
  }
}

function sessionKey(home, sessionId) {
  return `${path.resolve(home)}::${sessionId}`
}

function workspaceSlug(sessionId) {
  return createHash('sha256').update(String(sessionId)).digest('hex').slice(0, 24)
}

export function sanitizeSandboxFilename(raw) {
  const base = path.basename(String(raw ?? '').replaceAll('\\', '/')).trim()
  const cleaned = base
    .replace(/[\x00-\x1f\x7f<>:"|?*]/gu, '_')
    .replace(/^\.+/u, '')
    .slice(0, 120)
  return cleaned || 'file.bin'
}

function inferMime(filename) {
  const ext = path.extname(filename).slice(1).toLowerCase()
  return MIME_BY_EXT[ext] ?? 'application/octet-stream'
}

async function dirSizeBytes(dir) {
  let total = 0
  try {
    const entries = await readdir(dir, { withFileTypes: true })
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) total += await dirSizeBytes(full)
      else if (entry.isFile()) total += (await stat(full)).size
    }
  } catch {
    return total
  }
  return total
}

async function ensureSymlink(target, linkPath) {
  if (windows) return
  try {
    await lstat(linkPath)
  } catch {
    await symlink(target, linkPath).catch(() => undefined)
  }
}

async function evictExpiredWorkspaces() {
  const now = Date.now()
  for (const [key, entry] of workspaces) {
    if (now - entry.lastUsedAt > WORKSPACE_TTL_MS) {
      workspaces.delete(key)
      await rm(entry.root, { recursive: true, force: true }).catch(() => undefined)
    }
  }
  if (workspaces.size <= MAX_ACTIVE_WORKSPACES) return
  const sorted = [...workspaces.entries()].sort((a, b) => a[1].lastUsedAt - b[1].lastUsedAt)
  while (workspaces.size > MAX_ACTIVE_WORKSPACES && sorted.length > 0) {
    const [key, entry] = sorted.shift()
    workspaces.delete(key)
    await rm(entry.root, { recursive: true, force: true }).catch(() => undefined)
  }
}

export async function ensureSessionWorkspace(home, sessionId) {
  const id = typeof sessionId === 'string' ? sessionId.trim() : ''
  if (!id || id.length > 128) throw new Error('无效的会话标识')
  await evictExpiredWorkspaces()
  const key = sessionKey(home, id)
  let entry = workspaces.get(key)
  if (entry) {
    entry.lastUsedAt = Date.now()
    await mkdir(entry.inputDir, { recursive: true, mode: 0o700 })
    await mkdir(entry.workDir, { recursive: true, mode: 0o700 })
    await mkdir(entry.outputDir, { recursive: true, mode: 0o700 })
    await ensureSymlink('../input', path.join(entry.workDir, 'input'))
    await ensureSymlink('../output', path.join(entry.workDir, 'output'))
    return entry
  }
  const baseRoot = path.resolve(home, 'dsh-gptchat', 'workspaces', workspaceSlug(id))
  const inputDir = path.join(baseRoot, 'input')
  const workDir = path.join(baseRoot, 'work')
  const outputDir = path.join(baseRoot, 'output')
  await mkdir(inputDir, { recursive: true, mode: 0o700 })
  await mkdir(workDir, { recursive: true, mode: 0o700 })
  await mkdir(outputDir, { recursive: true, mode: 0o700 })
  const root = await realpath(baseRoot)
  entry = {
    home: path.resolve(home),
    sessionId: id,
    root,
    inputDir: path.join(root, 'input'),
    workDir: path.join(root, 'work'),
    outputDir: path.join(root, 'output'),
    lastUsedAt: Date.now(),
    artifacts: new Map(),
  }
  await ensureSymlink('../input', path.join(entry.workDir, 'input'))
  await ensureSymlink('../output', path.join(entry.workDir, 'output'))
  workspaces.set(key, entry)
  return entry
}

export async function syncSandboxFile({ home, sessionId, name, buffer }) {
  if (!Buffer.isBuffer(buffer)) throw new Error('文件内容必须是二进制数据')
  if (buffer.length > MAX_SYNC_FILE_BYTES) throw new Error('同步文件超过上限（50 MiB）')
  const ws = await ensureSessionWorkspace(home, sessionId)
  const currentBytes = await dirSizeBytes(ws.root)
  if (currentBytes + buffer.length > MAX_WORKSPACE_BYTES) {
    throw new Error('会话沙盒空间已满（上限 100 MiB）')
  }
  const safeName = sanitizeSandboxFilename(name)
  const target = path.join(ws.inputDir, safeName)
  await writeFile(target, buffer, { mode: 0o600 })
  const sha256 = createHash('sha256').update(buffer).digest('hex')
  return {
    name: safeName,
    path: `input/${safeName}`,
    size: buffer.length,
    sha256,
  }
}

export async function listSandboxFiles({ home, sessionId }) {
  const ws = await ensureSessionWorkspace(home, sessionId)
  const readDir = async (dir, prefix) => {
    const items = []
    try {
      const entries = await readdir(dir, { withFileTypes: true })
      for (const entry of entries) {
        if (!entry.isFile()) continue
        const info = await stat(path.join(dir, entry.name))
        items.push({ name: entry.name, path: `${prefix}/${entry.name}`, size: info.size })
      }
    } catch {
      // ignore
    }
    return items
  }
  return {
    input: await readDir(ws.inputDir, 'input'),
    output: await readDir(ws.outputDir, 'output'),
  }
}

export async function getSandboxWorkspaceSummary(home) {
  await evictExpiredWorkspaces()
  const root = path.resolve(home, 'dsh-gptchat', 'workspaces')
  let count = 0
  let totalBytes = 0
  try {
    const entries = await readdir(root, { withFileTypes: true })
    for (const entry of entries) {
      if (!entry.isDirectory()) continue
      count += 1
      totalBytes += await dirSizeBytes(path.join(root, entry.name))
    }
  } catch {
    // workspaces directory may not exist yet
  }
  return { root, count, totalBytes }
}

export async function cleanupSandboxWorkspaces(home) {
  const before = await getSandboxWorkspaceSummary(home)
  const resolvedHome = path.resolve(home)
  for (const [key, entry] of workspaces) {
    if (entry.home === resolvedHome) workspaces.delete(key)
  }
  await rm(before.root, { recursive: true, force: true }).catch(() => undefined)
  return { removed: before.count, freedBytes: before.totalBytes, root: before.root }
}

export async function openSessionWorkspaceDir({ home, sessionId, spawnImpl = spawn }) {
  const ws = await ensureSessionWorkspace(home, sessionId)
  const target = ws.root
  const [command, args, opts] = process.platform === 'darwin'
    ? ['/usr/bin/open', [target], { detached: true, stdio: 'ignore' }]
    : process.platform === 'win32'
      ? ['explorer.exe', [target], { detached: true, stdio: 'ignore', windowsHide: true }]
      : ['xdg-open', [target], { detached: true, stdio: 'ignore' }]
  await new Promise((resolve, reject) => {
    const child = spawnImpl(command, args, opts)
    let settled = false
    const done = (err) => {
      if (settled) return
      settled = true
      if (err) reject(err)
      else resolve()
    }
    child.once?.('error', done)
    child.once?.('spawn', () => {
      child.unref?.()
      done()
    })
    if (!child.once) done()
  })
  return { ok: true, path: target, outputDir: ws.outputDir }
}

export async function resetSandboxWorkspace({ home, sessionId }) {
  const key = sessionKey(home, sessionId)
  const entry = workspaces.get(key)
  workspaces.delete(key)
  const root = entry?.root ?? path.resolve(home, 'dsh-gptchat', 'workspaces', workspaceSlug(sessionId))
  await rm(root, { recursive: true, force: true }).catch(() => undefined)
}

export function readSandboxArtifact({ home, sessionId, artifactId }) {
  const key = sessionKey(home, sessionId)
  const entry = workspaces.get(key)
  if (!entry) return null
  entry.lastUsedAt = Date.now()
  const artifact = entry.artifacts.get(artifactId)
  if (!artifact) return null
  const resolved = path.resolve(artifact.filePath)
  if (!resolved.startsWith(entry.outputDir + path.sep)) return null
  return artifact
}

async function snapshotOutputDir(outputDir) {
  const map = new Map()
  try {
    const entries = await readdir(outputDir, { withFileTypes: true })
    for (const entry of entries) {
      if (!entry.isFile() || entry.isSymbolicLink()) continue
      const full = path.join(outputDir, entry.name)
      const info = await stat(full)
      map.set(entry.name, { mtimeMs: info.mtimeMs, size: info.size })
    }
  } catch {
    // ignore
  }
  return map
}

async function collectNewArtifacts(ws, before) {
  const artifacts = []
  try {
    const entries = await readdir(ws.outputDir, { withFileTypes: true })
    for (const entry of entries) {
      if (!entry.isFile() || entry.isSymbolicLink()) continue
      if (artifacts.length >= MAX_ARTIFACTS_PER_RUN) break
      const full = path.join(ws.outputDir, entry.name)
      const info = await stat(full)
      if (info.size === 0 || info.size > MAX_ARTIFACT_BYTES) continue
      const prev = before.get(entry.name)
      if (prev && prev.mtimeMs === info.mtimeMs && prev.size === info.size) continue
      const id = randomBytes(8).toString('hex')
      const mime = inferMime(entry.name)
      const isImage = PREVIEWABLE_IMAGE_MIMES.has(mime)
      const record = { id, name: entry.name, mime, size: info.size, isImage, filePath: full }
      ws.artifacts.set(id, record)
      artifacts.push({
        id,
        name: entry.name,
        mime,
        size: info.size,
        isImage,
        url: `/webchat/api/sandbox/artifact/${encodeURIComponent(ws.sessionId)}/${encodeURIComponent(id)}`,
      })
    }
  } catch {
    // ignore
  }
  return artifacts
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

function runIsolated({ binary, command, args, options }, timeout, signal, maxOutputBytes = MAX_OUTPUT_BYTES) {
  const startedAt = performance.now()
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      ...options,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    const stdout = limitedOutput(maxOutputBytes)
    const stderr = limitedOutput(MAX_OUTPUT_BYTES)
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

const MPL_CJK_RC = [
  'backend: Agg',
  'font.sans-serif: PingFang SC, Heiti SC, Hiragino Sans GB, STHeiti, Arial Unicode MS, Microsoft YaHei, SimHei, DejaVu Sans',
  'axes.unicode_minus: False',
].join('\n') + '\n'

async function ensureMplConfig(mplDir) {
  await mkdir(mplDir, { recursive: true, mode: 0o700 })
  await writeFile(path.join(mplDir, 'matplotlibrc'), MPL_CJK_RC, { mode: 0o600 })
}

export async function executePython({
  home,
  code,
  sessionId,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  maxOutputBytes = MAX_OUTPUT_BYTES,
  signal,
}) {
  if (typeof code !== 'string' || !code.trim()) return failed('代码不能为空')
  if (Buffer.byteLength(code, 'utf8') > MAX_CODE_BYTES) return failed('代码长度超出上限（64 KiB）')
  if (signal?.aborted) return failed('执行已取消')
  const runtime = await getPythonRuntime(home)
  if (runtime.state !== 'ready') return failed('隔离的 Python 环境尚未就绪')
  if (activeRuns >= maxRuns) return failed('Python 沙箱正忙，请稍后重试')

  activeRuns += 1
  let ephemeralTmp
  try {
    const timeout = Math.max(MIN_TIMEOUT_MS, Math.min(MAX_TIMEOUT_MS, Math.round(Number(timeoutMs) || DEFAULT_TIMEOUT_MS)))
    const cpu = Math.ceil(timeout / 1000) + 1
    let ws = null
    let workDir
    let readOnlyDirs = []
    let writableDirs = []
    let policyDir
    let extraEnv = { MPLBACKEND: 'Agg' }
    let beforeOutput = null

    if (typeof sessionId === 'string' && sessionId.trim()) {
      ws = await ensureSessionWorkspace(home, sessionId)
      const usedBytes = await dirSizeBytes(ws.root)
      if (usedBytes > MAX_WORKSPACE_BYTES) {
        return failed('会话沙盒空间已满（上限 100 MiB），请新建对话后重试')
      }
      workDir = ws.workDir
      readOnlyDirs = [ws.inputDir]
      writableDirs = [ws.outputDir]
      policyDir = ws.root
      const mplDir = path.join(ws.workDir, '.mplconfig')
      await ensureMplConfig(mplDir)
      extraEnv = {
        SANDBOX_INPUT_DIR: ws.inputDir,
        SANDBOX_OUTPUT_DIR: ws.outputDir,
        MPLCONFIGDIR: mplDir,
        MPLBACKEND: 'Agg',
      }
      beforeOutput = await snapshotOutputDir(ws.outputDir)
    } else {
      ephemeralTmp = await mkdtemp(path.join(os.tmpdir(), 'dsh-gptchat-python-'))
      workDir = await realpath(ephemeralTmp)
      const mplDir = path.join(workDir, '.mplconfig')
      await ensureMplConfig(mplDir)
      extraEnv = { MPLCONFIGDIR: mplDir, MPLBACKEND: 'Agg' }
    }

    const script = path.join(workDir, '.dsh_script.py')
    await writeFile(script, code, { mode: 0o600 })
    const args = windows ? ['-c', windowsBootstrap, script] : ['-c', bootstrap, script, String(cpu)]
    const launch = await isolatedPython(runtime, workDir, args, { readOnlyDirs, writableDirs, extraEnv, policyDir })
    if (signal?.aborted) return failed('执行已取消')
    const result = await runIsolated(launch, timeout, signal, maxOutputBytes)
    const artifacts = ws ? await collectNewArtifacts(ws, beforeOutput) : []
    return { ...result, artifacts }
  } finally {
    activeRuns -= 1
    if (ephemeralTmp) await rm(ephemeralTmp, { recursive: true, force: true }).catch(() => undefined)
  }
}
