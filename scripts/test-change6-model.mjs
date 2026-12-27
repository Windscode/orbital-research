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
const radius = (m) => Math.max(...m.geometry.parameters.points.map((p) => p.x))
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
  const list = (name, count) => {
    const a = model.meshes.filter((m) => m.name === name)
    assert.equal(a.length, count, id + ' ' + name)
    return a
  }
  return { model, list, one: (name) => list(name, 1)[0], steps }
}
const id = 'change-6'
const { model, list, one, steps } = inspect(id, 18, 1)
// All calculations below are in construction (lander) coordinates in metres.
// The object centre used by the viewer is independent of the hardware origin.
model.root.position.set(0, 0, 0)
model.root.updateMatrixWorld(true)
function size(id) {
  const g = model.parts.find((p) => p.id === id).group
  return new T.Box3().setFromObject(g, true).getSize(new T.Vector3()).toArray()
}
function parameter(m, key) {
  return m.geometry.parameters[key]
}
function point(p) {
  return new T.Vector3(...p)
}
function spacings(points) {
  return points.slice(1).map((b, i) => b.distanceTo(points[i]))
}
function tour(id) {
  return steps.find((step) => step.state.selected === id).state
}
for (const pad of list('landing-footpad', 4)) near(world(pad).y, 0)
list('landing-damper', 4)
list('landing-link', 8)
list('deployed-lander-solar-wing', 4)
list('cradle-separation-pad', 4)
const descent = one('CE6-7500N-nozzle'),
  ascent = one('CE6-3000N-nozzle')
assert(world(descent).y > 0 && world(descent).y < 0.9)
assert(world(ascent).y > 1.86 && world(ascent).y < 2.4)
assert.equal(ascent.userData.partId, 'stage-2')
assert.equal(descent.userData.partId, 'propulsion')
const rods = list('ascent-capture-rod', 3),
  canister = one('sample-container-functional-volume')
assert.equal(canister.userData.partId, 'docking')
for (const a of rods) {
  const normal = world(a).sub(world(canister)).setY(0).normalize()
  near(dir(a).dot(normal), 0)
  near(
    normal.dot(
      world(rods[(rods.indexOf(a) + 1) % 3])
        .setY(0)
        .normalize(),
    ),
    -0.5,
  )
}
assert.deepEqual(tour('inrri').hidden.sort(), ['docking', 'stage-2'])
list('sampling-camera', 2)
one('sample-scoop')
one('sample-rotary-drive')
const shaft = one('drill-shaft')
near(parameter(shaft, 'height'), 2.5)
near(world(shaft).y, 1.25)
const drillParts = ['drill-outer-cut', 'drill-bag', 'drill-core-tube'].map(one)
for (let i = 0; i < 3; i++) {
  const c = drillParts[i]
  assert.equal(c.userData.partId, 'drill-core')
  near(world(c).setY(0).distanceTo(world(shaft).setY(0)), 0)
  assert(parameter(c, 'radiusTop') < parameter(i ? drillParts[i - 1] : shaft, 'radiusTop'))
}
const main = [...list('LRPR-A', 7), ...list('LRPR-B', 3)].map(world)
for (const [i, d] of spacings(main).entries()) near(d, i === 6 ? 0.56 : 0.12)
for (const m of list('LRPR-offset', 2)) assert(Math.abs(world(m).x - main[0].x) > 0.1)
list('LRPR-aperture', 12)
const [left, right] = list('PCAM-pupil', 2)
near(world(left).distanceTo(world(right)), 0.265)
near(dir(left).dot(dir(right)), 1)
near(dir(left).dot(world(left).sub(world(right))), 0)
assert(dir(one('LCAM-glass')).dot(Y) < -0.9999)
for (const [i, v] of size('nils').entries()) near(v, [0.167, 0.24, 0.099][i])
list('NILS-electronics-board', 3)
list('NILS-deflector', 2)
list('NILS-winding', 2)
list('NILS-coil-turn', 10)
for (const group of ['nils-selector', 'nils-tof']) {
  const s = tour(group)
  for (const m of model.meshes.filter((m) => m.userData.partId === group))
    assert.equal(m.material.userData.external, false)
  const keep = model.parts
    .filter((p) => partVisible(p.id, { ...initialModelView, ...s }))
    .map((p) => p.id)
  assert.deepEqual(keep.sort(), ['nils-selector', 'nils-tof'])
}
// Recover the centreline by averaging the six vertices at each spar end,
// independently of the constants used by the construction code.
const path = one('NILS-ion-guide')
const attr = path.geometry.getAttribute('position')
const nodes = []
for (let i = 0; i <= attr.count / 12; i++) {
  const p = new T.Vector3(),
    index = i === 0 ? 0 : (i - 1) * 12 + 1
  for (let j = 0; j < 6; j++) p.add(new T.Vector3().fromBufferAttribute(attr, index + 2 * j))
  nodes.push(p.multiplyScalar(1 / 6).applyMatrix4(path.matrixWorld))
}
const bend = nodes.slice(4, -1)
assert.equal(bend.length, 33)
const centre = world(one('NILS-analyser-axis')).setX(bend[0].x)
for (const p of bend) near(centre.distanceTo(p), 0.023)
near(deg(bend[0].clone().sub(centre).angleTo(bend.at(-1).clone().sub(centre))), 127, 0.0003)
const start = one('NILS-W110'),
  stop = one('NILS-Al2O3'),
  span = one('NILS-neutral-guide')
