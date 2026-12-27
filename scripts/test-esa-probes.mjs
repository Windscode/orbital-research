import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import * as T from 'three'
import { loadTypeScript } from './load-typescript.mjs'
import { verifyExportedGeometry } from './verify-exported-geometry.mjs'

const { buildVehicleModel } = loadTypeScript('src/modelGeometry.ts')
const read = path => JSON.parse(readFileSync(path, 'utf8'))
const vehicles = read('research/vehicles.json')
const manifest = read('public/models/index.json').models
const reviews = ['model-research-spacecraft-v8', 'model-research-v8'].map(name => read('research/' + name + '.json'))
const { rosetta: r, venusExpress: v } = read('research/esa-probe-frames-v26.json')
const vec = a => new T.Vector3(...a)
const near = (a, b, tolerance = 1e-7) => assert.ok(Math.abs(a - b) < tolerance, a + ' != ' + b)
const point = (a, b) => near(a.distanceTo(vec(b)), 0)
const pole = mesh => vec([0, 1, 0]).applyQuaternion(mesh.quaternion)
const diameter = mesh => 2 * Math.max(...mesh.geometry.parameters.points.map(p => p.x))
const rad = T.MathUtils.degToRad
const deg = T.MathUtils.radToDeg
const scale = 0.55
const signs = [-1, 1]

function load(id, expectedCount, busId) {
  const vehicle = vehicles.find(row => row.id === id)
  const model = buildVehicleModel(vehicle, new T.Plane())
  const { parts, review } = vehicle.model
  const ids = parts.map(p => p.id).sort()
  const link = new Set(vehicle.sources.map(s => s.url))
  for (const p of [...parts, ...review.features, ...vehicle.dimensions, ...vehicle.publicData]) {
    assert(link.has(p.sourceUrl), id + ' source missing ' + p.sourceUrl)
  }
  assert.equal(new Set(ids).size, expectedCount)
  assert.deepEqual(review.features.map(f => f.partId).sort(), ids)
  for (const records of reviews) assert.deepEqual(records.find(rec => rec.id === id), review)
  const data = read('public/models/' + id + '.json')
  assert.deepEqual(data.review, review)
  assert.deepEqual(data.parts, parts)
  assert.equal(data.physicalScaleKnown, false)
  const record = manifest.find(rec => rec.id === id)
  assert.deepEqual([...record.groups].sort(), ids)
  assert.equal(record.bytes, statSync('public' + record.file).size)
  verifyExportedGeometry(vehicle, model)
  assert.deepEqual(model.parts.map(part => part.id).sort(), ids)
  const group = part => model.parts.find(p => p.id === part).group
  const meshes = (name, count) => {
    const list = model.meshes.filter(m => m.name === name)
    assert.equal(list.length, count, id + ' ' + name)
    return list
  }
  const one = name => meshes(name, 1)[0]
  for (const part of ids) {
    point(group(part).scale, [scale, scale, scale])
    assert(model.meshes.some(m => m.userData.partId === part && m.parent === group(part)))
  }
  const inverse = group(busId).matrixWorld.clone().invert()
  const bodyPoint = (mesh, p) => vec(p).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse)
  const bodyAxis = (mesh, p) => vec(p).transformDirection(mesh.matrixWorld).transformDirection(inverse)
  const span = new T.Box3().setFromObject(group('solar'), true).getSize(new T.Vector3()).x / scale
  return { group, meshes, one, bodyPoint, bodyAxis, span }
}

const ros = load('rosetta', 11, 'body')
const vex = load('venus-express', 13, 'bus')
assert.equal(r.utc, '2014-11-12T08:30:00Z')
assert.equal(r.observer, -226000)
near(ros.span, 32.574)
near(ros.span, r.span)
near(vex.span, 8)

// Recover edge midplanes from actual panel corners in the spacecraft frame.
// C2 on one wing pairs with C3 on the other, because the local axes reverse.
const panels = ros.meshes('photovoltaic-panel', 10)
const corners = []
for (const panel of panels) {
  const { width, depth } = panel.geometry.parameters
  near(depth, 2.25)
  for (const x of signs) for (const z of signs) {
    corners.push(ros.bodyPoint(panel, [x * width / 2, 0, z * depth / 2]))
  }
  point(ros.bodyAxis(panel, [0, 1, 0]), r.arrayNormal)
}
for (const c of [...r.cornersPlus, ...r.cornersMinus]) {
  near(Math.min(...corners.map(pos => pos.distanceTo(vec(c)))), 0)
}
for (const i of [1, 2]) {
  const plus = vec(r.cornersPlus[i])
  near(plus.distanceTo(vec(r.cornersMinus[3 - i])), r.span)
  near(plus.distanceTo(vec(r.cornersMinus[i])), Math.hypot(r.span, 2.25))
}
near(vec(r.cornersPlus[0]).distanceTo(vec(r.cornersPlus[1])), 14.36)
near(deg(Math.atan2(r.arrayNormal[2], r.arrayNormal[0])), 46.824)

