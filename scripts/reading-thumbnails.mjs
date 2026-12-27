import { loadTypeScript } from './load-typescript.mjs'
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import sharp from 'sharp'

const { studies } = loadTypeScript('src/studyCatalog.ts')
const { studyIllustration } = loadTypeScript('src/research/continuations.ts')
const out = 'public/images/reading-v27/'
const path = 'research/reading-previews-v27.json'
const update = process.argv.includes('--write')
const digest = (b) => createHash('sha256').update(b).digest('hex')
const current = {}
let total = 0,
  original = 0
if (update) mkdirSync(out, { recursive: true })
for (const s of studies) {
  const { source, img } = studyIllustration(s.id)
  if (img === source) continue // Keep the original vector diagrams.
  const name = img.slice(img.lastIndexOf('/') + 1)
  if (current[name]) {
    assert.equal(
      current[name].source,
      source,
      'Use distinct names for ' + source,
    )
    continue
  }
  const full = readFileSync('public' + source)
  if (update) {
    await sharp(full)
      .rotate()
      .resize({
        width: 312,
        height: 240,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: 82, alphaQuality: 92 })
      .toFile('public' + img)
  }
  const preview = readFileSync('public' + img)
  const a = await sharp(full).metadata(),
    b = await sharp(preview).metadata()
  assert.equal(b.format, 'webp')
  assert.ok(
    b.width <= 312 &&
      b.height <= 240 &&
      b.width <= a.width &&
      b.height <= a.height,
  )
  assert.ok(
    Math.abs(b.width - (b.height * a.width) / a.height) <=
      Math.max(1, a.width / a.height),
    source,
  )
  if (a.hasAlpha) assert.ok(b.hasAlpha, source)
  assert.ok(preview.length < 50000, img)
  current[name] = { source, input: digest(full), output: digest(preview) }
  total += preview.length
  original += full.length
}
assert.deepEqual(readdirSync(out).sort(), Object.keys(current).sort())
if (update) writeFileSync(path, JSON.stringify(current, null, 2) + '\n')
else
  assert.deepEqual(
    current,
    JSON.parse(readFileSync(path, 'utf8')),
    'refresh with node scripts/reading-thumbnails.mjs --write',
  )
console.log('PASS related reading previews', {
  files: Object.keys(current).length,
  original,
  total,
})
