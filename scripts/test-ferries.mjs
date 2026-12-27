import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import sharp from 'sharp'
import { loadTypeScript } from './load-typescript.mjs'
import { verifyExportedGeometry } from './verify-exported-geometry.mjs'

const { buildVehicleModel } = loadTypeScript('src/modelGeometry.ts')
const { cabinFor, turnCabin, cabinCamera, cabinStart } =
  loadTypeScript('src/cabinPath.ts')
const { initial, calculate, transferCsv, transferHash, loadTransfer, fields } =
  loadTypeScript('src/refuel/transfer.ts')
const read = (name) =>
  JSON.parse(readFileSync('research/' + name + '.json', 'utf8'))
const near = (a, b, eps = 1e-6) =>
  assert.ok(Math.abs(a - b) < eps, a + ' vs ' + b)
const vehicles = read('vehicles')
const v = new T.Vector3()
function size(ms) {
  const bounds = new T.Box3()
  for (const mesh of ms) {
    const a = mesh.geometry.getAttribute('position')
    for (let i = 0; i < a.count; i++)
      bounds.expandByPoint(
        v.fromBufferAttribute(a, i).applyMatrix4(mesh.matrixWorld),
      )
  }
  return bounds.getSize(new T.Vector3())
}

const manifests = [
  ['tianzhou', 14.9, 10.6, 6],
  ['tiangong-2', 18.41, 10.41, 8],
]
let beams = 0,
  poses = 0
