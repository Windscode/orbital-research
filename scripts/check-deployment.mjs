/** Run after a production build and a successful Pages deployment, never as an offline test.
 * Supply additional public asset paths as arguments (no host or private files).
 */
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const site = new URL('https://windscode.github.io/orbital-research/')
const dist = new URL('../dist/', import.meta.url)
const paths = new Set([
  'index.html',
  'data/gaia/transits.json',
  'data/junocam/scan.bin',
  'models/mercury.glb',
  'data/lro/orbit.json',
  'images/fleet-v26/juno.webp',
  'data/pluto/72p.bin',
  'data/jwst/LICENSE-STPSF.txt',
  'data/lucy/lor_0752129587_03607_00001_1x1_eng_04.xml',
  'data/sharad/clutter.webp',
  'data/insight/arm.json',
  ...process.argv.slice(2),
])
const home = await readFile(new URL('index.html', dist), 'utf8')
for (const match of home.matchAll(
  /(?:src|href)="\.\/(assets\/[\w.-]+\.(?:js|css))"/g,
))
  paths.add(match[1])
assert.ok(
  [...paths].some((p) => p.startsWith('assets/index-') && p.endsWith('.js')),
  'Missing module in built HTML',
)
function hash(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}
async function compare(path) {
  assert.match(
    path,
    /^(index\.html|(?:assets|images|data|models|repro)\/[\w.\/-]+)$/,
  )
  assert.ok(!path.includes('..'))
  const local = await readFile(new URL(path, dist))
  // Git stores index.html with LF. Normalize only the local Windows HTML
  // entry to that checkout format. Never touch assets or the reply bytes.
  const expected =
    path === 'index.html'
      ? Buffer.from(local.toString('utf8').replaceAll('\r\n', '\n'))
      : local
  if (local.length !== expected.length)
    console.log('Compared HTML to its LF checkout form')
  const response = await fetch(new URL(path, site), {
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
    cache: 'no-cache',
  })
  if (!response.ok) throw new Error('HTTP ' + response.status)
  const bytes = new Uint8Array(await response.arrayBuffer())
  const digest = hash(bytes)
  assert.equal(
    digest,
    hash(expected),
    'Deployed bytes differ from dist for ' + path,
  )
  return { path, size: bytes.length, digest }
}
const queue = [...paths],
  results = []
async function worker() {
  while (queue.length) {
    const path = queue.shift()
    try {
      results.push(await compare(path))
    } catch (error) {
      console.error('FAIL', path, error.cause?.message || error.message)
      process.exitCode = 1
    }
  }
}
await Promise.all([worker(), worker(), worker()])
for (const item of results.sort((a, b) => a.path.localeCompare(b.path)))
  console.log(item.digest, item.size, item.path)
console.log(
  new Date().toISOString(),
  site.href,
  results.length + '/' + paths.size,
  'files matched SHA-256;',
  results.reduce((n, r) => n + r.size, 0),
  'bytes',
)
