import { buildVehicleModel } from './model-workshop.mjs'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import * as T from 'three'
import { loadTypeScript } from './load-typescript.mjs'
import { verifyExportedGeometry } from './verify-exported-geometry.mjs'

const read = (path) => JSON.parse(readFileSync(path, 'utf8'))
const { modelTours } = loadTypeScript('src/modelTours.ts')
const { initialModelView, partVisible } = loadTypeScript('src/modelView.ts')
const manifest = read('public/models/index.json').models
const vehicles = read('research/vehicles.json')
const records = [
  'model-research-spacecraft-v8',
  'model-research-surface-v8',
  'model-research-v8',
].map((n) => read('research/' + n + '.json'))
const near = (a, b, e = 1e-7) => assert(Math.abs(a - b) < e, a + ' vs ' + b)
const Y = new T.Vector3(0, 1, 0),
  Z = new T.Vector3(0, 0, 1)
const dir = (m) => Y.clone().transformDirection(m.matrixWorld)
const world = (m) => new T.Vector3().setFromMatrixPosition(m.matrixWorld)
const deg = T.MathUtils.radToDeg
function inspect(id, n, u) {
  const v = vehicles.find((v) => v.id === id),
    doc = read('public/models/' + id + '.json')
  const model = buildVehicleModel(v, new T.Plane())
  const rec = manifest.find((v) => v.id === id)
  const groups = v.model.parts.map((p) => p.id).sort()
  assert.equal(new Set(groups).size, n)
  assert.deepEqual(model.parts.map((p) => p.id).sort(), groups)
  assert.deepEqual([...rec.groups].sort(), groups)
  assert.deepEqual(rec.sources, v.sources)
  assert.equal(rec.bytes, statSync('public' + rec.file).size)
  assert.deepEqual(doc.parts, v.model.parts)
  assert.deepEqual(doc.review, v.model.review)
  assert.deepEqual(v.model.review.features.map((f) => f.partId).sort(), groups)
  assert.deepEqual(
    records.flat().filter((o) => o.id === id),
    [doc.review, doc.review],
  )
  const urls = new Set(v.sources.map((s) => s.url))
  for (const d of [
    ...v.dimensions,
    ...v.systems,
    ...v.publicData,
    ...doc.parts,
    ...doc.review.features,
  ]) {
    assert(urls.has(d.sourceUrl), id + ' missing evidence ' + d.sourceUrl)
  }
  verifyExportedGeometry(v, model)
  for (const { group, id: part } of model.parts) {
    near(group.scale.distanceTo(new T.Vector3(u, u, u)), 0)
    assert(model.meshes.some((m) => m.userData.partId === part && m.parent === group))
  }
  const { steps } = modelTours[id]
  assert(steps.length >= 4)
  for (const { state, focus } of steps) {
    const s = { ...initialModelView, ...state }
    for (const name of [...s.hidden, s.selected, ...(focus ? [focus] : [])])
      assert(groups.includes(name))
    assert(partVisible(s.selected, s) && (!focus || partVisible(focus, s)))
  }
  model.root.position.set(0, 0, 0)
  model.root.updateMatrixWorld(true)
  const list = (name, count) => {
    const a = model.meshes.filter((m) => m.name === name)
    assert.equal(a.length, count, id + ' ' + name)
    return a
  }
  return { model, list, one: (name) => list(name, 1)[0], steps }
}
const { model, list, one } = inspect('zhurong', 14, 1)
const hull = new T.Box3().setFromObject(model.root, true)
const extent = hull.getSize(new T.Vector3())
near(extent.x, 3, 0.01)
near(extent.z, 2.6, 0.1)
near(extent.y, 1.85, 0.01)
near(hull.min.y, 0, 4e-6)
const unobstructed = (origin, axis, length, minimum = 0.004) =>
  new T.Raycaster(origin, axis.normalize(), minimum, length).intersectObjects(
    model.meshes,
    false,
  )
