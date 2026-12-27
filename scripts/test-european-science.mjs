import { buildVehicleModel } from './model-workshop.mjs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import * as THREE from 'three'
import { loadTypeScript } from './load-typescript.mjs'

const file = (path) => new URL('../' + path, import.meta.url)
const read = async (path) => JSON.parse(await readFile(file(path), 'utf8'))
const ids = ['huygens', 'mars-express', 'venus-express', 'gaia', 'planck', 'herschel']
const vehicles = await read('research/vehicles.json')
const manifest = await read('public/models/index.json')
const reviews = await read('research/model-research-v8.json')
const allParts = new Map()
for (const id of ids) {
  const vehicle = vehicles.find((item) => item.id === id)
  assert.ok(vehicle.sources.length >= 6 && vehicle.dataProducts.length >= 2)
  const documented = vehicle.model.parts.map((part) => part.id).sort()
  const links = new Set(vehicle.sources.map((source) => source.url))
  for (const item of [...vehicle.dimensions, ...vehicle.publicData, ...vehicle.model.parts]) {
    assert.ok(links.has(item.sourceUrl), id + ' missing source ' + item.sourceUrl)
  }
  assert.deepEqual(
    reviews.find((record) => record.id === id),
    vehicle.model.review,
  )
  assert.deepEqual(vehicle.model.review.features.map((f) => f.partId).sort(), documented)
  const record = manifest.models.find((row) => row.id === id)
  assert.deepEqual([...record.groups].sort(), documented)
  const bytes = await readFile(file('public' + record.file))
  assert.equal(bytes.length, record.bytes)
  const gltf = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString('utf8'))
  const root = gltf.nodes.find((node) => node.extras?.vehicleId === id)
  assert.equal(root.extras.physicalScaleKnown, false)
  assert.deepEqual(root.children.map((index) => gltf.nodes[index].name).sort(), documented)
  const built = buildVehicleModel(vehicle, new THREE.Plane())
  assert.deepEqual(built.parts.map((p) => p.id).sort(), documented)
  allParts.set(id, built)
}
const pieces = (id, name) => allParts.get(id).meshes.filter((mesh) => mesh.name === name)
const first = (id, name) => pieces(id, name)[0]
const part = (id, name) => allParts.get(id).parts.find((p) => p.id === name).group
const count = (id, name, expected) =>
  assert.equal(pieces(id, name).length, expected, id + ' ' + name)
const close = (a, b, epsilon = 1e-5) => assert.ok(Math.abs(a - b) < epsilon, a + ' vs ' + b)
const norm = (mesh) => new THREE.Vector3(0, 1, 0).applyQuaternion(mesh.quaternion)
const radius = (mesh) => Math.max(...mesh.geometry.parameters.points.map((p) => p.x))
const extent = (group) => new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3())
count('huygens', 'descent-spin-vane', 36)
count('huygens', 'battery-pack', 5)
count('huygens', 'relay-antenna-base', 2)
count('huygens', 'descent-bridle-attachment', 3)
for (const name of ['ACP-opening', 'GCMS-opening', 'SSP-opening']) count('huygens', name, 1)
close(
  radius(first('huygens', 'entry-front-shield')) / radius(first('huygens', 'fore-dome')),
  2.7 / 1.3,
)
count('mars-express', 'MARSIS-20m-arm', 2)
for (const m of pieces('mars-express', 'MARSIS-20m-arm'))
  close(m.geometry.parameters.height * m.parent.scale.y / 0.24, 20)
const monopole = first('mars-express', 'MARSIS-7m-arm')
close(monopole.geometry.parameters.height * monopole.parent.scale.y / 0.24, 7)
// V09 nadir channel is 0.336° off +Zb, not parallel to the ideal axis.
close(norm(monopole).dot(norm(first('mars-express', 'HRSC-aperture'))), -0.999982775, 1e-8)
close(norm(monopole).dot(norm(first('mars-express', 'MARSIS-20m-arm'))), 0)
count('mars-express', 'HRSC-line-detector', 9)
close(extent(part('mars-express', 'solar')).x / 0.24, 11.98021)
close(extent(part('venus-express', 'solar')).x / 0.55, 8)
const large = first('venus-express', 'main-dish'),
  small = first('venus-express', 'secondary-dish')
