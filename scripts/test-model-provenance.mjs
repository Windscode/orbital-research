import assert from 'node:assert/strict'
import { readFileSync as read, statSync } from 'node:fs'

const json = (path) => JSON.parse(read(path, 'utf8'))
const vehicles = json('research/vehicles.json').filter((v) => v.model)
const index = json('public/models/index.json')
assert.equal(index.count, vehicles.length)
assert.deepEqual(
  index.models.map((m) => m.id),
  vehicles.map((v) => v.id),
)
let references = 0,
  parts = 0,
  bytes = 0
for (const [i, v] of vehicles.entries()) {
  const { id, model } = v
  const published = index.models[i]
  assert.equal(published.name, v.name, id)
  assert.equal(published.kind, model.kind, id)
  assert.deepEqual(published.sources, v.sources, id + ' archive sources')
  assert.deepEqual(
    [...published.groups].sort(),
    model.parts.map((p) => p.id).sort(),
    id + ' component list',
  )
  for (const [key, ext] of [
    ['file', 'glb'],
    ['preview', 'webp'],
    ['record', 'json'],
  ]) {
    assert.equal(published[key], '/models/' + id + '.' + ext)
    assert.ok(statSync('public' + published[key]).size > 0)
  }
  const record = json('public' + published.record)
  assert.equal(record.vehicleId, id)
  assert.equal(record.classification, published.classification)
  assert.equal(record.name, v.name, id)
  assert.equal(record.physicalScaleKnown, false, id)
  assert.deepEqual(record.review, model.review, id + ' review')
  assert.deepEqual(record.parts, model.parts, id + ' downloadable record')
  const glb = read('public' + published.file)
  assert.equal(glb.length, published.bytes, id + ' bytes')
  assert.equal(glb.toString('ascii', 0, 4), 'glTF', id)
  assert.equal(glb.readUInt32LE(4), 2)
  assert.equal(glb.readUInt32LE(8), glb.length)
  assert.equal(glb.toString('ascii', 16, 20), 'JSON')
  const scene = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)))
  const nodes = scene.scenes[scene.scene].nodes.map(
    (index) => scene.nodes[index],
  )
  const roots = nodes.filter((n) => n.extras?.vehicleId === id)
  assert.equal(roots.length, 1, id + ' vehicle root')
  const meta = roots[0].extras
  assert.equal(meta.physicalScaleKnown, false, id)
  assert.equal(meta.disclaimer, model.disclaimer, id)
  assert.deepEqual(meta.modelMetadata, model, id + ' embedded model')
  assert.deepEqual(
    meta.provenance,
    [...v.sources, ...(model.review?.sources || [])],
    id + ' embedded sources',
  )
  references += meta.provenance.length
  parts += model.parts.length
  bytes += glb.length
}
console.log('PASS model download provenance', {
  models: vehicles.length,
  references,
  parts,
  bytes,
})
