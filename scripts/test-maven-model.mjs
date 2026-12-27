import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import * as T from 'three'
import { buildVehicleModel } from './model-workshop.mjs'
import { loadTypeScript } from './load-typescript.mjs'
import { verifyExportedGeometry } from './verify-exported-geometry.mjs'

const read = (path) => JSON.parse(readFileSync(path, 'utf8'))
const vehicle = read('research/vehicles.json').find((v) => v.id === 'maven')
const model = buildVehicleModel(vehicle)
const table = read('public/data/maven/reconstruction.json')
const manifest = read('public/models/index.json').models.find((r) => r.id === vehicle.id)
const companion = read('public/models/maven.json')
const { modelTours } = loadTypeScript('src/modelTours.ts')
const { partViews } = loadTypeScript('src/modelViewpoints.ts')
const { initialModelView, partVisible } = loadTypeScript('src/modelView.ts')

verifyExportedGeometry(vehicle, model)
assert.equal(statSync('public' + manifest.file).size, manifest.bytes)
assert.deepEqual(manifest.sources, vehicle.sources)
assert.deepEqual(companion.parts, vehicle.model.parts)
assert.deepEqual(companion.review, vehicle.model.review)
const near = (a, b, eps = 2e-7) => assert(Math.abs(a - b) < eps, a + ' != ' + b)
const display = ([x, y, z]) => new T.Vector3(-y, x, z)
const centre = (m) => m.getWorldPosition(new T.Vector3())
const x = new T.Vector3(1, 0, 0),
  y = new T.Vector3(0, 1, 0),
  z = new T.Vector3(0, 0, 1)
const axis = (m, n = y) => n.clone().transformDirection(m.matrixWorld)
const align = (m, expected, n = y) => near(axis(m, n).distanceTo(display(expected)), 0, 1e-8)
const position = (m, expected) => near(centre(m).distanceTo(display(expected)), 0, 1e-8)
const list = (key, n) => {
  const values = model.meshes.filter((m) => m.name === key)
  assert.equal(values.length, n, key)
  return values
}
const one = (key) => list(key, 1)[0]
const members = (id) => model.parts.find((p) => p.id === id).group
const { originsScM: points, localAxesSc: axes, boresightsSc: directions } = table.spacecraft
const ids = vehicle.model.parts.map((p) => p.id).sort()
assert.equal(new Set(ids).size, 22)
assert.deepEqual(model.parts.map((p) => p.id).sort(), ids)
assert.deepEqual(vehicle.model.review.features.map((p) => p.partId).sort(), ids)
assert.equal(vehicle.systems.length, 22)
const evidence = new Set(vehicle.sources.map((s) => s.url))
for (const p of [
  ...vehicle.model.parts,
  ...vehicle.model.review.features,
  ...vehicle.dimensions,
  ...vehicle.publicData,
  ...vehicle.systems,
])
  assert(evidence.has(p.sourceUrl))