near(parameter(start, 'width'), 0.025)
near(parameter(start, 'depth'), 0.009)
near(parameter(span, 'height'), 0.03)
const impact = world(span).addScaledVector(dir(span), -0.015)
near(impact.distanceTo(nodes.at(-1)), 0)
near(impact.distanceTo(world(start)), 0.00068)
near(world(span).addScaledVector(dir(span), 0.015).distanceTo(world(stop)), 0.00068)
one('NILS-start-CEM')
one('NILS-stop-CEM')
list('DORN-near-cell', 4)
list('DORN-far-cell', 4)
list('DORN-check-source', 8)
const front = list('DORN-front-Si', 8),
  back = list('DORN-back-Si', 8)
for (const [i, m] of front.entries()) near(dir(m).dot(dir(back[i])), -1)
near(parameter(one('INRRI-51mm-bracket'), 'height'), 0.051)
for (const m of list('INRRI-CCR', 8)) {
  near(parameter(m, 'radiusTop') * 2, 0.0127)
  assert(dir(m).y > 0)
}
// Test two fields against the rest of the mesh. Checks guard a stated
// geometric envelope, not the instrument throughput or acceptance function.
const sky = model.meshes.filter(
  (m) => !['docking', 'stage-2', 'inrri'].includes(m.userData.partId),
)
const neighbours = model.meshes.filter((m) => !m.userData.partId.startsWith('nils'))
const sensor = world(one('INRRI-dome'))
const radians = T.MathUtils.degToRad
function clearRay(hardware, origin, direction) {
  const r = new T.Raycaster(origin, direction.clone().normalize())
  const hits = r.intersectObjects(hardware, false)
  assert(!hits.length, 'obstruction: ' + hits[0]?.object.name)
}
for (let e = 0; e <= 42; e += 3)
  for (let a = 0; a < 360; a += 5) {
    const t = radians(e),
      w = radians(a)
    clearRay(
      sky,
      sensor,
      point([Math.cos(w) * Math.sin(t), Math.cos(t), Math.sin(w) * Math.sin(t)]),
    )
  }
for (let e = -60; e <= 60; e += 2)
  for (let a = -5; a <= 5; a++) {
    const t = radians(e),
      w = radians(a)
    clearRay(
      neighbours,
      nodes[0],
      point([Math.sin(w) * Math.cos(t), Math.sin(t), Math.cos(w) * Math.cos(t)]),
    )
  }
assert.equal(modelTours[id].reading[1], '#/research?view=nils')
assert(manifest.find((m) => m.id === id).bytes < 6000000, 'GLB size')
console.log(
  '嫦娥六号 18 组与 GLB 一致。NILS 127° / 23 mm / 30 mm，PCAM 265 mm，12 副雷达天线，8 个角锥，1,080 + 671 条开阔视线。',
)
