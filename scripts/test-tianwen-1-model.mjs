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
const id = 'tianwen-1'
const { model, list, one, steps } = inspect(id, 17, 1)
const X = new T.Vector3(1, 0, 0)
const hardware = ['instruments', 'moric', 'mms', 'minpa', 'mepa', 'mosir', 'momag']
for (const part of hardware) assert(model.meshes.some((m) => m.userData.partId === part))
assert.equal(steps.length, 11)
assert.equal(modelTours[id].reading[1], '#/research?view=momag')
assert(
  steps.some((s) => s.focus === 'hiric-fpa' && s.state.isolated && s.state.mode === 'internal'),
)
assert(steps.some((s) => s.focus === 'fluxgates' && s.state.isolated))
const intersections = (o, axis, length, start = 0.004) =>
  new T.Raycaster(o, axis.clone().normalize(), start, length).intersectObjects(
    model.meshes,
    false,
  )
const clear = (o, axis, length, start) => {
  const hits = intersections(o, axis, length, start)
  assert.equal(hits.length, 0, hits.map((h) => h.object.name).join(', '))
}
const radial = (angle) => new T.Vector3(Math.cos(angle), Math.sin(angle), 0)
const rad = T.MathUtils.degToRad
const hga = one('TW1-HGA-reflector')
const p = hga.geometry.getAttribute('position')
const v = (i) => new T.Vector3().fromBufferAttribute(p, i).applyMatrix4(hga.matrixWorld)
const centre = world(one('feed-shell'))
// Find the longest off-axis chord in the horizontal centre section of the
// truncated aperture. No assumption about world orientation or cut height.
let span = 0
for (let i = 0; i < p.count; i++) {
  const pos = v(i)
  const w = pos.sub(centre)
  const n = dir(one('feed-shell'))
  span = Math.max(span, w.addScaledVector(n, -n.dot(w)).length() * 2)
}
near(span, 2.5, 4e-7)
near(
  world(one('subreflector'))
    .sub(centre)
    .normalize()
    .dot(dir(one('feed-shell'))),
  1,
)
assert(dir(one('feed-shell')).dot(Z) < -0.4)
assert(one('X-relay-face').userData.partId === 'relay')
list('Tianwen-wing-leaf', 6)
for (const sign of [-1, 1]) {
  const leaves = list('Tianwen-wing-leaf', 6).filter((m) => world(m).x * sign > 0)
  assert.equal(leaves.length, 3)
  for (const m of leaves) near(X.clone().transformDirection(m.matrixWorld).dot(X), 1)
}
list('TW1-120N', 8)
list('TW1-25N', 12)
for (const [n, count] of [
  ['TW1-3000N', 1],
  ['TW1-120N', 8],
  ['TW1-25N', 12],
]) {
  for (const m of list(n, count)) clear(world(m), dir(m), 8, 0.056)
}
near(dir(one('TW1-3000N')).dot(Y), -1)
assert(world(one('separation-ring')).y > world(one('LV-ring')).y)
assert(one('central-load-cone').geometry.parameters.points.every((p) => p.x > 0))

// Define antenna lengths from their own physical feeds. Do not confuse
// the 4.5 m X arms and 5 m Y arms or count the short side VLF monopole.
for (const [tag, axis, length] of [
  ['X1', Y, 4.5],
  ['X2', Y.clone().negate(), 4.5],
  ['Y1', X.clone().negate(), 5],
  ['Y2', X, 5],
]) {
  const label = 'MOSIR-' + tag
  const m = one(label + '-tape')
  near(dir(m).dot(axis), 1)
  near(m.geometry.parameters.height, length)
  const base = world(m).addScaledVector(axis, -length / 2)
  assert(base.z > 1)
  const hits = intersections(base, axis, length, 0.105)
  assert(hits.every((h) => h.object.name.startsWith(label + '-')))
}
assert(dir(one('MOSIR-VLF-tape')).dot(Z) < -0.2)
assert.equal(model.meshes.filter((m) => /^MOSIR-.*-tape$/.test(m.name)).length, 5)

