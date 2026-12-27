import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import * as T from 'three'
import { buildVehicleModel } from './model-workshop.mjs'
import { loadTypeScript } from './load-typescript.mjs'
import { verifyExportedGeometry } from './verify-exported-geometry.mjs'
const read = (path) => JSON.parse(readFileSync(path, 'utf8'))
const { modelTours } = loadTypeScript('src/modelTours.ts')
const { initialModelView, partVisible } = loadTypeScript('src/modelView.ts')
const id = 'change-3',
  v = read('research/vehicles.json').find((v) => v.id === id)
const doc = read('public/models/' + id + '.json'),
  manifest = read('public/models/index.json').models.find((x) => x.id === id)
const { field } = read('public/data/change3/lut.json')
const a = buildVehicleModel(v, new T.Plane())
const ids = v.model.parts.map((p) => p.id).sort()
assert.equal(ids.length, 19)
assert.equal(new Set(ids).size, 19)
assert.deepEqual(doc.review, v.model.review)
assert.deepEqual(doc.parts, v.model.parts)
assert.deepEqual(v.model.review.features.map((f) => f.partId).sort(), ids)
assert.deepEqual(a.parts.map((p) => p.id).sort(), ids)
assert.deepEqual([...manifest.groups].sort(), ids)
assert.deepEqual(manifest.sources, v.sources)
assert.equal(manifest.bytes, statSync('public' + manifest.file).size)
for (const name of ['model-research-v8', 'model-research-surface-v8']) {
  assert.deepEqual(
    read('research/' + name + '.json').filter((x) => x.id === id),
    [doc.review],
  )
}
const evidence = new Set(v.sources.map((s) => s.url))
for (const part of [
  ...doc.parts,
  ...v.publicData,
  ...doc.review.features,
  ...v.systems,
  ...v.dimensions,
])
  assert(evidence.has(part.sourceUrl), part.sourceUrl)
for (const { id: part, group } of a.parts) {
  assert(a.meshes.some((m) => m.userData.partId === part && m.parent === group))
  assert.deepEqual(group.scale.toArray(), [1, 1, 1])
}
verifyExportedGeometry(v, a)
const { reading, steps } = modelTours[id]
assert.equal(reading[1], '#/research?view=change3')
assert(steps.length >= 5)
for (const { state, focus } of steps) {
  const s = { ...initialModelView, ...state }
  for (const name of [s.selected, ...s.hidden, ...(focus ? [focus] : [])])
    assert(ids.includes(name))
  assert(partVisible(s.selected, s) && (!focus || partVisible(focus, s)))
  if (focus === 'lut-optics') {
    assert.notEqual(s.mode, 'internal')
    assert.deepEqual(
      ids.filter((n) => partVisible(n, s)),
      ['lut-ccd', 'lut-mirror', 'lut-optics'],
    )
  }
}
assert(steps.some(({ state, focus }) => state.isolated && focus === 'lut-ccd'))
// Dimensions below are in metres. Ignore any automatic scene centring.
a.root.position.set(0, 0, 0)
a.root.updateMatrixWorld(true)
const list = (name, n) => {
  const out = a.meshes.filter((m) => m.name === name)
  assert.equal(out.length, n, name)
  return out
}
const one = (name) => list(name, 1)[0]
const vec = (x = 0, y = 1, z = 0) => new T.Vector3(x, y, z)
const Y = vec(),
  Z = vec(0, 0, 1)
const dir = (m, v = Y) => v.clone().transformDirection(m.matrixWorld)
const xyz = (m) => new T.Vector3().setFromMatrixPosition(m.matrixWorld)
const bounds = (m) => new T.Box3().setFromObject(m, true)
const close = (x, y, e = 1e-7) => assert(Math.abs(x - y) < e, x + ' != ' + y)
const equal = (x, y, e = 1e-7) => close(x.distanceTo(y), 0, e)
const passive = a.meshes.filter((m) => !m.name.startsWith('LUT-guide-'))
const hits = (o, d, near = 0.002, far = 9) =>
  new T.Raycaster(o, d, near, far).intersectObjects(passive, false)