for (const { group, id } of model.parts) {
  assert(group.userData.documented)
  near(group.scale.distanceTo(new T.Vector3(1, 1, 1)), 0)
  assert(group.children.length > 0)
  assert(group.children.every((m) => m.userData.partId === id && m.isMesh))
}
assert(model.meshes.length < 1000)
assert(
  model.meshes.reduce(
    (n, m) => n + (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3,
    0,
  ) < 90000,
)
model.root.position.set(0, 0, 0)
model.root.updateMatrixWorld(true)

// Solar wing, not LPW extension span. The magnetic sensor origins come
// independently from the structures SPK. Nominal local frames follow FK 11.
const span = new T.Box3()
for (const part of ['solar', 'mag', 'mag-core', 'mag-my'])
  span.expandByObject(members(part), true)
near(span.max.x - span.min.x, 11.43)
const py = one('mag-py-cover'),
  my = one('mag-my-cover')
near(centre(py).distanceTo(centre(my)), 11.202)
for (const [name, cover] of [
  ['MAG_PY', py],
  ['MAG_MY', my],
]) {
  position(cover, points[name])
  for (const [i, n] of [x, y, z].entries()) align(cover, axes[name][i], n)
  const panel = list('solar-outer', 2).find((a) => centre(a).x * centre(cover).x > 0)
  align(panel, axes[name][2], z)
  near(T.MathUtils.radToDeg(axis(panel, z).angleTo(z)), 20)
  const edge = centre(panel).addScaledVector(axis(cover), panel.geometry.parameters.width / 2)
  near(centre(cover).distanceTo(edge), 0.66)
}
for (const panel of list('solar-inner', 2)) near(axis(panel, z).distanceTo(z), 0)
const cells = list('photovoltaic-string', 8)
assert(cells.reduce((n, o) => n + o.geometry.attributes.position.count / 4, 0) > 2000)
list('current-return', 8)
list('mag-boomlet', 2)
const rings = list('ring-core', 4)
for (const id of ['mag-core', 'mag-my']) {
  const own = rings.filter((m) => m.userData.partId === id)
  assert.equal(own.length, 2)
  near(axis(own[0], z).dot(axis(own[1], z)), 0)
}
assert(members('mag-core').children.every((m) => !m.material.userData.external))
for (const k of ['drive-windings', 'feedback-A', 'feedback-B']) list(k, 4)
const probes = list('lpw-sensing-rod', 2)
near(centre(probes[0]).distanceTo(centre(probes[1])), 12.68)
near(T.MathUtils.radToDeg(axis(probes[0]).angleTo(axis(probes[1]))), 110.9, 0.002)
for (const sensor of probes) {
  const side = centre(sensor).x < 0 ? 'LPW_PY' : 'LPW_MY'
  align(sensor, axes[side][2])
  near(sensor.geometry.parameters.height, 0.4)
  near(sensor.geometry.parameters.radiusTop * 2, 0.00635)
  const boom = list('stacer', 2).find((m) => centre(m).x * centre(sensor).x > 0)
  align(boom, axes[side][2])
  near(boom.geometry.parameters.height, 7.094)
  near(boom.geometry.parameters.radiusBottom * 2, 0.033)
  near(boom.geometry.parameters.radiusTop * 2, 0.018)
}
near(new T.Box3().setFromObject(model.root, true).getSize(new T.Vector3()).x, 13.013, 0.002)

// Measured APP orientation is effective at this specific epoch. Instrument
// optical openings are distinct from their bright-object sensors.
assert.equal(table.referenceUtc, '2021-12-23T23:07:54.488Z')
const ig = one('app-ig'),
  og = one('app-og')
position(ig, points.APP)
position(og, points.APP)
align(ig, axes.APP_IG[1])
align(og, axes.APP_OG[0])
near(axis(ig).dot(axis(og)), 0)
for (const [i, n] of [x, y, z].entries()) align(one('app-deck'), axes.APP[i], n)
for (const name of ['app-boom', 'swea-deployment-arm'])
  near(one(name).geometry.parameters.height, 1.2)
for (const k of ['nadir', 'limb']) {
  const ref = 'IUVS_' + k.toUpperCase()
  align(one('iuvs-' + k + '-pupil'), directions[ref], z)
  align(one('iuvs-' + k + '-photodiode'), directions[ref + '_BOS'])
}
near(
  (axis(one('iuvs-limb-pupil'), z).angleTo(axis(one('iuvs-limb-photodiode'))) * 180) / Math.PI,
  17.85,
  0.001,
)
for (const k of ['open', 'closed']) align(one('ngims-' + k + '-source'), directions.NGIMS_OPEN)
for (const k of ['swia', 'swea', 'static']) {
  align(one(k + '-symmetry'), axes[k.toUpperCase()][2])
  align(one(k + '-azimuth-mark'), directions[k.toUpperCase() + '_FRONT'])
}
list('swea-sector', 16)
for (const aperture of list('euv-filter', 3)) align(aperture, directions.EUV)
for (const aperture of list('sep-front', 4))
  align(aperture, directions[centre(aperture).x < 0 ? 'SEP1_FRONT' : 'SEP2_FRONT'])
const hga = one('hga-reflector')
align(hga, directions.HGA)
position(hga, points.HGA)
const vertices = hga.geometry.attributes.position
let radius = 0
for (let k = 0; k < vertices.count; k++)
  radius = Math.max(radius, Math.hypot(vertices.getX(k), vertices.getZ(k)))
near(2 * radius, 2)
for (const [name, key] of [
  ['lga-front', 'LGA_FWD'],
  ['lga-aft', 'LGA_AFT'],
]) {
  position(one(name), points[key])
  align(one(name), directions[key])
}
align(one('electra-UHF'), directions.UHF)
for (const [tag, n] of Object.entries({
  'moi-thruster': 6,
  'tcm-thruster': 4,
  'acs-thruster': 8,
  'reaction-wheel': 4,
  'battery-55ah': 2,
  imu: 2,
  'gusset-panel': 5,
  'hydrazine-vessel': 1,
  'helium-vessel': 1,
}))
  list(tag, n)
for (const tag of ['fore-deck', 'aft-deck']) {
  const b = new T.Box3().setFromObject(one(tag), true).getSize(new T.Vector3())
  near(b.x, 2.29)
  near(b.y, 2.29)
  near(b.z, 0.038)
}
const cylinder = new T.Box3().setFromObject(one('core-cylinder'), true).getSize(new T.Vector3())
near(cylinder.x, 1.3)
near(cylinder.z, 1.52)
// Clear centre rays in the assembled demonstration pose. Finite beamwidth,
// scan mirror positions, off-axis vignetting and plumes are not tested.
for (const [name, offset, n = y] of [
  ['mass-inlet', 0.002],
  ['euv-filter', 0.003],
  ['sep-aperture', 0.003],
  ['iuvs-nadir-photodiode', 0.003],
  ['iuvs-limb-photodiode', 0.003],
  ['moi-thruster', 0.007],
  ['acs-thruster', 0.004],
  ['tcm-thruster', 0.004],
  ['lga-front', 0.038],
  ['lga-aft', 0.038],
  ['electra-radome', 0.069],
  ['swea-azimuth-mark', 0.01],
  ['swia-azimuth-mark', 0.01],
  ['static-azimuth-mark', 0.01],
  ['lpw-sensing-rod', 0.202],
  ['hga-secondary', 0.04],
  ['iuvs-nadir-pupil', 0.002, z],
  ['iuvs-limb-pupil', 0.002, z],
  ['solar-outer', 0.022, z],
  ['solar-inner', 0.022, z],
]) {
  const parts = model.meshes.filter((m) => m.name === name)
  assert(parts.length, name)
  for (const m of parts) {
    const dir = axis(m, n),
      o = centre(m).addScaledVector(dir, offset)
    const hits = new T.Raycaster(o, dir, 0.0001, 15).intersectObjects(model.meshes, false)
    assert.equal(hits.length, 0, name + ' blocked by ' + hits.map((h) => h.object.name))
  }
}
assert.deepEqual([...manifest.groups].sort(), ids)
assert.deepEqual(Object.keys(partViews.maven).sort(), ids)
const tour = modelTours.maven
assert(tour.steps.length >= 10)
assert(tour.reading[1].startsWith('#/research?view=momag&frame=py'))
assert(
  tour.steps.some(
    (v) => v.focus === 'mag-core' && v.state.isolated && v.state.mode === 'internal',
  ),
)
for (const step of tour.steps) {
  const s = { ...initialModelView, ...step.state }
  for (const id of [...s.hidden, s.selected, ...(step.focus ? [step.focus] : [])])
    assert(ids.includes(id))
  assert(partVisible(s.selected, s) && (!step.focus || partVisible(step.focus, s)))
}
console.log(
  'PASS MAVEN · ' +
    model.meshes.length +
    ' meshes / ' +
    ids.length +
    ' groups, GLB verified, SPK origins, MAG dual cores, LPW baseline, APP attitude, centre rays and tours.',
)