for (const [id, span, length, n] of manifests) {
  const item = vehicles.find((row) => row.id === id)
  const source = new Set(item.sources.map((s) => s.url))
  for (const row of [
    ...item.dimensions,
    ...item.publicData,
    ...item.model.parts,
    ...item.model.review.features,
    ...item.systems,
  ])
    assert(source.has(row.sourceUrl), row.sourceUrl)
  for (const name of ['model-research-v8', 'model-research-spacecraft-v8'])
    assert.deepEqual(
      read(name).find((v) => v.id === id),
      item.model.review,
    )
  const model = buildVehicleModel(item, new T.Plane())
  verifyExportedGeometry(item, model)
  const { meshes, root, parts } = model
  assert.deepEqual(
    new Set(parts.map((p) => p.id)),
    new Set(item.model.parts.map((p) => p.id)),
  )
  const pick = (name) => meshes.filter((m) => m.name === name)
  near(size(meshes).y, length)
  near(size(meshes).x, span)
  near(size(pick('cabin-envelope')).z, 3.35)
  near(size(pick('cabin-envelope')).x, 3.35)
  near(size(pick('rigid-panel')).x, span)
  assert.equal(pick('rigid-panel').length, n)
  assert.equal(pick('aft-bell').length, 4)
  assert.equal(
    pick(id === 'tianzhou' ? 'active-guide' : 'passive-guide').length,
    3,
  )
  assert.ok(
    meshes
      .filter((m) => m.userData.partId === 'avionics')
      .every((m) => m.userData.layer === 'equipment'),
  )
  const camera = new T.PerspectiveCamera(65, 1, 0.005, 40)
  const ray = new T.Raycaster()
  for (let depth = 0; depth <= 100; depth++) {
    for (const yaw of [0, 90, 180, -90]) {
      const pose = turnCabin({ ...cabinStart, depth }, yaw, 0)
      cabinCamera(camera, id, pose, root, 1.7)
      const p = camera.position.clone().sub(root.position)
      near(p.x, 0)
      near(p.z, 0)
      assert(p.y < cabinFor(id).fore && p.y > cabinFor(id).shoulder)
      ray.setFromCamera(new T.Vector2(0, 0), camera)
      const hit = ray.intersectObjects(meshes, false)[0]
      assert(
        hit && hit.distance > 0.5,
        'blocked or uncovered at ' + id + ' ' + depth + '/' + yaw,
      )
      if (yaw === 0)
        near(hit.distance, p.y - cabinFor(id).shoulder - 0.1865, 0.02)
      if (Math.abs(yaw) === 90)
        assert.equal(hit.object.userData.partId, cabinFor(id).part)
      beams++
    }
  }
  for (const aspect of [0.49, 1, 2.24])
    for (const yaw of [-720, -45, 0, 90, 180, 270, 445])
      for (const pitch of [-100, 0, 100]) {
        const pose = turnCabin(cabinStart, yaw, pitch)
        assert(
          pose.pitch <= 72 &&
            pose.pitch >= -72 &&
            pose.yaw >= -180 &&
            pose.yaw < 180,
        )
        cabinCamera(camera, id, pose, root, aspect)
        assert.ok(camera.projectionMatrix.elements.every(Number.isFinite))
        poses++
      }
  if (id === 'tiangong-2') {
    const blocks = pick('polar-64-bars')
    assert.equal(blocks.length, 25)
    const centers = new Set()
    for (const m of blocks) {
      const a = m.geometry.getAttribute('position')
      const stride = 56
      assert.equal(a.count, 64 * stride)
      for (let i = 0; i < 64; i++) {
        const b = new T.Box3()
        const rings = new Map()
        for (let k = 0; k < stride; k++) {
          v.fromBufferAttribute(a, i * stride + k)
          const plane = Math.round(v.z * 1e3)
          if (!rings.has(plane)) rings.set(plane, new T.Box3())
          rings.get(plane).expandByPoint(v)
          b.expandByPoint(v.applyMatrix4(m.matrixWorld))
        }
        assert.deepEqual(
          [...rings.keys()].sort((a, b) => a - b),
          [-88, -84, 84, 88],
        )
        for (const [z, rect] of rings) {
          const side = Math.abs(z) === 88 ? 0.005 : 0.0058
          near(rect.getSize(v).x, side)
          near(rect.getSize(v).y, side)
        }
        const dim = b.getSize(new T.Vector3())
        near(dim.x, 0.0058)
        near(dim.y, 0.0058)
        near(dim.z, 0.176)
        centers.add(
          b
            .getCenter(v)
            .toArray()
            .map((x) => x.toFixed(5))
            .join(','),
        )
      }
    }
    assert.equal(centers.size, 1600)
    for (const key of [
      'front-baffle',
      'back-baffle',
      'polar-pad',
      'mapmt-symbol',
      'polar-boards',
      'polar-parts',
      'polar-supports',
      'polar-rear',
    ]) {
      const components = pick(key)
      assert.equal(components.length, 25)
      assert.equal(new Set(components.map((m) => m.userData.module)).size, 25)
      assert(components.every((m) => m.userData.layer === 'internal'))
    }
    near(size(pick('polar-pad')).z, 0.0007)
    const boreRay = new T.Raycaster()
    for (const panel of blocks) {
      const pair = pick('front-baffle')
        .concat(pick('back-baffle'))
        .filter((grid) => grid.userData.module === panel.userData.module)
      const a = panel.geometry.getAttribute('position')
      for (let i = 0; i < 64; i++) {
        const center = new T.Box3()
        for (let j = 0; j < 56; j++)
          center.expandByPoint(
            v
              .fromBufferAttribute(a, i * 56 + j)
              .applyMatrix4(panel.matrixWorld),
          )
        boreRay.set(
          center.getCenter(v).add(new T.Vector3(0, 0, 0.16)),
          new T.Vector3(0, 0, -1),
        )
        assert.equal(boreRay.intersectObjects(pair, false).length, 0)
      }
    }
  }
  const { data, info } = await sharp('public/images/docking/' + id + '.webp')
    .extractChannel('alpha')
    .raw()
    .toBuffer({ resolveWithObject: true })
  assert.equal(info.width, info.height * 2)
  const columns = []
  for (let x = 0; x < info.width; x++) {
    for (let y = 0; y < info.height; y++)
      if (data[y * info.width + x] > 127) {
        columns.push(x)
        break
      }
  }
  const margin = info.width * (0.5 - length / 24)
  const x = id === 'tianzhou' ? info.width - 1 - columns.at(-1) : columns[0]
  near(x, margin, 1.4)
  for (const m of meshes) {
    m.geometry.dispose()
    m.material.dispose()
  }
}