const clear = (o, d, near) => {
  const result = hits(o, d, near)
  assert.equal(result.length, 0, 'Obstruction: ' + result.map((h) => h.object.name).join(', '))
}
const top = bounds(one('octagonal-lid'))
const base = bounds(one('open-deck'))
const ring = bounds(one('interface-ring'))
close(top.max.y - base.min.y, 1.24)
close(base.min.y, ring.max.y)
equal(top.union(base).getSize(vec()), vec(2.5, 1.24, 2.5))
equal(ring.getSize(vec()), vec(1.91, 0.2, 1.91))
list('load-web', 4)
list('azimuth-wing', 2)
list('landing-leg', 4)
list('side-stay', 8)
const pads = list('footpad', 4)
for (const foot of pads) {
  close(bounds(foot).min.y, 0)
  close(Math.max(...pads.map((f) => xyz(f).distanceTo(xyz(foot)))), 4.8)
}
const tanks = list('capacity-570L', 4)
for (const tank of tanks) {
  const r = tank.geometry.parameters.radius
  close((4 * Math.PI * r ** 3) / 3, 0.57)
  assert(bounds(tank).min.y >= base.max.y && bounds(tank).max.y < 1.97)
  for (const other of tanks)
    if (tank !== other) assert(xyz(other).distanceTo(xyz(tank)) > 2 * r)
}
const ends = list('bottle-end', 4)
for (const bottle of list('bottle-100L', 2)) {
  const { radiusTop: r, height: h } = bottle.geometry.parameters
  const caps = ends.filter((m) => Math.abs(xyz(m).x - xyz(bottle).x) < 1e-8)
  assert.equal(caps.length, 2)
  for (const cap of caps) close(cap.geometry.parameters.radius, r)
  close(xyz(caps[0]).distanceTo(xyz(caps[1])), h)
  close(Math.PI * r * r * (h + (4 * r) / 3), 0.1)
}
// A static clearance check at the bell exits, not gas flow or a plume cone.
const main = one('fixed-7500N')
equal(dir(main), Y)
const mouth = bounds(main).min.y
assert(mouth > 0 && mouth < ring.min.y)
clear(vec(0, mouth, 0), Y.clone().negate())
for (const bell of [...list('150N-bell', 16), ...list('10N-bell', 12)]) {
  const h = Math.max(...bell.geometry.parameters.points.map((p) => p.y))
  clear(xyz(bell), dir(bell), h)
}
list('lowered-link', 4)
list('ladder-rail', 4)
for (const s of list('ladder-shoe', 2)) close(bounds(s).min.y, 0)
for (const monitor of list('monitor-pupil', 2)) {
  const first = hits(xyz(monitor), dir(monitor), 0.011)[0]
  assert.equal(first.object.name, 'tread')
  assert.equal(first.object.userData.partId, 'transfer')
  assert(xyz(monitor).x * first.point.x > 0 && first.distance > 1)
}
for (const id of ['descent-pupil', 'TCAM-pupil', 'avoidance-pupil']) {
  const m = one(id)
  clear(xyz(m), dir(m), 0.011)
}
equal(dir(one('descent-pupil')), Y.clone().negate())
const earth = vec(-0.34668957, 0.73949505, -0.57702115)
for (const [label, start] of [
  ['Earth-link', 0.22],
  ['EUVC-cowl', 0.17],
]) {
  const m = one(label)
  equal(dir(m), earth, 1e-8)
  clear(xyz(m), dir(m), start)
}
const plate = one('LUT-200x166'),
  n = dir(plate, Z)
