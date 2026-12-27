import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import * as T from 'three'
import { loadTypeScript } from './load-typescript.mjs'
import { verifyExportedGeometry } from './verify-exported-geometry.mjs'

const read = (path) => JSON.parse(readFileSync(path, 'utf8'))
const { buildVehicleModel } = loadTypeScript('src/modelGeometry.ts')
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

const { model, list, one, steps } = inspect('juno', 15, 1)
// Undo framing translation separately from the spacecraft axis convention.
model.root.position.set(0, 0, 0)
model.root.updateMatrixWorld(true)
const g = read('research/juno-geometry-v26.json')
const v = (a) => new T.Vector3(...a)
const position = (m) => m.position.clone().divideScalar(0.33)
const local = (m, y = Y) => y.clone().applyQuaternion(m.quaternion)
const size = (m) => m.geometry.parameters
const equal = (a, b) => near(a.distanceTo(b), 0, 2e-8)
function axis(m, id, y = Y) {
  const d = v(g.direction[id])
  near(d.length(), 1, 2e-9)
  equal(local(m, y), d)
  const { x, y: dy, z } = d
  equal(y.clone().transformDirection(m.matrixWorld), v([x, z, -dy]))
}
assert.equal(g.frame, 'JUNO_SPACECRAFT')
assert.equal(g.epochTdb, 527000000)
assert.deepEqual(g.hingeX, [
  [1, 0, 0],
  [1, 0, 0],
  [1, 0, 0],
])
assert.deepEqual(g.metres, {
  61011: [6, 0, 2],
  61040: [0, 0, 3.5],
  61114: [10, 0, 2],
  61124: [12, 0, 2],
})
for (const d of Object.values(g.direction)) near(v(d).length(), 1, 2e-9)
assert.equal(steps.length, 9)
assert.equal(modelTours.juno.reading[1], '#/research?view=junocam')
for (const [id, count] of [
  ['fuel-sphere', 4],
  ['oxidizer-sphere', 2],
  ['helium-bottle', 2],
  ['hex-deck', 2],
  ['engine-cover-leaf', 2],
  ['REM-base', 4],
])
  list(id, count)
for (const wall of list('vault-wall', 4)) near(size(wall).width, 0.01)
for (const level of [61080, 61090]) {
  for (let i = 1; i <= 6; i++) axis(one('REM-nozzle-' + (level + i)), level + i)
}
for (const [name, id] of [
  ['high-gain-reflector', 61040],
  ['medium-gain-horn', 61050],
  ['forward-LGA', 61061],
  ['aft-LGA', 61062],
  ['SRU-1-shade', 61071],
  ['SRU-2-shade', 61072],
  ['JIRAM-I-shade', 61410],
  ['JIRAM-spectrometer', 61420],
  ['UVS-base-shade', 61700],
  ['JADE-I-aperture', 61204],
  ['Waves-MSC-core', 61810],
  ['JunoCam-baffle', 61500],
])
  axis(one(name), id)
for (const [name, id, n] of [
  ['JADE-E-aperture', 61201, 3],
  ['JEDI-detector', 61301, 3],
  ['SSS-window', 61073, 2],
]) {
  list(name, n).forEach((m, i) => axis(m, id + i))
}
near(radius(one('high-gain-reflector')) * 2, 2.5)
equal(position(one('high-gain-reflector')), v([0, 0, 3.5]))
const wingCount = [0, 0, 0]
for (const m of list('juno-solar-segment', 11)) {
  const p = position(m)
  near(p.z, 2)
  near(size(m).height, 2.65)
  const a = deg(Math.atan2(p.y, p.x))
  near(a / 120, Math.round(a / 120))
  wingCount[Math.round(a / 120) + 1]++
}
assert.deepEqual(wingCount, [4, 3, 4])
const boom = one('MAG-perforated-carrier')
assert.equal(size(boom).shapes.holes.length, 8)
for (const x of [10, 12]) {
  const centre = one('FGM-' + x + 'm')
  equal(position(centre), v([x, 0, 2]))
  equal(world(centre), v([x * 0.33, 2 * 0.33, 0]))
  assert(
    !new T.Raycaster(v([x * 0.33, 0, 0]), Y).intersectObject(boom, false).length,
    'blocked FGM hole',
  )
}
for (const [camera, id] of [
  ['D', 61111],
  ['C', 61112],
  ['B', 61121],
  ['A', 61122],
]) {
  const m = one('CHU-' + camera + '-shade')
  axis(m, id)
  const start = world(m).addScaledVector(dir(m), -0.2 * 0.33)
  const behind = dir(m)
  const angle = deg(Y.clone().negate().angleTo(behind))
  assert(angle > 12 && angle < 14)
  assert(
    !new T.Raycaster(start, behind).intersectObject(boom, false).length,
    'blocked CHU hole ' + camera,
  )
}
// Physical lengths are independent of the leg diameters, exaggerated for visibility.
const roots = list('dipole-pivot', 2).map(position)
const ends = list('Waves-tip', 2).map(position)
const arms = ends.map((e, i) => e.clone().sub(roots[i]))
for (const a of arms) near(a.length(), 2.728)
near(deg(arms[0].angleTo(arms[1])), 120)
near(roots[0].distanceTo(roots[1]), 0.09)
near(ends[0].distanceTo(ends[1]), 0.09 + 2.728 * Math.sqrt(3))
near(ends[0].distanceTo(ends[1]), 4.82, 0.005)
equal(ends[1].clone().sub(ends[0]).normalize(), v(g.direction[61820]))
near(
  deg(
    arms[0]
      .clone()
      .add(arms[1])
      .angleTo(v([1, 0, 0])),
  ),
  45,
)
for (let i = 1; i <= 3; i++)
  for (const m of list('Waves-element-' + i, 2)) near(size(m).height, 2.728 / 3)