const dates = read('tianzhou-events-v26')
assert.deepEqual(
  dates.map((e) => e.visit + e.kind),
  [
    '1join',
    '1transfer',
    '1transfer',
    '1leave',
    '2join',
    '2leave',
    '3join',
    '3transfer',
    '3leave',
  ],
)
assert.deepEqual(
  dates.filter((e) => e.kind === 'transfer').map((e) => e.at.slice(5, 16)),
  ['04-27T19:07', '06-15T18:28', '09-16T20:17'],
)
assert(
  dates.every(
    (e, i) =>
      e.at.endsWith('+08:00') &&
      new URL(e.url).hostname === 'www.cmse.gov.cn' &&
      (i === 0 || Date.parse(e.at) > Date.parse(dates[i - 1].at)),
  ),
)
assert.match(dates[7].detail, /一组贮箱.*250 kg/)
assert.equal(calculate(initial).shift, 0.2)
near(calculate(initial).deltaI, 7984)
const altered = { ...initial, out: 9, into: 7, frame: 'free' }
near(calculate(altered, 245).deltaI, 0)
near(calculate(altered).peak, 122.5)
near(calculate(altered, 122.5).deltaI, 192.08)
assert.deepEqual(
  loadTransfer(
    '#/lab?experiment=refuel&out=0&into=Infinity&donor=9999999&receiver=-1&moved=1e2',
  ),
  initial,
)
for (const k in fields)
  for (const bad of [-1, Infinity, NaN, fields[k].max + 1])
    assert.throws(() => calculate({ ...initial, [k]: bad }), RangeError)

// Independent check. Place the fixed mass of the cargo ship behind an
// initial 250 kg parcel so the requested system has the specified first
// moment. Recompute the quadratic moment about each new centre directly.
let cases = 0
for (const donor of [9500, 12000, 13000])
  for (const receiver of [7000, 8000, 9500])
    for (const out of [5.5, 8, 9, 9.5])
      for (const into of [5.5, 7, 8, 9.5]) {
        const base = (250 * out - 5.3 * donor) / (donor - 250)
        function direct(q) {
          const parts = [
            [donor - 250, base],
            [250 - q, -out],
            [receiver, 5.205],
            [q, into],
          ]
          const m = parts.reduce((s, [w]) => s + w, 0)
          const center = parts.reduce((s, [w, x]) => s + w * x, 0) / m
          return {
            m,
            center,
            I: parts.reduce((s, [w, x]) => s + w * (x - center) ** 2, 0),
          }
        }
        const start = direct(0)
        for (let moved = 0; moved <= 250; moved++) {
          const s = { donor, receiver, out, into, moved, frame: 'free' }
          const p = direct(moved),
            r = calculate(s)
          near(r.mass, p.m)
          near(r.donor + r.receiver, p.m)
          near(r.deltaI, p.I - start.I, 1e-7)
          near(r.center, p.center)
          near(r.center + r.dockX, start.center)
          near(
            (r.donor * r.donorCenter + r.receiver * r.receiverCenter) / r.mass,
            r.center,
          )
          assert.ok(Math.abs(r.shift) < 0.32)
          if (moved % 25 === 0)
            assert.deepEqual(
              loadTransfer(transferHash(s, '#/lab?experiment=refuel')),
              s,
            )
          cases++
        }
      }
const csv = transferCsv({ ...altered, moved: 123 })
  .trim()
  .split('\r\n')
assert.equal(csv.length, 252)
const samples = csv.slice(1).map((s) => s.split(','))
assert(
  samples.every(
    (s, i) => Number(s[0]) === i && Number(s[15]) === (i === 123 ? 1 : 0),
  ),
)
near(+samples[245][14], 0)
near(+samples[250][11], -0.2)
console.log(
  'TZ-1 + TG-2: GLB and orthographic plates, 1600 POLAR bars,',
  beams,
  'cabin rays,',
  poses,
  'camera poses,',
  cases,
  'closed-system states, 9 mission events and CSV verified.',
)
