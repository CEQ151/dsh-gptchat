import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const output = process.argv[2]
if (!output) throw new Error('Usage: node scripts/prepare-hybrid-web-replay.mjs <new-bundle-dir>')
const target = path.resolve(output)
const root = path.resolve(import.meta.dirname, '..')
mkdirSync(target)

const bundleFiles = [
  'package.json', 'index.js', 'client.js', 'cordis.patch.yml', 'icon.svg',
  'src', 'locale', 'webview/dist', 'webview/brand-mark.svg',
]
for (const file of bundleFiles) {
  cpSync(path.join(root, file), path.join(target, file), { recursive: true })
}

const routes = path.join(target, 'src', 'webview.js')
const source = readFileSync(routes, 'utf8')
const proxy = '        await proxyMessages(ctx, req, res)'
if (source.split(proxy).length !== 2) throw new Error('Could not locate the Messages proxy call.')
cpSync(
  path.join(root, 'test/fixtures/hybrid-visuals.mjs'),
  path.join(target, 'src/hybrid-replay-test.mjs')
)
writeFileSync(routes, [
  "import { replayHybridMessages } from './hybrid-replay-test.mjs'",
  source.replace(proxy, '        await replayHybridMessages(req, res)'),
].join('\n'))
console.log(target)
