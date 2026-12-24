import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { constants, createReadStream } from 'node:fs'
import { access, mkdir, mkdtemp, rename, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { appContainerSetup, isolatedPython, seatbelt, systemRoot, windows } from './python-isolation.js'
import { resolveEffectiveProxy } from './network-config.js'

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
const runtimeRevision = `py-${version}-${release}-${process.platform}-${process.arch}-r4`
const requirements = fileURLToPath(new URL('./python-requirements.txt', import.meta.url))
const pythonBinary = (root) => windows ? path.join(root, 'python.exe') : path.join(root, 'bin', 'python3')
const systemBinary = (name) => windows ? path.join(systemRoot, 'System32', `${name}.exe`) : `/usr/bin/${name}`

export const pythonPackages = [
  'numpy', 'scipy', 'sympy', 'mpmath',
  'pandas', 'matplotlib', 'pypdf', 'pdfplumber', 'openpyxl', 'python-docx', 'python-pptx', 'reportlab', 'pillow',
]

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

function downloadEnv(staging, proxyUrl = '') {
  const env = windows
    ? { SystemRoot: systemRoot, WINDIR: systemRoot, TEMP: staging, TMP: staging }
    : { PATH: '/usr/bin:/bin', TMPDIR: staging }
  env.PIP_CONFIG_FILE = windows ? 'nul' : '/dev/null'
  for (const name of ['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'NO_PROXY', 'http_proxy', 'https_proxy', 'all_proxy', 'no_proxy']) {
    if (process.env[name]) env[name] = process.env[name]
  }
  if (proxyUrl) {
    env.HTTP_PROXY = proxyUrl
    env.HTTPS_PROXY = proxyUrl
    env.http_proxy = proxyUrl
    env.https_proxy = proxyUrl
  }
  return env
}

const PYPI_INDEXES = [
  'https://pypi.org/simple',
  'https://pypi.tuna.tsinghua.edu.cn/simple',
  'https://mirrors.aliyun.com/pypi/simple',
]

function pythonDownloadUrls(releaseTag, asset) {
  const official = `https://github.com/astral-sh/python-build-standalone/releases/download/${releaseTag}/${asset}`
  return [
    official,
    `https://mirror.ghproxy.com/${official}`,
    `https://ghfast.top/${official}`,
  ]
}

async function verifyIsolatedRuntime(runtime) {
  const tmp = await mkdtemp(path.join(tmpdir(), 'gptchat-runtime-check-'))
  try {
    const probe = await isolatedPython(runtime, tmp, ['-c', [
      'import os, numpy, scipy.linalg, sympy, mpmath, pandas, matplotlib, pypdf, pdfplumber, openpyxl, docx, pptx, reportlab, PIL',
      'from pathlib import Path',
      'assert scipy.linalg.det(numpy.eye(2)) == 1',
      'assert sympy.Rational(1, 3) + sympy.Rational(1, 6) == sympy.Rational(1, 2)',
      'assert mpmath.cos(0) == 1',
      'assert pandas.DataFrame({"a": [1, 2]})["a"].sum() == 3',
      'Path("probe.txt").write_text("ok", encoding="utf-8")',
    ].join('\n')], { extraEnv: { MPLCONFIGDIR: path.join(tmp, '.mplconfig'), MPLBACKEND: 'Agg' } })
    await exec(probe.command, probe.args, { ...probe.options, timeout: 30_000, maxBuffer: 1024 * 1024 })
  } finally {
    await rm(tmp, { recursive: true, force: true }).catch(() => undefined)
  }
}

const digestError = 'Python 安装包的 SHA-256 不匹配'

async function provision(home, destination) {
  let stage = '创建安装目录'
  let staging
  try {
    const parent = path.dirname(destination)
    await mkdir(parent, { recursive: true, mode: 0o700 })
    staging = await mkdtemp(path.join(parent, '.install-'))
    const [target, digest] = build
    const asset = `cpython-${version}%2B${release}-${target}-install_only.tar.gz`
    const { proxy } = await resolveEffectiveProxy(home)
    // Windows 的系统 curl 和 tar 可能不支持命令行参数中的非 ASCII 路径。
    const archive = 'python.tar.gz'
    const options = { cwd: staging, env: downloadEnv(staging, proxy), maxBuffer: 1024 * 1024, windowsHide: true }
    stage = '下载 Python 运行时'
    const urls = pythonDownloadUrls(release, asset)
    let downloaded = false
    let lastDownloadError
    for (const url of urls) {
      try {
        await exec(systemBinary('curl'), [
          '-q', '--fail', '--silent', '--show-error', '--location', '--proto', '=https',
          '--proto-redir', '=https', '--connect-timeout', '15', '--max-time', '120', '--max-filesize', '60000000',
          '--output', archive, url,
        ], { ...options, timeout: 125_000 })
        stage = '校验 Python 安装包'
        await verifyDigest(path.join(staging, archive), digest)
        downloaded = true
        break
      } catch (error) {
        lastDownloadError = error
        await rm(path.join(staging, archive), { force: true }).catch(() => undefined)
      }
    }
    if (!downloaded) throw lastDownloadError
    stage = '解包 Python'
    await exec(systemBinary('tar'), ['-xzf', archive], { ...options, timeout: 45_000 })
    const unpacked = path.join(staging, 'python')
    const python = pythonBinary(unpacked)
    stage = '安装科学计算与文档库'
    let pipInstalled = false
    let lastPipError
    // 无代理时优先试国内镜像加速，有代理时优先官方源；无论走哪个源均强制 --require-hashes 校验。
    const indexes = proxy ? PYPI_INDEXES : [PYPI_INDEXES[1], PYPI_INDEXES[2], PYPI_INDEXES[0]]
    for (const indexUrl of indexes) {
      try {
        await exec(python, [
          '-I', '-m', 'pip', '--disable-pip-version-check', '--no-input', '--no-cache-dir',
          'install', '--index-url', indexUrl, '--only-binary=:all:',
          '--require-hashes', '--timeout', '30', '-r', requirements,
        ], { ...options, timeout: 300_000 })
        pipInstalled = true
        break
      } catch (error) {
        lastPipError = error
      }
    }
    if (!pipInstalled) throw lastPipError
    if (windows) {
      stage = '配置 Windows AppContainer'
      const env = { ...options.env, LOCALAPPDATA: process.env.LOCALAPPDATA, USERPROFILE: process.env.USERPROFILE }
      await exec(python, appContainerSetup(unpacked, destination), { ...options, env, timeout: 20_000 })
    }
    stage = '在系统沙箱中自检'
    await verifyIsolatedRuntime({ home: unpacked, binary: python, destination })
    stage = '启用已安装的 Python'
    try {
      await rename(unpacked, destination)
    } catch (error) {
      // 另一宿主可能已经安装并原子替换好了同一个固定版本。
      if (!await executable(pythonBinary(destination))) throw error
    }
  } catch (error) {
    if (error.message === digestError) throw error
    // 保留退出码或系统错误编号，避免把子进程的命令、代理配置和本地路径暴露给前端。
    const winError = error.stderr?.match(/\b(?:WinError (\d+)|(?:AppContainerProfile|FromAppContainerName): (0x[0-9a-f]+))\b/iu)
    const code = winError?.[1] ?? winError?.[2] ?? error.code
    const detail = /^(?:\d+|0x[0-9a-f]+|E[A-Z0-9_]+)$/u.test(String(code)) ? `（${code}）` : ''
    throw new Error(`Python 准备失败（${stage}${detail}），普通聊天不受影响；可稍后点「重试安装」，或在下方配置网络代理。`)
  } finally {
    if (staging) await rm(staging, { recursive: true, force: true }).catch(() => undefined)
  }
}

export async function startPythonRuntime(home, { retry = false } = {}) {
  const runtime = await getPythonRuntime(home)
  if (runtime.state !== 'missing' && !(retry && runtime.state === 'error')) return runtime
  const destination = installDirectory(home)
  if (!installations.has(destination)) {
    failures.delete(destination)
    const pending = provision(home, destination).catch((error) => {
      failures.set(destination, error.message)
    }).finally(() => installations.delete(destination))
    installations.set(destination, pending)
  }
  return { state: 'installing' }
}
