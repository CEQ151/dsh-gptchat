import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { constants, createReadStream } from 'node:fs'
import { access, mkdir, mkdtemp, rename, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { appContainerSetup, isolatedPython, seatbelt, systemRoot, windows } from './python-isolation.js'

const exec = promisify(execFile)
const release = '20261201'
const version = '3.13.18'
const builds = {
  darwin: {
    arm64: ['aarch64-apple-darwin', '2b0c3a141c5af9ea19383ecfc42fd52158e9ef74cfdaf5a18050534436bf27b1'],
    x64: ['x86_64-apple-darwin', '2ed9f2af4634f6bf424ef4b0f931a8df5fca11c5f2bf102f1663b7c10dc5b423'],
  },
  win32: {
    arm64: ['aarch64-pc-windows-msvc', 'de58bd3391e4950085ad1886dee1969b0f290f7be6f81348e87e9606dc4f30bc'],
    x64: ['x86_64-pc-windows-msvc', 'f8d22ea1ca7274e0f48910911c0082b5b0562b1dd254d1aafa56887a2b4eee10'],
  },
}
const build = builds[process.platform]?.[process.arch]
const installations = new Map()
const failures = new Map()
const runtimeRevision = `py-${version}-${release}-${process.platform}-${process.arch}-r2`
const requirements = fileURLToPath(new URL('./python-requirements.txt', import.meta.url))
const pythonBinary = (root) => windows ? path.join(root, 'python.exe') : path.join(root, 'bin', 'python3')
const systemBinary = (name) => windows ? path.join(systemRoot, 'System32', `${name}.exe`) : `/usr/bin/${name}`

export const pythonPackages = ['numpy', 'scipy', 'sympy', 'mpmath']

async function executable(binary) {
  try {
    await access(binary, constants.X_OK)
    return true
  } catch {
    return false
  }
}

function installDirectory(home) {
  return path.resolve(home, 'dsh-gptchat', 'runtime', runtimeRevision)
}

export async function getPythonRuntime(home) {
  const destination = installDirectory(home)
  if (!build || (!windows && !await executable(seatbelt))) {
    return { state: 'unsupported' }
  }
  const binary = pythonBinary(destination)
  if (await executable(binary)) return { state: 'ready', home: destination, binary, version }
  if (installations.has(destination)) return { state: 'installing' }
  const error = failures.get(destination)
  return error ? { state: 'error', error } : { state: 'missing' }
}

async function verifyDigest(file, expected) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(file)) hash.update(chunk)
  if (hash.digest('hex') !== expected) throw new Error(digestError)
}

function downloadEnv(staging) {
  const env = windows
    ? { SystemRoot: systemRoot, WINDIR: systemRoot, TEMP: staging, TMP: staging }
    : { PATH: '/usr/bin:/bin', TMPDIR: staging }
  env.PIP_CONFIG_FILE = windows ? 'nul' : '/dev/null'
  for (const name of ['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'NO_PROXY', 'http_proxy', 'https_proxy', 'all_proxy', 'no_proxy']) {
    if (process.env[name]) env[name] = process.env[name]
  }
  return env
}

async function verifyIsolatedRuntime(runtime) {
  const tmp = await mkdtemp(path.join(tmpdir(), 'gptchat-runtime-check-'))
  try {
    const probe = await isolatedPython(runtime, tmp, ['-c', [
      'import numpy, scipy.linalg, sympy, mpmath',
      'from pathlib import Path',
      'assert scipy.linalg.det(numpy.eye(2)) == 1',
      'assert sympy.Rational(1, 3) + sympy.Rational(1, 6) == sympy.Rational(1, 2)',
      'assert mpmath.cos(0) == 1',
      'Path("probe.txt").write_text("ok", encoding="utf-8")',
    ].join('\n')])
    await exec(probe.command, probe.args, { ...probe.options, timeout: 20_000, maxBuffer: 1024 * 1024 })
  } finally {
    await rm(tmp, { recursive: true, force: true }).catch(() => undefined)
  }
}

const downloadError = 'Python 环境安装失败。请确认可访问 GitHub 和 PyPI 后重试。'
const isolationError = 'Python 隔离环境自检失败。请检查系统是否允许启动计算沙箱后重试。'
const digestError = 'Python 安装包的 SHA-256 不匹配'

async function provision(destination) {
  const parent = path.dirname(destination)
  await mkdir(parent, { recursive: true, mode: 0o700 })
  const staging = await mkdtemp(path.join(parent, '.install-'))
  try {
    const [target, digest] = build
    const asset = `cpython-${version}%2B${release}-${target}-install_only.tar.gz`
    const url = `https://github.com/astral-sh/python-build-standalone/releases/download/${release}/${asset}`
    const archive = path.join(staging, 'python.tar.gz')
    const options = { cwd: staging, env: downloadEnv(staging), maxBuffer: 1024 * 1024, windowsHide: true }
    await exec(systemBinary('curl'), [
      '-q', '--fail', '--silent', '--show-error', '--location', '--proto', '=https',
      '--proto-redir', '=https', '--max-time', '120', '--max-filesize', '60000000',
      '--output', archive, url,
    ], { ...options, timeout: 125_000 })
    await verifyDigest(archive, digest)
    await exec(systemBinary('tar'), ['-xzf', archive, '-C', staging], { ...options, timeout: 45_000 })
    const unpacked = path.join(staging, 'python')
    const python = pythonBinary(unpacked)
    await exec(python, [
      '-I', '-m', 'pip', '--disable-pip-version-check', '--no-input', '--no-cache-dir',
      'install', '--index-url', 'https://pypi.org/simple', '--only-binary=:all:',
      '--require-hashes', '-r', requirements,
    ], { ...options, timeout: 150_000 })
    try {
      if (windows) {
        const env = { ...options.env, LOCALAPPDATA: process.env.LOCALAPPDATA, USERPROFILE: process.env.USERPROFILE }
        await exec(python, appContainerSetup(unpacked, destination), { ...options, env, timeout: 20_000 })
      }
      await verifyIsolatedRuntime({ home: unpacked, binary: python, destination })
    } catch {
      throw new Error(isolationError)
    }
    try {
      await rename(unpacked, destination)
    } catch (error) {
      // 另一宿主可能已经安装并原子替换好了同一个固定版本。
      if (!await executable(pythonBinary(destination))) throw error
    }
  } finally {
    await rm(staging, { recursive: true, force: true }).catch(() => undefined)
  }
}

export async function startPythonRuntime(home, { retry = false } = {}) {
  const runtime = await getPythonRuntime(home)
  if (runtime.state !== 'missing' && !(retry && runtime.state === 'error')) return runtime
  const destination = installDirectory(home)
  if (!installations.has(destination)) {
    failures.delete(destination)
    const pending = provision(destination).catch((error) => {
      // 子进程错误可能包含下载地址或代理配置，只在可控范围内对前端报告原因。
      const message = [digestError, isolationError].includes(error.message) ? error.message : downloadError
      failures.set(destination, message)
    }).finally(() => installations.delete(destination))
    installations.set(destination, pending)
  }
  return { state: 'installing' }
}
