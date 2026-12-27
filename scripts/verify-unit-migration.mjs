// Offline before/after check. Keep this independent of the ordinary model
// tests, since the baseline contains another full set of binary downloads.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { modelUnitMetadata, rewriteModelUnits } from './model-unit-export.mjs'

const [base, arg] = process.argv.slice(2)
if (!base || (arg && arg !== '--preview'))
  throw Error('Usage: node scripts/verify-unit-migration.mjs <backup-root> [--preview]')
const preview = arg === '--preview'
const read = path => readFileSync(path)
const old = path => readFileSync(resolve(base, path))
const parse = b => JSON.parse(b.toString('utf8'))
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const indexPath = 'public/models/index.json'
const previous = parse(old(indexPath))
const index = parse(read(indexPath))
const vehicles = parse(read('research/vehicles.json')).filter(v => v.model)
const oldVehicles = parse(old('research/vehicles.json')).filter(v => v.model)
const originalArt = parse(old('research/fleet-renderings-v26.json'))
const art = parse(read('research/fleet-renderings-v26.json'))
const ids = previous.models.map(m => m.id)
assert.deepEqual(vehicles.map(v => v.id), ids)
assert.deepEqual(oldVehicles.map(v => v.id), ids)
assert.deepEqual(index.models.map(v => v.id), ids)
assert.equal(index.count, ids.length)
const stripDisclaimer = ({ disclaimer, ...rest }) => rest
const stripUnits = ({ units, coordinateScale, ...rest }) => rest
const stripBytes = ({ bytes, ...rest }) => rest
function unpack(bytes, v, expectsScale) {
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF')
  assert.equal(bytes.readUInt32LE(4), 2)
  assert.equal(bytes.readUInt32LE(8), bytes.length)
  assert.equal(bytes.toString('ascii', 16, 20), 'JSON')
  const end = 20 + bytes.readUInt32LE(12)
  const doc = parse(bytes.subarray(20, end))
  const tail = bytes.subarray(end)
  assert.equal(tail.toString('ascii', 4, 8), 'BIN\0')
  assert.equal(tail.readUInt32LE(0) + 8, tail.length)
  const roots = doc.scenes[doc.scene].nodes
  assert.equal(roots.length, 1)
  const root = doc.nodes[roots[0]]
  const meta = root.extras
  assert.equal(meta.vehicleId, v.id)
  assert.deepEqual(meta.modelMetadata, v.model)
  assert.equal(meta.disclaimer, v.model.disclaimer)
  if (expectsScale) {
    const { units, coordinateScale } = modelUnitMetadata(v)
    assert.equal(meta.units, units)
    assert.deepEqual(meta.coordinateScale, coordinateScale)
  }
  // These are the only keys allowed to differ anywhere in the GLB.
  root.extras = stripUnits(meta)
  if (v.id === 'tianwen-1') {
    root.extras = stripDisclaimer(root.extras)
    root.extras.modelMetadata = stripDisclaimer(root.extras.modelMetadata)
  }
  return { doc, tail }
}
let pixels = 0, total = 0, nodes = 0, materials = 0, meshes = 0, animations = 0
for (const [i, id] of ids.entries()) {
  const row = previous.models[i], current = index.models[i]
  assert.deepEqual(stripBytes(row), stripBytes(current), id)
  const v = vehicles[i], baseline = oldVehicles[i]
  if (id === 'tianwen-1')
    assert.deepEqual(stripDisclaimer(baseline.model), stripDisclaimer(v.model))
  else assert.deepEqual(baseline.model, v.model)
  const path = 'public' + row.file
  const a = old(path), file = read(path)
  if (preview) assert(a.equals(file), id + ' changed before preview')
  assert.equal(row.bytes, a.length)
  assert.equal(current.bytes, file.length)
  const b = preview ? rewriteModelUnits(file, v) : file
  const before = unpack(a, baseline, false), after = unpack(b, v, true)
  assert.deepEqual(before.doc, after.doc, id + ' non-unit JSON changed')
  assert(before.tail.equals(after.tail), id + ' BIN data changed')
  assert(rewriteModelUnits(b, v).equals(b), id + ' not idempotent')
  const json = 'public' + row.record
  const record = parse(read(json)), oldRecord = parse(old(json))
  if (preview) assert.deepEqual(record, oldRecord)
  else {
    assert.deepEqual(stripUnits(record), stripUnits(oldRecord), id + ' companion')
    assert.deepEqual(record, { ...oldRecord, ...modelUnitMetadata(v) }, id + ' companion units')
  }
  assert.equal(originalArt[id].source, sha(a))
  assert.deepEqual(art[id].view, originalArt[id].view)
  assert.equal(art[id].webp, originalArt[id].webp)
  assert([sha(a), sha(b)].includes(art[id].source))
  for (const name of ['public' + row.preview, 'public/images/fleet-v26/' + id + '.webp']) {
    const bytes = read(name)
    assert(old(name).equals(bytes), id + ' image changed')
    if (name.includes('fleet-v26')) assert.equal(sha(bytes), originalArt[id].webp)
    pixels++
  }
  nodes += before.doc.nodes.length
  materials += before.doc.materials.length
  meshes += before.doc.meshes.length
  animations += before.doc.animations?.length || 0
  total += before.tail.length - 8
}
console.log(preview ? 'PASS offline coordinate preview' : 'PASS GLB unit migration', {
  models: ids.length, nodes, materials, meshes, animations, unchangedBinaryBytes: total, unchangedWebP: pixels,
})
