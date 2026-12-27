import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import * as THREE from 'three'
import { loadTypeScript } from './load-typescript.mjs'

const data = async (file) => JSON.parse(await readFile(new URL('../' + file, import.meta.url), 'utf8'))
const { buildVehicleModel } = loadTypeScript('src/modelGeometry.ts')
const ids = ['osiris-rex', 'dawn', 'juno', 'kepler', 'lucy', 'insight']
const catalog = await data('research/vehicles.json')
const manifests = await data('public/models/index.json')
const photos = await data('research/media-flight-v24.json')
assert.deepEqual(photos.flatMap((item) => item.vehicleIds).sort(), ['dawn', 'juno', 'kepler', 'lucy'])
for (const photo of photos) {
  const image = await readFile(new URL('../public' + photo.src, import.meta.url))
  assert.equal(createHash('sha256').update(image).digest('hex'), photo.sha256)
  assert.match(photo.sourceSha256, /^[a-f0-9]{64}$/)
  assert.ok(photo.sourcePixels.every((value) => value >= 2000))
}
const byId = new Map(catalog.map((v) => [v.id, v]))
const near = (actual, expected, tolerance = 1e-5) =>
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} vs ${expected}`)
const flight = new Map()
for (const id of ids) {
  const record = byId.get(id)
  assert.ok(record.sources.length >= 5 && record.dataProducts.length >= 2)
  const built = buildVehicleModel(record, new THREE.Plane())
  const documented = record.model.parts.map((p) => p.id).sort()
  assert.deepEqual(built.parts.map((p) => p.id).sort(), documented)
  assert.ok(
    built.meshes.some((m) => !m.material.userData.external),
    id + ' requires a visible internal assembly',
  )
  assert.deepEqual([...manifests.models.find((v) => v.id === id).groups].sort(), documented)
  const sourceURLs = new Set(record.sources.map((s) => s.url))
  for (const part of record.model.parts) assert.ok(sourceURLs.has(part.sourceUrl), part.id)
  for (const item of [...record.dimensions, ...record.publicData]) assert.ok(sourceURLs.has(item.sourceUrl))
  const payload = await readFile(new URL('../public/models/' + id + '.glb', import.meta.url))
  const gltf = JSON.parse(payload.subarray(20, 20 + payload.readUInt32LE(12)).toString('utf8'))
  const root = gltf.nodes.find((n) => n.extras?.vehicleId === id)
  assert.equal(root.extras.physicalScaleKnown, false)
  assert.deepEqual(root.children.map((i) => gltf.nodes[i].name).sort(), documented)
  flight.set(id, built)
}
const group = (id, partId) => flight.get(id).parts.find((p) => p.id === partId).group
const named = (id, name) => flight.get(id).meshes.filter((m) => m.name === name)
const width = (id, partId) => new THREE.Box3().setFromObject(group(id, partId)).getSize(new THREE.Vector3()).x

// Model units per metre apply to the published comparison dimension only.
near(width('osiris-rex', 'solar') / 0.7, 6.2)
near(width('dawn', 'solar') / 0.4, 19.7)
near(
  new THREE.Box3()
    .setFromObject(group('lucy', 'array-latched'))
    .union(new THREE.Box3().setFromObject(group('lucy', 'array-seam')))
    .getSize(new THREE.Vector3()).x / 0.42,
  15.82,
)
near(width('insight', 'solar') / 0.85, 6.0)
const armLength = ['tagsam-upper-boom', 'tagsam-forearm'].reduce(
  (sum, name) => sum + named('osiris-rex', name)[0].geometry.parameters.height,
  0,
)
near(armLength / 0.7, 3.35)
near(
  (named('osiris-rex', 'return-capsule-backshell')[0].geometry.parameters.radiusBottom * 2) / 0.7,
  0.81,
  0.0015,
)
assert.equal(named('dawn', 'dawn-array-panel').length, 10)
assert.equal(named('dawn', 'framing-camera').length, 2)
assert.equal(named('dawn', 'FC-filter-position').length, 16)
assert.equal(named('dawn', 'ion-grid-face').length, 3)
assert.equal(named('juno', 'juno-solar-segment').length, 11)
near(named('juno', 'FGM-10m')[0].position.x / 0.33, 10)
near(named('juno', 'FGM-12m')[0].position.x / 0.33, 12)
assert.equal(named('kepler', 'fixed-noncoplanar-solar-panel').length, 4)
assert.equal(named('kepler', 'science-ccd').length, 42)
assert.equal(named('kepler', 'fine-guidance-ccd').length, 4)
near((named('kepler', 'schmidt-aperture-stop')[0].geometry.parameters.innerRadius * 2) / 0.8, 0.95)
near((named('kepler', 'kepler-primary-mirror')[0].geometry.parameters.points.at(-1).x * 2) / 0.8, 1.4)
assert.equal(named('lucy', 'deployment-seam').length, 1)
for (const name of ['lralph-beamsplitter', 'LEISA-detector', 'MVIC-detector'])
  assert.equal(named('lucy', name).length, 1)
assert.equal(named('insight', 'lander-footpad').length, 3)
assert.equal(named('insight', 'RISE-medium-gain-horn').length, 2)
const sensorBounds = new THREE.Box3().setFromObject(named('insight', 'seismometer-housing')[0])
const shieldBounds = new THREE.Box3().setFromObject(group('insight', 'wts'))
assert.ok(shieldBounds.min.x < sensorBounds.min.x && shieldBounds.max.x > sensorBounds.max.x)
assert.ok(shieldBounds.min.z < sensorBounds.min.z && shieldBounds.max.z > sensorBounds.max.z)
// SEIS ground contact and short tripod can protrude below the skirt; the cover
// must clear the actual housing at its top.
assert.ok(shieldBounds.max.y >= sensorBounds.max.y)
for (const built of flight.values()) {
  built.meshes.forEach((mesh) => mesh.geometry.dispose())
  built.materials.forEach((mat) => mat.dispose())
}
console.log(
  `PASS: six science spacecraft, ${[...flight.values()].reduce((n, m) => n + m.parts.length, 0)} detachable assemblies, four definition-matched deployed spans, sampler length, MAG sensor baselines, Kepler focal plane and SEIS enclosure.`,
)
