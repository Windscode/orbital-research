import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { loadTypeScript } from './load-typescript.mjs'

const { directoryThumbnail, lessonDirectory } = loadTypeScript('src/directoryData.ts')
const { plates, plateImage } = loadTypeScript('src/lessonPlates.ts')
const { items } = loadTypeScript('src/instrumentPlates.ts')
const { compareMedia } = loadTypeScript('src/mediaOrder.ts')
const read = name => JSON.parse(readFileSync('research/' + name, 'utf8'))
const media = readdirSync('research').filter(n => /^media-.*\.json$/.test(n))
  .sort().map(read).filter(Array.isArray).flat().sort(compareMedia)
const library = lessonDirectory(read('learning.json'), read('knowledge-graph.json'), media)
const contact = plates.map(p => plateImage(p.image))
const gallery = items.map(p => '/' + p.image)
const sources = new Set([
  ...contact, ...gallery, ...library.lessons.flatMap(l => l.image ? [l.image.src] : []),
])
const dir = 'public/images/directory-v28/'
const write = process.argv.includes('--write')
const digest = data => createHash('sha256').update(data).digest('hex')
const records = {}
if (write) mkdirSync(dir, { recursive: true })
for (const source of sources) {
  assert(/^\/(images|data)\//.test(source) && !source.includes('..'), source)
  const image = directoryThumbnail(source)
  if (image === source) {
    assert(source.endsWith('.svg'))
    continue
  }
  const name = image.split('/').at(-1)
  assert(!records[name], 'Duplicate thumbnail name: ' + name)
  const original = readFileSync('public' + source)
  // No crop, overlays or contrast changes. Full images remain linked by the
  // primary plates. 400 px covers two device pixels on the 180 px filmstrip.
  if (write) {
    await sharp(original).rotate()
      .resize({ width: 400, height: 288, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 83, alphaQuality: 95 })
      .toFile(dir + name)
  }
  const output = readFileSync(dir + name)
  const a = await sharp(original).metadata()
  const b = await sharp(output).metadata()
  assert.equal(b.format, 'webp')
  assert(b.width <= 400 && b.height <= 288 && b.width <= a.width && b.height <= a.height)
  assert(Math.abs(b.width - b.height * a.width / a.height) <= Math.max(1, a.width / a.height))
  if (a.hasAlpha) assert(b.hasAlpha)
  assert(output.length < original.length && output.length < 60000, source)
  records[name] = { source, input: digest(original), output: digest(output) }
}
if (write) writeFileSync(dir + 'sources.json', JSON.stringify(records, null, 2) + '\n')
assert.deepEqual(records, JSON.parse(readFileSync(dir + 'sources.json', 'utf8')),
  'Refresh with node scripts/directory-thumbnails.mjs --write')
assert.deepEqual(readdirSync(dir).sort(), [...Object.keys(records), 'sources.json'].sort())
const bytes = paths => paths.reduce((sum, path) => sum + readFileSync('public' + path).length, 0)
function measure(paths) {
  return { originals: bytes(paths), previews: bytes(paths.map(directoryThumbnail)) }
}
console.log('PASS directory thumbnail source mapping', {
  files: Object.keys(records).length, contact: measure(contact), gallery: measure(gallery),
})
