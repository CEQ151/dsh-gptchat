import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { constants, createReadStream } from 'node:fs'
import { access, mkdir, mkdtemp, rename, rm } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const exec = promisify(execFile)
const release = '20261201'
const version = '3.13.18'
const builds = {
  arm64: ['aarch64', '2b0c3a141c5af9ea19383ecfc42fd52158e9ef74cfdaf5a18050534436bf27b1'],
  x64: ['x86_64', '2ed9f2af4634f6bf424ef4b0f931a8df5fca11c5f2bf102f1663b7c10dc5b423'],
}
const installations = new Map()
const failures = new Map()
const runtimeRevision = `python-${version}-${release}-${process.arch}-r1`
const requirements = fileURLToPath(new URL('./python-requirements.txt', import.meta.url))

export const seatbelt = '/usr/bin/sandbox-exec'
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
  if (process.platform !== 'darwin' || !Object.hasOwn(builds, process.arch) || !await executable(seatbelt)) {
    return { state: 'unsupported' }
  }
  const binary = path.join(destination, 'bin', 'python3')
  if (await executable(binary)) return { state: 'ready', home: destination, binary, version }
  if (installations.has(destination)) return { state: 'installing' }
  const error = failures.get(destination)
  return error ? { state: 'error', error } : { state: 'missing' }
}

async function verifyDigest(file, expected) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(file)) hash.update(chunk)
  if (hash.digest('hex') !== expected) throw new Error('Python 安装包的 SHA-256 不匹配')
}

function downloadEnv() {
  const env = { PATH: '/usr/bin:/bin', PIP_CONFIG_FILE: '/dev/null' }
  for (const name of ['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'NO_PROXY', 'http_proxy', 'https_proxy', 'all_proxy', 'no_proxy']) {
    if (process.env[name]) env[name] = process.env[name]
  }
  return env
}

async function provision(destination) {
  const parent = path.dirname(destination)
  await mkdir(parent, { recursive: true, mode: 0o700 })
  const staging = await mkdtemp(path.join(parent, '.install-'))
  try {
    const [arch, digest] = builds[process.arch]
    const asset = `cpython-${version}%2B${release}-${arch}-apple-darwin-install_only.tar.gz`
    const url = `https://github.com/astral-sh/python-build-standalone/releases/download/${release}/${asset}`
    const archive = path.join(staging, 'python.tar.gz')
    const options = { cwd: staging, env: downloadEnv(), maxBuffer: 1024 * 1024 }
    await exec('/usr/bin/curl', [
      '-q', '--fail', '--silent', '--show-error', '--location', '--proto', '=https',
      '--proto-redir', '=https', '--max-time', '120', '--max-filesize', '40000000',
      '--output', archive, url,
    ], { ...options, timeout: 125_000 })
    await verifyDigest(archive, digest)
    await exec('/usr/bin/tar', ['-xzf', archive, '-C', staging], { ...options, timeout: 45_000 })
    const unpacked = path.join(staging, 'python')
    const python = path.join(unpacked, 'bin', 'python3')
    await exec(python, [
      '-I', '-m', 'pip', '--disable-pip-version-check', '--no-input', '--no-cache-dir',
      'install', '--index-url', 'https://pypi.org/simple', '--only-binary=:all:',
      '--require-hashes', '-r', requirements,
    ], { ...options, timeout: 150_000 })
    await exec(python, ['-I', '-c', `import ${pythonPackages.join(', ')}`], { ...options, timeout: 20_000 })
    try {
      await rename(unpacked, destination)
    } catch (error) {
      // 另一宿主可能已经安装并原子替换好了同一个固定版本。
      if (!await executable(path.join(destination, 'bin', 'python3'))) throw error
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
      const message = error.message === 'Python 安装包的 SHA-256 不匹配'
        ? error.message
        : 'Python 环境安装失败。请确认可访问 GitHub 和 PyPI 后重试。'
      failures.set(destination, message)
    }).finally(() => installations.delete(destination))
    installations.set(destination, pending)
  }
  return { state: 'installing' }
}