close(radius(large) / radius(small), 1.3 / 0.3)
// The mounting faces are perpendicular, while both nominal beams tilt 5° towards +Z.
close(norm(large).dot(norm(small)), Math.cos(THREE.MathUtils.degToRad(170)))
count('venus-express', 'VMC-channel', 4)
count('venus-express', 'VIRTIS-channel', 2)
count('gaia', 'sunshield-frame', 12)
count('gaia', 'SiC-torus-section', 17)
for (const [type, n] of Object.entries({ SM: 14, AF: 62, BP: 7, RP: 7, RVS: 12, WFS: 2, BAM: 2 }))
  assert.equal(first('gaia', 'CCD-' + type).geometry.attributes.position.count, 24 * n)
// The actual entrance pupils are off-axis. Their lines of sight, not
// the normals of the tilted concave surfaces, define the basic angle.
const { gaiaPath } = loadTypeScript('src/gaia/relay.ts')
const sightline = (n) => new THREE.Vector3(...gaiaPath(n).sight)
close(THREE.MathUtils.radToDeg(sightline(1).angleTo(sightline(2))), 106.5)
// Concentric conical shields. Each outer lip has a different elevation
// and slope. Vertex- and ray-level tests live in test-planck-optics.mjs.
const shields = ['vg1','vg2','vg3'].map(id => extent(part('planck',id)))
assert.ok(shields[0].y < shields[1].y && shields[1].y < shields[2].y)
assert.ok(shields[0].x > shields[1].x && shields[1].x > shields[2].x)
close(extent(first('planck','primary-ellipsoid')).x,.88*1.5)
close(extent(first('planck','secondary-ellipsoid')).x,.88*1.0186)
const {feeds}=loadTypeScript('src/submm/optics.ts')
assert.equal(feeds.filter(f=>f.lfi).length,11)
assert.equal(feeds.filter(f=>!f.lfi).length,36)
// One continuous annular M1 and a convex M2 on a six-leg truss.
const {herschelScale,spireGrid}=loadTypeScript('src/herschelModel.ts')
const m1=first('herschel','primary-paraboloid')
const m2=first('herschel','secondary-hyperboloid')
close(extent(m1).x/herschelScale,3.5)
close(extent(m2).x/herschelScale,.30811)
const legs=first('herschel','hexapod-six-legs')
assert.equal(legs.geometry.index.count,6*10*12)
assert.deepEqual([250,350,500].map(n=>spireGrid(n).nodes.length),[139,88,43])
for (const instrument of ['PACS', 'SPIRE', 'HIFI']) count('herschel', instrument + '-focal-unit', 1)
const photos = await read('research/media-european-v25.json')
assert.deepEqual([...new Set(photos.flatMap((i) => i.vehicleIds))].sort(), [...ids].sort())
assert.ok(photos.filter((i) => i.kind === '实拍影像').length >= 6)
for (const photo of photos) {
  const bytes = await readFile(file('public' + photo.src))
  assert.equal(createHash('sha256').update(bytes).digest('hex'), photo.sha256)
  assert.ok(
    photo.sourcePixels.every((n) => n > 400) &&
      photo.licenseNote &&
      photo.credit &&
      photo.rightsUrl,
  )
}
const agency = await read('research/esa-flight-collection-v25.json')
assert.ok(agency.entries.length >= 44)
assert.equal(new Set(agency.entries.map((x) => x.id)).size, agency.entries.length)
for (const item of agency.entries) {
  const obj = new URL(item.obj)
  assert.equal(obj.hostname, 'scifleet.esa.int')
  assert.ok(item.formats.includes('OBJ') && item.bytes > 0)
  assert.ok(!item.parent || agency.entries.some((e) => e.id === item.parent))
  if (item.localVehicle) assert.ok(vehicles.some((v) => v.id === item.localVehicle))
  const thumbnail = await readFile(file('public' + item.preview))
  assert.equal(createHash('sha256').update(thumbnail).digest('hex'), item.previewSha256)
  assert.match(item.previewSourceSha256, /^[0-9a-f]{64}$/)
  assert.equal(new URL(item.previewSource).hostname, 'scifleet.esa.int')
}
assert.equal(new Set(agency.entries.map((e) => e.previewSourceSha256)).size, agency.entries.length)
for (const id of ['ariel', 'plato', 'cheops'])
  assert.equal(agency.entries.find((e) => e.id === id).group, '空间天文')
assert.ok(
  agency.entries.some((e) => e.id === 'huygens_in') &&
    agency.entries.some((e) => e.id === 'huygens_pc'),
)
for (const built of allParts.values()) {
  built.meshes.forEach((mesh) => mesh.geometry.dispose())
  built.materials.forEach((material) => material.dispose())
}
console.log(
  'PASS: six European mission models with source-linked assemblies, two Huygens diameters, MARSIS electrode axes and lengths, dual Express platforms and antennas, 106 Gaia detectors, two Planck reflectors, Herschel mirror construction and eight attributed images.',
)