near(size(one('Waves-MSC-core')).height, 0.15)

// Janssen et al. table 4. The two antenna groups are mounted 1/3 turn apart.
const antennas = [
  [160, 160, 13.1],
  [76.8, 76.8, 9.8],
  [77.1, 67.3, 8.9],
  [38.6, 34, 5.7],
  [20.1, 17.9, 4.4],
]
for (const [i, [l, w, d]] of antennas.entries()) {
  const body = size(one('MWR-A' + (i + 1)))
  near(body.width * 100, d)
  near(body.height * 100, l)
  near(body.depth * 100, w)
  const m = one((i < 2 ? 'patch' : 'slot') + '-A' + (i + 1))
  axis(m, 61601 + i, Z)
  assert.equal(m.geometry.attributes.position.count, 4 * (i < 2 ? 25 : 64))
}
axis(one('MWR-A6'), 61606)
near(size(one('MWR-A6')).radiusTop * 200, 15.3)
near(size(one('MWR-A6')).height * 100, 34)
near(
  deg(
    dir(one('MWR-A6')).angleTo(
      local(one('patch-A1'), Z).applyQuaternion(one('patch-A1').parent.quaternion),
    ),
  ),
  120,
)
const strips = ['CH4', 'blue', 'green', 'red'].map((id) => one('filter-' + id))
const pixel = 0.0000074 * 12
const col = v(g.cameraX).negate(),
  row = v(g.cameraY).negate()
for (const [i, m] of strips.entries()) {
  near(size(m).width / pixel, 1608)
  near(size(m).height / pixel, 128)
  equal(local(m), row)
  equal(local(m, v([1, 0, 0])), col)
  axis(m, 61500, Z)
  if (i > 0)
    near(
      position(m)
        .sub(position(strips[i - 1]))
        .dot(row) / pixel,
      i === 1 ? 157 : 155,
    )
}
assert.equal(one('detector').material.userData.external, false)
// Test central reference axes only. These do not bound field sidelobes or a complete silhouette.
const checks = model.meshes.filter((m) =>
  /^(CHU-.-shade|JunoCam-baffle|JIRAM-I-shade|UVS-base-shade|JADE-E-aperture|JEDI-detector|SRU-.-shade|REM-nozzle-\d+|MWR-A6|patch-A.|slot-A.|SSS-window|JADE-I-aperture)$/.test(
    m.name,
  ),
)
assert.equal(checks.length, 36)
for (const m of checks) {
  const d = /^(patch|slot)/.test(m.name) ? Z.clone().transformDirection(m.matrixWorld) : dir(m)
  const ray = new T.Raycaster(world(m), d, 0.0001)
  const hit = ray.intersectObjects(
    model.meshes.filter((f) => f.userData.partId !== m.userData.partId),
    false,
  )
  assert(!hit.length, m.name + ' occluded by ' + hit[0]?.object.name)
}
console.log(
  'Juno geometry passed · 15 assemblies, 11 panels, 2 FGM, 4 CHU, 6 MWR, 12 REM, 4 JunoCam strips, Waves 4.82 m and ' +
    checks.length +
    ' clear reference axes.',
)
