import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import sharp from 'sharp'

const manifest = 'research/fleet-renderings-v26.json'
const output = 'public/images/fleet-v26/'
const read = (path) => JSON.parse(readFileSync(path, 'utf8'))
const cameras = read('research/fleet-portraits-v26.json')
const fleet = read('public/models/index.json').models
const record = process.argv.indexOf('--record')
const updates = new Set(record < 0 ? [] : process.argv.slice(record + 1))
const index = updates.has('all') ? {} : read(manifest)
const digest = (path, text = false) => {
  const bytes = readFileSync(path)
  return createHash('sha256')
    .update(text ? bytes.toString('utf8').replaceAll('\r\n', '\n') : bytes)
    .digest('hex')
}
const renderer = ['scripts/plate_studio.py', 'scripts/render-fleet.py'].map(
  (name) => digest(name, true),
)
const instructions =
  'Re-render the affected object with scripts/render-fleet.py --series portraits --shot ID, then run node scripts/test-fleet-portraits.mjs --record ID'
let bytes = 0
let narrow = 900
const ids = fleet.map((v) => v.id).sort()
assert.deepEqual(
  readdirSync(output).sort(),
  ids.map((id) => id + '.webp').sort(),
)
assert.deepEqual(Object.keys(cameras).sort(), ids)
// A single new vehicle may be registered explicitly. Missing records for any
// other vehicle and stale records for withdrawn vehicles must still fail.
if (!updates.has('all')) {
  const recorded = new Set([...Object.keys(index), ...updates])
  assert.deepEqual([...recorded].sort(), ids)
}
for (const id of updates) assert.ok(id === 'all' || ids.includes(id))
for (const id of ids) {
  const file = output + id + '.webp'
  const view = cameras[id]
  assert.ok(
    view.length === 4 &&
      view.every(Number.isFinite) &&
      Math.hypot(...view.slice(0, 3)) > 0,
  )
  const image = sharp(file)
  const { width: w, height: h, format, hasAlpha, size } = await image.metadata()
  assert.deepEqual([w, h, format, hasAlpha], [900, 675, 'webp', true], id)
  bytes += size || readFileSync(file).length
  const mask = await image.extractChannel('alpha').raw().toBuffer()
  let left = w,
    top = h,
    right = 0,
    bottom = 0,
    ink = 0
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] < 8) continue
    const x = i % w,
      y = Math.floor(i / w)
    left = Math.min(left, x)
    right = Math.max(right, x)
    top = Math.min(top, y)
    bottom = Math.max(bottom, y)
    ink++
  }
  const inset = Math.min(left, w - 1 - right, top, h - 1 - bottom)
  narrow = Math.min(narrow, inset)
  assert.ok(
    inset > 8 &&
      ink > 2500 &&
      Math.max((right - left + 1) / w, (bottom - top + 1) / h) > 0.74,
    id + ' cropped or blank',
  )
  const entry = {
    view,
    source: digest('public/models/' + id + '.glb'),
    webp: digest(file),
  }
  if (updates.has('all') || updates.has(id)) index[id] = entry
  assert.deepEqual(index[id], entry, id + ' ' + instructions)
}
assert.deepEqual(Object.keys(index).sort(), ids)
if (updates.size) writeFileSync(manifest, JSON.stringify(index, null, 2) + '\n')
console.log({ renders: ids.length, bytes, smallestMargin: narrow, renderer })