close(plate.geometry.parameters.width, 0.166)
close(plate.geometry.parameters.height, 0.2)
const centre = xyz(plate).addScaledVector(n, plate.geometry.parameters.depth / 2)
const [az, h] = field.azPitchAs.map((x) => (x * Math.PI) / (180 * 3600))
const expected = vec(-Math.sin(az) * Math.sin(h), Math.cos(az) * Math.sin(h), Math.cos(h))
equal(n, expected, 1e-11)
const sky = Z.clone().negate().reflect(n)
assert(sky.y > 0)
equal(sky.clone().negate().reflect(n), Z)
const primary = one('LUT-primary-150'),
  secondary = one('LUT-secondary'),
  fold = one('LUT-flat-third'),
  ccd = one('LUT-1024')
const width = bounds(primary).getSize(vec()).x
close(width, 0.15)
close(ccd.geometry.parameters.width, 1024 * 13e-6, 1e-12)
close(ccd.geometry.parameters.depth, 1024 * 13e-6, 1e-12)
const F = 0.15 * 3.75
const separation = xyz(primary).distanceTo(xyz(secondary))
const toImage = xyz(fold).distanceTo(xyz(secondary)) + xyz(ccd).distanceTo(xyz(fold))
const f1 = (F * separation) / (F - toImage)
const nearFocus = f1 - separation,
  semiMajor = (toImage - nearFocus) / 2,
  minorSq = toImage * nearFocus
close((f1 * toImage) / nearFocus, F)
close(separation, 0.155)
close(toImage, 0.215)
const guides = [1, 2, 3, 4].map((i) => list('LUT-guide-' + i, 2))
const begin = (m) => xyz(m).addScaledVector(dir(m), -m.geometry.parameters.height / 2)
const end = (m) => xyz(m).addScaledVector(dir(m), m.geometry.parameters.height / 2)
for (const i of [0, 1]) {
  const [oneRay, two, three, four] = guides.map((pair) => pair[i])
  const start = begin(oneRay)
  close(start.distanceTo(centre), 0.06)
  close(start.clone().sub(centre).dot(n), 0)
  equal(dir(oneRay), Z)
  clear(start, sky, 1e-5)
  equal(end(oneRay), begin(two))
  equal(end(two), begin(three))
  equal(end(three), begin(four))
  equal(end(four), xyz(ccd))
  // Fresnel losses, field correction and refraction are outside this
  // diagram. Verify the on-axis surrogate conics from the normals at the
  // actual joins, then separately ray-cast the tessellated Three meshes.
  const q1 = begin(two).sub(xyz(primary))
  const normal1 = vec(q1.x / (2 * f1), q1.y / (2 * f1), 1).normalize()
  equal(dir(oneRay).reflect(normal1), dir(two), 1e-10)
  const q2 = begin(three).sub(xyz(secondary))
  const grad = semiMajor / (minorSq * Math.sqrt(1 + (q2.x ** 2 + q2.y ** 2) / minorSq))
  const normal2 = vec(q2.x * grad, q2.y * grad, 1).normalize()
  equal(dir(two).reflect(normal2), dir(three), 1e-10)
  equal(dir(three).reflect(dir(fold, Z)), dir(four), 1e-10)
  const intercepts = (ray) =>
    hits(begin(ray), dir(ray), 0.002, ray.geometry.parameters.height + 0.004)
  for (const [ray, surface] of [
    [oneRay, primary],
    [two, secondary],
    [three, fold],
  ]) {
    const first = intercepts(ray)[0]
    assert.equal(first.object.name, surface.name)
    assert(first.point.distanceTo(end(ray)) < 0.002)
  }
  const last = intercepts(four)
  const offset = last.findIndex((h) => h.object === ccd)
  assert(offset > 0 && last[offset].point.distanceTo(end(four)) < 0.0005)
  const crosses = last.slice(0, offset)
  assert(crosses.every((h) => h.object.name === 'LUT-corrector'))
  assert.equal(new Set(crosses.map((h) => h.object.uuid)).size, 2)
}
console.log(
  'Chang’e-3: 19 groups, 4 legs, 6 tanks/bottles, 29 nozzles, 2 monitor axes, DE421 Earth axis and 2 folded optical paths passed.',
)