const size = (m) => new T.Box3().setFromObject(m, true).getSize(new T.Vector3())
const spacing = (name, d) => {
  const [a, b] = list(name, 2)
  near(world(a).distanceTo(world(b)), d)
}
for (const m of list('Zhurong-wheel', 6)) {
  const center = world(m),
    s = size(m)
  near(center.y, 0.15)
  near(s.x, 0.2)
  near(s.y, 0.29)
  near(s.z, 0.29, 0.001)
  const lugs = model.meshes.filter(
    (t) => t.name === 'wheel-grouser' && world(t).distanceTo(center) < 0.16,
  )
  assert.equal(lugs.length, 20)
  for (const t of lugs) {
    const apex = new T.Vector3(0.1, t.geometry.parameters.height / 2, 0.001)
      .applyMatrix4(t.matrixWorld)
      .sub(center)
    near(Math.hypot(apex.y, apex.z), 0.15)
    near(t.geometry.parameters.width, 0.2)
  }
}
for (const [name, count] of Object.entries({
  'wheel-grouser': 120,
  'wheel-steering': 6,
  'wheel-drive': 6,
  'rocker-clutch': 2,
  'rocker-angle-drive': 2,
  'passive-differential': 1,
  'short-rocker': 4,
  'rear-main-rocker': 2,
  'front-main-rocker': 2,
  'butterfly-solar-wing': 4,
  'MCCT-standard': 12,
  'embedded-PCM-channel': 10,
})) {
  list(name, count)
}
for (const q of list('solar-thermal-collector-window', 2)) {
  near(2 * Math.PI * q.geometry.parameters.radiusTop ** 2, 0.44)
  assert.equal(unobstructed(world(q), Y.clone(), 0.81, 0.01).length, 0)
}
spacing('RoMAG-sensor', 0.675)
spacing('NaTeCam-pupil', 0.27)
for (const s of [-1, 1]) {
  const [a, b] = list('hazard-fisheye', 4).filter((m) => world(m).z * s > 0)
  near(world(a).distanceTo(world(b)), 0.1)
}
for (const m of [...list('NaTeCam-pupil', 2), one('MSCam-pupil')]) {
  near(dir(m).dot(Z), 1)
  assert.equal(unobstructed(world(m), dir(m), 5).length, 0)
}

const low = [one('CH1-Tx'), one('CH1-Rx')],
  high = [one('CH2-Tx'), one('CH2-Rx')]
near(world(low[0]).distanceTo(world(low[1])), 1.034)
near(dir(low[0]).dot(dir(low[1])), 1)
for (const m of low) {
  const v = dir(m),
    { radiusBottom, height } = m.geometry.parameters
  near(radiusBottom, 0.006)
  near(height, 1.35)
  near(deg(Math.atan2(v.y, v.z)), 16)
  near(world(m).addScaledVector(v, height / 2).y, 1.092)
}
near(world(high[1]).x - world(high[0]).x, 0.42)
near(world(high[0]).y, 0.345)
near(world(high[1]).y, 0.306)
for (const part of high)
  assert.equal(unobstructed(world(part), Y.clone().negate(), 0.36, 0.014).length, 0)
for (const name of ['CH2-crossed-taper-a', 'CH2-crossed-taper-b'])
  for (const m of list(name, 4)) assert.equal(m.userData.layer, 'equipment')
const first = list('CH2-crossed-taper-a', 4)[0].geometry.attributes.normal
const second = list('CH2-crossed-taper-b', 4)[0].geometry.attributes.normal
near(
  new T.Vector3()
    .fromBufferAttribute(first, 0)
    .dot(new T.Vector3().fromBufferAttribute(second, 0)),
  0,
)
// A straight axial ray from the optical head, deflected by the diagram mirror,
// must reach one of the sample faces without intersecting equipment on the way.
const mirror = one('MarSCoDe-mirror'),
  pupil = one('MarSCoDe-pupil')
const outgoing = dir(pupil).reflect(dir(mirror))
const hit = unobstructed(world(mirror), outgoing, 1.712, 0.018)[0]
assert.equal(hit.object.name, 'MCCT-standard')
near(hit.distance, 1.7)
const incidence = unobstructed(world(pupil), dir(pupil), 0.067, 0.003)[0]
assert.equal(incidence.object.name, 'MarSCoDe-mirror')
console.log(
  'PASS: Zhurong • 14 source-linked groups and GLB, 6 × 20 grousers, 16 active drives, stereo baselines, PCM, both radar bands and 1.700 m reflected ray.',
)
