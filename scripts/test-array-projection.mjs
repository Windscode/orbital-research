import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import * as THREE from 'three'
import { loadTypeScript } from './load-typescript.mjs'

const read = (name) =>
  JSON.parse(readFileSync('research/' + name + '.json', 'utf8'))
const { reflectorSites: all } = loadTypeScript('src/optics/geometry.ts')
const { readBeam } = loadTypeScript('src/optics/settings.ts')
const {
  illumination,
  originalView,
  experimentFor,
  poseFrom,
  plateUrl,
  apertureMap,
  hitTest,
  viewNames,
  plates,
  siteCode,
  rowPage,
  bestCamera,
} = loadTypeScript('src/optics/array.ts')
const { buildVehicleModel } = loadTypeScript('src/modelGeometry.ts')
const model = buildVehicleModel(
  read('vehicles').find((v) => v.id === 'lageos-1'),
  new THREE.Plane(),
)
model.root.updateMatrixWorld(true)
const cameras = read('lageos-views-v26')
assert.deepEqual(Object.keys(cameras), viewNames)
const ids = new Set()
const centers = new Map()
// Read back actual aperture vertices before parent translation (the camera
// metadata already accounts for re-centering on import into Blender).
for (const side of [1, -1])
  for (const ir of [false, true]) {
    const name =
      (ir ? 'ge' : 'silica') + (side === 1 ? '-north' : '-south') + '-face-0'
    const mesh = model.meshes.find((m) => m.name === name)
    const attr = mesh.geometry.getAttribute('position')
    const rows = all.filter((s) => s.side === side && s.infrared === ir)
    assert.equal(attr.count, 12 * rows.length)
    rows.forEach((s, i) => {
      const v = new THREE.Vector3().fromBufferAttribute(attr, i * 12)
      centers.set(s, { v, name })
    })
  }
assert.equal(centers.size, 426)
let discrepancy = 0,
  shown = 0,
  occlusionTests = 0
for (const camera of viewNames) {
  const { width, height, sites } = apertureMap(camera)
  const { origin, scale, axes } = cameras[camera]
  const dir = new THREE.Vector3(axes[2][0], axes[2][2], -axes[2][1]).normalize()
  const picture = sharp('public/images/plates/lageos-' + camera + '.webp')
  const meta = await picture.metadata()
  assert.deepEqual(
    [meta.width, meta.height, meta.hasAlpha],
    [width, height, true],
  )
  const opacity = await picture.extractChannel('alpha').raw().toBuffer()
  assert.equal(hitTest(sites, 0, 0), undefined)
  let min = 1
  for (const { site, cx, cy, a, b, c, d } of sites) {
    shown++
    const id = siteCode(site)
    ids.add(id)
    assert.equal(hitTest(sites, cx, cy), site)
    assert.equal(
      hitTest(sites, cx + 0.46 * a - 0.56 * c, cy + 0.46 * b - 0.56 * d),
      site,
    )
    const { v, name } = centers.get(site)
    const project = (idx) =>
      origin[idx] + axes[idx][0] * v.x - axes[idx][1] * v.z + axes[idx][2] * v.y
    const x = width * (0.5 + project(0) / scale),
      y = height / 2 - (width * project(1)) / scale
    discrepancy = Math.max(discrepancy, Math.hypot(x - cx, y - cy))
    assert.equal(opacity[Math.round(y) * width + Math.round(x)], 255)
    // A sample from each view, including the most oblique mounts and Ge.
    const cos = dir.dot(v.clone().normalize())
    if (site.infrared || cos < min || site.j % 53 === 0) {
      min = Math.min(min, cos)
      const p = v.clone().add(model.root.position)
      const ray = new THREE.Raycaster(
        p.clone().addScaledVector(dir, 3),
        dir.clone().negate(),
      )
      const [first] = ray.intersectObjects(model.meshes, false)
      assert.ok(
        first &&
          first.object.name.startsWith(name.slice(0, -1)) &&
          Math.abs(first.distance - 3) < 1e-5,
        id + ' from ' + camera + ' hit ' + first?.object.name,
      )
      occlusionTests++
    }
    const pose = { site, camera, plate: 'sphere' }
    for (const plate of plates) {
      const view = { ...pose, plate }
      assert.deepEqual(poseFrom(plateUrl(view)), view)
    }
    const beam = illumination(pose),
      address = experimentFor(pose)
    assert.ok(
      beam.incidence <= 70 &&
        beam.incidence >= 0 &&
        beam.azimuth >= -30 &&
        beam.azimuth <= 90,
    )
    assert.deepEqual(originalView(address), pose)
    assert.deepEqual(readBeam(address), beam)
    assert.equal(beam.medium, site.infrared ? 'ir' : 'green')
    assert.ok(
      Math.abs(beam.incidence - (Math.acos(Math.min(1, cos)) * 180) / Math.PI) <
        0.051,
    )
  }
}
assert.equal(shown, 993)
assert.ok(discrepancy < 0.0001)
assert.equal(ids.size, 426)
assert.equal(originalView('#/lab?plate=north&socket=2.10.1'), null)
assert.equal(originalView('#/lab?plate=east&socket=1.4.99'), null)
let serial = 0
for (const site of [...all].sort((a, b) => a.j - b.j)) {
  assert.equal(
    rowPage(site),
    site.infrared ? 13 : 14 + Math.floor(serial++ / 50),
  )
  const selected = poseFrom(
    '#/vehicles?plate=' + bestCamera(site) + '&socket=' + siteCode(site),
  )
  assert.equal(selected.site, site)
}
console.log(
  'LAGEOS-1 ·',
  ids.size,
  'mounts,',
  shown,
  'projections,',
  occlusionTests,
  'raycasts. Maximum discrepancy',
  discrepancy,
  'px',
)