const hga = ros.one('rosetta-HGA')
near(diameter(hga), 2.2)
point(ros.bodyPoint(hga, [0, 0, 0]), r.hgaCenter)
point(ros.bodyAxis(hga, [0, 1, 0]), r.hgaAxis)
point(ros.one('HGA-elevation-drive').position, r.hgaPivot)
near(vec(r.hgaCross).dot(vec(r.hgaAxis)), 0)
ros.meshes('rosetta-10N-oblique', 16)
for (const axial of ros.meshes('rosetta-10N-axial', 8)) point(pole(axial), [0, 0, -1])
for (const [i, name] of ['NAC-entrance', 'WAC-entrance'].entries()) {
  const pos = ros.one(name).position
  near(pos.x, r.opticalPupils[i][0])
  near(pos.y, r.opticalPupils[i][1])
}
ros.meshes('WAC-vane', 17)
near(diameter(ros.one('MIRO-mirror')), 0.3)
for (const [label, coords] of [['LAP1', r.lap1], ['LAP2', r.lap2]]) {
  point(ros.one(label).position, coords)
  near(ros.one(label).geometry.parameters.radius, 0.025)
}
near(vec(r.lap1).distanceTo(vec(r.lap2)), 4.930891, 1e-6)
for (const [i, name] of ['MIP-R1', 'MIP-T1', 'MIP-T2', 'MIP-R2'].entries()) {
  point(ros.one(name).position, r.mip[i])
}
point(ros.one('MAG-inboard').position, r.magIn)
point(ros.one('MAG-outboard').position, r.magOut)
point(ros.bodyAxis(ros.group('philae'), [0, 0, 1]), r.landerTop)
for (const [i, head] of ros.meshes('CIVA-P-head', 7).entries()) {
  assert.equal(head.parent, ros.group('philae'))
  point(head.position, r.civa[i].center)
  point(pole(head), r.civa[i].normal)
}
for (const foot of ros.meshes('philae-stowed-foot', 3)) assert.equal(foot.parent, ros.group('philae'))
assert.equal(ros.one('rosetta-retained-interface').parent, ros.group('payload'))

// Mount normals (+X, +Z) are independent of the nominal electrical axes.
const a = vex.one('main-dish'), b = vex.one('secondary-dish')
near(diameter(a), 1.3)
near(diameter(b), 0.3)
assert(vex.one('HGA1-X-mount').position.x > 0.75)
assert(vex.one('HGA2-Z-mount').position.z > 1.55)
const beams = [a, b].map(mesh => vex.bodyAxis(mesh, [0, 1, 0]))
for (const [i, beam] of beams.entries()) {
  point(beam, v.nominal[i])
  point(beam, [(i ? -1 : 1) * Math.cos(rad(5)), 0, Math.sin(rad(5))])
}
near(beams[0].dot(beams[1]), v.nominalDot)
near(deg(beams[0].angleTo(beams[1])), 170)
vex.one('X-feed-horn')

// Re-evaluate the fixed misalignments in VEX_V11.TF. SPICE uses coordinate
// rotations. For THREE's active XYZ product take the negatives of these angles.
const corrected = [[-1.58705, -84.95813, 1.58091], [1.46328, 84.91692, 1.45753]]
  .map(([x, y, z], i) => {
    const result = vec([0, 0, 1]).applyEuler(new T.Euler(-rad(x), -rad(y), -rad(z), 'XYZ'))
    point(result, v.corrected[i])
    return result
  })
near(corrected[0].dot(corrected[1]), v.correctedDot)
near(deg(corrected[0].angleTo(corrected[1])), v.correctedAngle)
near(v.rejectedDraftKm.cornerSpacing, 1.86)
const sideWalls = vex.meshes('bus-Y-wall', 2)
const width = sideWalls[0].position.distanceTo(sideWalls[1].position) + sideWalls[0].geometry.parameters.height
near(width, 1.8)
assert(v.rejectedDraftKm.cornerSpacing * 1000 > 1000 * width)

let area = 0
for (const panel of vex.meshes('venus-wing', 4)) {
  const { width, depth } = panel.geometry.parameters
  near(depth, 1.4)
  area += width * depth
  point(vex.bodyAxis(panel, [0, 1, 0]), [Math.cos(rad(36)), 0, Math.sin(rad(36))])
}
near(area, 5.7)
const sections = vex.meshes('triple-junction-section', 8)
near(sections.reduce((n, s) => n + s.geometry.getIndex().count / 6, 0), 1056)
vex.meshes('VEX-10N', 8)
vex.meshes('propellant-tank', 2)
vex.meshes('Li-ion-battery', 3)
vex.meshes('reaction-wheel', 4)
const trackers = vex.meshes('star-tracker-hood', 2).map(pole)
near(deg(trackers[0].angleTo(trackers[1])), 30)
const boom = vex.one('MAG-outboard').position.clone().sub(vex.one('MAG-hinge').position)
near(boom.length(), 1)
point(boom, v.magAxis)
vex.one('MAG-inboard')
vex.one('IMA-head')
vex.one('ASPERA-scanner')
vex.meshes('VMC-channel', 4)
vex.one('VMC-shared-CCD')
vex.meshes('VIRTIS-channel', 2)
vex.one('PFS-scanner-housing')
console.log('PASS: ESA Rosetta and Venus Express, 24 assemblies, GLB transforms and vertices, 32.574 m and 8 m spans, instrument positions, nominal and corrected HGA axes.')
