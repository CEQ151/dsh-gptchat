import { createHash } from 'node:crypto'
import { realpath, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const seatbelt = '/usr/bin/sandbox-exec'
export const windows = process.platform === 'win32'
export const systemRoot = process.env.SystemRoot || 'C:\\Windows'
const launcher = fileURLToPath(new URL('./python-appcontainer.py', import.meta.url))

const subpath = (value) => `(subpath ${JSON.stringify(value)})`
const literal = (value) => `(literal ${JSON.stringify(value)})`

export function buildSeatbeltProfile(tmp, pythonHome, pythonBinary, { readOnlyDirs = [], writableDirs = [] } = {}) {
  const systemRead = ['/System/Library', '/usr/lib', '/usr/share/locale', '/System/Library/Fonts', '/Library/Fonts']
  // dyld 打开根目录取得系统共享镜像，单独允许根目录，不向下继承。
  const readableFiles = ['/', '/dev/null', '/dev/random', '/dev/urandom', '/private/etc/localtime']
  const readPaths = [tmp, ...writableDirs, ...readOnlyDirs, pythonHome, ...systemRead]
  const writePaths = [tmp, ...writableDirs]
  return [
    '(version 1)',
    '(deny default)',
    '(deny network*)',
    '(allow sysctl-read)',
    `(allow process-exec ${literal(pythonBinary)})`,
    `(allow file-map-executable ${[pythonHome, ...systemRead].map(subpath).join(' ')})`,
    `(allow file-read* ${readPaths.map(subpath).join(' ')} ${readableFiles.map(literal).join(' ')})`,
    `(allow file-write* ${writePaths.map(subpath).join(' ')} ${literal('/dev/null')})`,
  ].join('\n')
}

function containerName(destination) {
  // CreateAppContainerProfile accepts at most 64 characters.
  return 'GPTChat.Python.' + createHash('sha256').update(destination.toLowerCase()).digest('hex').slice(0, 48)
}

export function appContainerSetup(pythonHome, destination) {
  return ['-I', '-S', '-B', launcher, 'prepare', containerName(destination), pythonHome]
}

export async function isolatedPython(runtime, tmp, pythonArgs, { readOnlyDirs = [], writableDirs = [], extraEnv = {}, policyDir } = {}) {
  const cwd = await realpath(tmp)
  const binary = await realpath(runtime.binary)
  const resolvedRo = await Promise.all(readOnlyDirs.map((dir) => realpath(dir)))
  const resolvedRw = await Promise.all(writableDirs.map((dir) => realpath(dir)))
  const args = ['-I', '-B', '-u', '-X', 'utf8', ...pythonArgs]
  const threadLimits = { OPENBLAS_NUM_THREADS: '1', VECLIB_MAXIMUM_THREADS: '1', OMP_NUM_THREADS: '1' }
  if (windows) {
    const aclFlags = [
      ...resolvedRo.flatMap((dir) => ['--ro', dir]),
      ...resolvedRw.flatMap((dir) => ['--rw', dir]),
    ]
    return {
      binary,
      command: binary,
      args: ['-I', '-S', '-B', launcher, 'run', containerName(runtime.destination ?? runtime.home), ...aclFlags, '--', ...args],
      options: {
        cwd, windowsHide: true,
        env: {
          SystemRoot: systemRoot, WINDIR: systemRoot, TEMP: cwd, TMP: cwd,
          LOCALAPPDATA: process.env.LOCALAPPDATA, USERPROFILE: process.env.USERPROFILE,
          ...threadLimits, ...extraEnv,
        },
      },
    }
  }
  const policyTarget = policyDir ? await realpath(policyDir) : cwd
  const policy = path.join(policyTarget, 'sandbox.sb')
  await writeFile(
    policy,
    buildSeatbeltProfile(cwd, await realpath(runtime.home), binary, { readOnlyDirs: resolvedRo, writableDirs: resolvedRw }),
    { mode: 0o600 }
  )
  return {
    binary,
    command: seatbelt,
    args: ['-f', policy, binary, ...args],
    options: {
      cwd,
      env: { PATH: '/dev/null', HOME: cwd, TMPDIR: cwd, LANG: 'en_US.UTF-8', ...threadLimits, ...extraEnv },
    },
  }
}