const root = world(one('boom-root-pin'))
const axis = dir(one('MOMAG-CFRP-1'))
near(deg(axis.angleTo(Y.clone().negate())), 135)
for (const i of [1, 2, 3]) {
  const tube = one('MOMAG-CFRP-' + i)
  near(tube.geometry.parameters.radiusTop * 2, 0.03)
  assert(tube.geometry.parameters.height <= 1.01 + 1e-10)
  near(dir(tube).dot(axis), 1)
}
const nearHead = world(one('IB-FGM')),
  farHead = world(one('OB-FGM'))
near(nearHead.distanceTo(farHead), 0.9)
near(nearHead.clone().sub(root).dot(axis), 2.29)
near(farHead.clone().sub(root).dot(axis), 3.19)
const cap = one('outer-limb-end')
near(world(cap).sub(root).dot(axis) + cap.geometry.parameters.height / 2, 3.19)
assert(nearHead.distanceTo(world(one('boom-elbow-II-pin'))) < 0.26)
assert(one('IB-FGM').userData.partId === 'fluxgates')
assert(one('OB-FGM').userData.partId === 'fluxgates')
assert(one('MOMAG-CFRP-3').userData.partId === 'fluxgates')

const pupil = one('HiRIC-effective-pupil')
near(2 * pupil.geometry.parameters.radiusTop, 4.64 / 12)
near(dir(pupil).dot(Z), 1)
const field = [-1, 1].flatMap((x) =>
  [-1, 1].map((y) => new T.Vector3(x * Math.tan(rad(1)), y * Math.tan(rad(0.693 / 2)), 1)),
)
for (const m of [pupil, one('MoRIC-lens')]) {
  for (const r of [0, 0.55, 0.992])
    for (let i = 0; i < (r ? 24 : 1); i++) {
      const origin = world(m).addScaledVector(
        radial((i * Math.PI) / 12),
        r * m.geometry.parameters.radiusTop,
      )
      for (const n of m === pupil ? [Z, ...field] : [Z]) clear(origin, n, 8)
    }
}
clear(world(one('MMS-coating')), Z, 8)
clear(world(one('MEPA-window')), dir(one('MEPA-window')), 8)

const pitch = 8.75e-6
const pan = (i) => one('HiRIC-CCD' + i + '-PAN')
for (const i of [1, 2, 3]) {
  let y = Infinity
  for (const band of ['PAN', 'NIR', 'R', 'G', 'B']) {
    const line = one('HiRIC-CCD' + i + '-' + band)
    near(line.geometry.parameters.width, 6144 * pitch)
    assert(world(line).y < y)
    y = world(line).y
  }
}
near(world(pan(1)).y, world(pan(3)).y)
near(deg(Math.atan((world(pan(1)).y - world(pan(2)).y) / 4.64)), 0.47)
assert(world(pan(3)).x < world(pan(2)).x && world(pan(2)).x < world(pan(1)).x)
assert(
  world(one('HiRIC-CMOS-B')).x < world(pan(2)).x &&
    world(pan(2)).x < world(one('HiRIC-CMOS-A')).x,
)
near((265e3 * pitch) / 4.64, 0.49973060344827586)
const archive = vehicles.find((v) => v.id === id)
for (const [label, pattern] of [
  ['火星捕获', /2021-02-10/],
  ['停泊轨道', /2021-02-24/],
  ['着陆巡视器分离', /2021-05-15/],
  ['磁强计伸杆展开', /2021-05-25/],
  ['遥感使命轨道', /2021-11-08/],
]) {
  assert.match(archive.publicData.find((v) => v.parameter === label).value, pattern)
}
console.log(
  'PASS Tianwen-1 · 17 groups, seven orbital payloads, four crossed arms + VLF, IB/OB stations 2.29/3.19 m, 21 nozzles, clear HiRIC pupil, 3 CCD × 5 bands + 2 CMOS, GLB/metadata parity',
)
