import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export function resolve(specifier, context, nextResolve) {
  if (
    (specifier.startsWith('./') || specifier.startsWith('../')) &&
    specifier.endsWith('.js') &&
    context.parentURL?.startsWith('file://')
  ) {
    const parentDir = path.dirname(fileURLToPath(context.parentURL))
    const tsPath = path.resolve(parentDir, specifier.slice(0, -3) + '.ts')
    if (existsSync(tsPath)) {
      return { url: pathToFileURL(tsPath).href, shortCircuit: true }
    }
  }
  return nextResolve(specifier, context)
}

export function load(url, context, nextLoad) {
  if (url.endsWith('/services/api/client.ts')) {
    return {
      format: 'module',
      shortCircuit: true,
      source: 'export class ApiError extends Error {}',
    }
  }
  if (url.endsWith('/services/chat/history/errors.ts')) {
    return {
      format: 'module',
      shortCircuit: true,
      source: 'export class BackupError extends Error { constructor(key) { super(key); this.key = key } }\nexport const fail = (key) => { throw new BackupError(key) }',
    }
  }
  return nextLoad(url, context)
}
