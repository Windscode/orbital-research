import * as T from 'three'
import assert from 'node:assert/strict'
import { loadTypeScript } from './load-typescript.mjs'
import { measure, near, verifyClearance } from './crew-model-checks.mjs'
import { contactGroups } from './mesh-contact.mjs'

const {
  seatEye,
  lookAtSeatTarget,
  changeSeat,
  aimedTarget,
  seatTargets,
  cabinCamera,
  turnCabin,
  cabinAddress,
  readCabin,
} = loadTypeScript('src/cabinPath.ts')
const { modelAddress } = loadTypeScript('src/modelAddress.ts')
const { named, verts, meshes } = measure('soyuz', 0.775)
const inside = meshes.filter((o) =>
  ['crew', 'cabin', 'recovery'].includes(o.userData.partId),
)
for (const id of ['crew', 'cabin']) {
  const groups = contactGroups(named(/./, id), verts)
  assert.equal(
    groups.length,
    1,
    'detached surfaces within ' +
      id +
      ': ' +
      groups.slice(1).map((g) => Array.from(g.names)),
  )
}

const origin = new T.Group()
const camera = new T.PerspectiveCamera(72, 1, 0.005, 40)
const ray = new T.Raycaster()
const depthValues = [0, 50, 100]
const views = {
  仪表板: 'cabin-instrument-glass',
  潜望镜: 'cabin-instrument-glass',
  左舷窗: 'crew-interior-glazing',
  右舷窗: 'crew-interior-glazing',
  舱口: 'crew-inner-rim',
}
let total = 0
for (const depth of depthValues) {
  const eye = seatEye(depth)
  verifyClearance('Eye ' + depth, new T.Line3(eye, eye), 0.195, inside, verts)
  const manual = turnCabin({ depth }, 417, 120)
  assert.equal(manual.yaw, 57)
  assert.equal(manual.pitch, 72)
  assert.deepEqual(changeSeat(manual, 50), { depth: 50, yaw: 57, pitch: 72 })
  for (const name of seatTargets) {
    const pose = lookAtSeatTarget(depth, name)
    const value = cabinAddress(pose)
    const saved = readCabin('soyuz', 'cabin', value)
    assert.equal(aimedTarget(saved), name)
    for (const dest of depthValues)
      assert.equal(aimedTarget(changeSeat(saved, dest)), name)
    const address = modelAddress(
      '#/vehicles?q=1980&model=soyuz&assembly=descent-module&part=cabin&cabin=0&cabin=1',
      'soyuz',
      'cabin',
      undefined,
      value,
    )
    const params = new URLSearchParams(address.split('?')[1])
    assert.deepEqual(params.getAll('cabin'), [value])
    assert.equal(params.get('assembly'), 'descent-module')
    assert.equal(modelAddress(address), '#/vehicles?q=1980')
    assert.equal(modelAddress(address, 'mir'), '#/vehicles?q=1980&model=mir')
    for (const aspect of [0.7, 1.5, 2.4]) {
      cabinCamera(camera, 'soyuz', saved, origin, aspect)
      ray.setFromCamera(new T.Vector2(), camera)
      near(camera.position.clone().divideScalar(0.775).distanceTo(eye), 0, 1e-8)
      const hit = ray.intersectObjects(inside, false)[0]
      assert.equal(
        hit?.object.name,
        views[name],
        depth + ' ' + name + ' ' + aspect,
      )
      const p = hit.point.clone().divideScalar(0.775)
      if (name === '仪表板') assert.ok(p.y > 0.31 && p.y < 0.36)
      if (name === '潜望镜')
        near(p.distanceTo(new T.Vector3(0, 0.023, 0.076)), 0, 0.0002)
      if (name === '舱口') assert.ok(Math.hypot(p.x, p.z) < 0.02)
      if (name.endsWith('舷窗'))
        assert.ok((name === '左舷窗' ? p.x : -p.x) > 0.9)
      total++
    }
  }
}
// A bore runs through both the lining and the outer hull. Exclude the
// glazing but include all blanket seams and grip hardware near the reveal.
for (const sign of [-1, 1]) {
  const theta = (sign * 81 * Math.PI) / 180
  const c = new T.Vector3(
    0.996 * Math.sin(theta),
    0.172,
    0.996 * Math.cos(theta),
  )
  const n = new T.Vector3(
    0.991 * Math.sin(theta),
    0.135,
    0.991 * Math.cos(theta),
  ).normalize()
  const axis = new T.Line3(
    c.clone().addScaledVector(n, -0.15),
    c.clone().addScaledVector(n, 0.05),
  )
  verifyClearance(
    'Window bore ' + sign,
    axis,
    0.11,
    named(/^(?!.*glazing|crew-SA-window$)/, 'crew'),
    verts,
  )
  const p = new T.Vector3(0, 0.456, sign * 0.521),
    a = new T.Vector3(0, 0.661, sign * 0.7504)
  // Bound the packs with finite cylindrical half spaces at their bases.
  // The model gives a conservative separating plane for each triangle.
  const base = p.clone().addScaledVector(a, -0.156)
  a.normalize()
  const radius = (sign === 1 ? 0.179 : 0.137) * 1.071
  for (const o of named(/./, 'cabin')) {
    const ps = verts(o).map((q) => q.clone().sub(base)),
      idx = o.geometry.index?.array ?? ps.map((_, i) => i)
    for (let j = 0; j < idx.length; j += 3) {
      const face = [ps[idx[j]], ps[idx[j + 1]], ps[idx[j + 2]]]
      if (face.every((q) => q.dot(a) < 0)) continue
      // A long VSK triangle straddles the base plane. Project only the
      // part of the face inside the pack half-space to test separation.
      const clipped = []
      for (let k = 0; k < 3; k++) {
        const left = face[k],
          right = face[(k + 1) % 3],
          u = left.dot(a),
          v = right.dot(a)
        if (u >= 0) clipped.push(left)
        if (u >= 0 !== v >= 0)
          clipped.push(left.clone().lerp(right, u / (u - v)))
      }
      const d = clipped.reduce((s, q) => s.add(q), new T.Vector3())
      d.addScaledVector(a, -d.dot(a)).normalize()
      assert.ok(
        clipped.every((q) => q.dot(d) > radius),
        o.name + ' near parachute ' + sign,
      )
    }
  }
}
for (const bad of [
  '',
  '0,,',
  '-1,0,0',
  '34,0,0',
  '210,0,0',
  '50,0,72.01',
  '0,180.2,-35',
  '0,25,1.456',
  '100,1,3,5',
  '100,0,NaN',
])
  assert.equal(readCabin('soyuz', 'cabin', bad), undefined)
for (const [id, part] of [
  ['soyuz', 'crew'],
  ['mir', 'cabin'],
  ['tianzhou', 'crew'],
])
  assert.equal(readCabin(id, part, '50,10,10'), undefined)
for (const [id, part] of [
  ['tianzhou', 'rack'],
  ['tiangong-2', 'crew'],
])
  assert.equal(cabinAddress(readCabin(id, part, '37,10,-2.5')), '37,10,-2.5')
console.log(
  'PASS Soyuz seats and interior: two connected assemblies, two clear apertures, three clear eye points,',
  total,
  'camera rays, pack separation, address and malformed input checks.',
)
