import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { loadTypeScript } from './load-typescript.mjs'

const bytes = (path) => readFileSync(path)
const obj = (path) => JSON.parse(bytes(path))
const buf = (path) => {
  const arr = bytes(path)
  return arr.buffer.slice(arr.byteOffset, arr.byteOffset + arr.byteLength)
}
const dataFile = (name) => 'public/data/sharad/' + name
const study = obj(dataFile('study.json'))
const motion = obj(dataFile('roll.json'))
const parts = obj('research/mro-assembly-v26.json')
const { decodeRadar } = loadTypeScript('src/sharad/radar.ts')
const { flightMesh, batchFlight, direction, setViewport } = loadTypeScript(
  'src/sharad/rollMesh.ts',
)
const R = loadTypeScript('src/sharad/roll.ts')
const rows = decodeRadar(buf(dataFile('traces.bin')))
const flight = R.decodeFlight(motion, rows)
const at = (t) => R.interpolate(flight, t)
const err = (a, b) => {
  const cn = (sgn) => Math.hypot(...a.map((x, k) => x - sgn * b[k]))
  return (4 * Math.asin(Math.min(cn(1), cn(-1)) / 2) * 180) / Math.PI
}
const vec = (xyz) => new T.Vector3().fromArray(xyz)
function near(a, b, tol = 1e-6) {
  assert.ok(Math.abs(a - b) < tol, a + ' vs ' + b)
}
function close(a, b, tol = 1e-6) {
  near(a.distanceTo(b), 0, tol)
}
assert.deepEqual(
  motion.coverage,
  [-74323, -74322, -74313, -74312, -74213, -74212, -74000],
)
assert.equal(flight.duration, 3300000)
assert.deepEqual(motion.shadow.full, [
  '2023-05-02T11:18:57.936860Z',
  '2023-05-02T11:55:22.035768Z',
])
assert.deepEqual(motion.recordCounts, [18392, 1382, 1382, 326])
for (const [path, digest] of Object.entries(motion.sources)) {
  assert.match(path, /^https:\/\/naif\.jpl\.nasa\.gov\/pub\/naif\//)
  assert.match(digest, /^[a-f0-9]{64}$/)
  assert(bytes('public/repro/mro_roll.py').toString().includes(digest))
}
for (const [path, digest] of Object.entries(parts.sources))
  assert.equal(motion.sources[path], digest)
assert.equal(motion.radar.count, 6292)
assert.equal(motion.betweenCount, 3300)
assert(Math.max(...motion.maxBetweenDeg) < 0.00005)
near(motion.radar.maxAbs[2], 2.16856919)
assert(
  flight.samples.every(
    ({ us }) => us[0] === 0 && us.at(-1) === flight.duration * 1000,
  ),
)
const peak = [0, 0, 0, 0]
for (const c of motion.radar.check) {
  const i = c.column - 1
  assert.equal(rows[i].utc, c.utc)
  const pose = at(flight.times[i])
  pose.forEach((q, k) => {
    near(Math.hypot(...q), 1, 1e-12)
    const a = err(q, c.quaternions[k])
    peak[k] = Math.max(peak[k], a)
    assert(a <= motion.radar.maxRotationDeg[k] + 3e-9)
    for (const axis of [
      [0, 0, 1],
      [0, -1, 0],
      [1, 0, 0],
    ])
      close(
        vec(R.apply(q, axis)),
        vec(axis).applyQuaternion(new T.Quaternion().fromArray(q)),
        1e-12,
      )
  })
}
for (let k = 0; k < 4; k++) near(peak[k], motion.radar.maxRotationDeg[k], 3e-9)
assert(motion.radar.maxUniformDeg[2] > 0.008)
for (const v of motion.radar.maxRotationDeg) assert(v < 0.00005)
const sample = flight.times.map((t) => R.angles(at(t)))
near(sample[0].px, 4.267586, 0.00005)
near(sample[0].mx, 14.574646, 0.00005)
near(sample[1232].hga, 0.21337, 0.00002)
near(sample[6291].nadir, 119.9836, 0.00005)
assert.equal(sample.findIndex((a) => Math.max(a.px, a.mx) < 1) + 1, 1583)
assert.equal(flight.times[1582], 1291728)
assert.equal(R.clockText(flight, flight.times[1582], true), '11:26:31.728')
assert.equal(R.eclipse(flight, 0), '日照')
assert.equal(R.eclipse(flight, 833000), '半影')
assert.equal(R.eclipse(flight, 3025000), '半影')
assert.equal(R.eclipse(flight, 3200000), '日照')
assert.equal(R.nearestTrace(flight.times, flight.times[0] - 1), -1)
assert.equal(R.nearestTrace(flight.times, flight.times.at(-1) + 1), -1)
const gaps = new Set()
for (const [i, ms] of flight.times.entries()) {
  const a = sample[i]
  assert(a.roll > 119.98 && a.roll < 120.011 && a.along < 0.3)
  assert.equal(R.eclipse(flight, ms), '本影')
  assert.equal(R.nearestTrace(flight.times, ms), i)
  assert.equal(R.iso(flight, ms), rows[i].utc)
  assert.deepEqual(R.instantParam(flight, ms), ['trace', String(i + 1)])
  assert.equal(
    R.readInstant('#/research?view=sharad&trace=' + (i + 1), flight),
    ms,
  )
  if (i) {
    const mid = (ms + flight.times[i - 1]) / 2
    assert.equal(R.nearestTrace(flight.times, mid), i - 1)
    assert.equal(R.nearestTrace(flight.times, mid + 0.01), i)
    gaps.add(ms - flight.times[i - 1])
  }
}
assert.deepEqual([...gaps].sort(), [137, 138, 148, 149])
for (const ms of [0, 7, 99, 10569, 502134, 1526058, 3102000, 3300000]) {
  const hash = '#/research?view=sharad&' + R.instantParam(flight, ms).join('=')
  assert.equal(R.readInstant(hash, flight), ms)
}
for (const invalid of [
  't=Infinity',
  't=-1',
  'trace=4.5',
  'trace=0',
  'trace=6293',
  'trace=1e2',
  't=3301',
])
  assert.equal(
    R.readInstant('#/research?view=sharad&' + invalid, flight),
    flight.times[0],
  )
assert.throws(() => R.decodeFlight({ ...motion, order: 'wxyz' }, rows))
assert.throws(() => R.decodeFlight(motion, rows.slice(1)))
assert.throws(() =>
  R.decodeFlight(
    {
      ...motion,
      streams: [motion.streams[0].slice(1), ...motion.streams.slice(1)],
    },
    rows,
  ),
)
for (const ref of ['zero', 'moderate']) {
  const a = R.summarize(rows, ref, 'whole', 0),
    b = study.comparisons[ref]
  assert.equal(a.count, b.count)
  assert.equal(a.distinct, b.uniqueFootprints)
  near(a.median, b.medianSeparationKm)
  near(a.max, b.maxSeparationKm)
  near(a.gain, b.gainDb)
  const c = R.summarize(rows, ref, 'common', 0)
  assert.equal(c.count, 4257)
  near(
    c.gain,
    ref === 'zero'
      ? study.sensitivity.commonZeroDb
      : study.sensitivity.commonModerateDb,
  )
  assert.equal(R.summarize(rows, ref, 'local', 0).count, 101)
}
assert.equal(R.summarize(rows, 'moderate', 'local', 6000), null)
const csv = R.transcript(flight, rows).trim().split('\r\n')
assert.equal(csv.length, 6293)
const cols = csv[0].split(',').length
for (const row of csv)
  assert(row.split(',').length === cols && !/Infinity|undefined|NaN/.test(row))
assert.equal(
  R.transcript(flight, rows, 1232),
  csv[0] + '\r\n' + csv[1233] + '\r\n',
)
assert(csv[4258].endsWith(',,,,'))
assert.equal(csv[1233].split(',')[0], '2023-05-02T11:25:40.891Z')

const vehicle = (
  await new GLTFLoader().parseAsync(buf('public/models/mro.glb'), '')
).scene.children[0]
const m = flightMesh(vehicle),
  radar = m.radar
assert.equal(vehicle.children.length, 14)
const meshes = []
vehicle.traverse((o) => {
  if (o.isMesh) meshes.push(o)
})
const count = (name) =>
  meshes.filter(
    (o) => o.name === name || o.name.match(new RegExp('^' + name + '_\\d+$')),
  ).length
for (const [key, n] of [
  ['mro-maneuver', 6],
  ['mro-correction', 6],
  ['mro-attitude', 8],
  ['helium-envelope', 1],
  ['hydrazine-envelope', 1],
  ['sharad-arm', 2],
])
  assert.equal(count(key), n, key)
const triangleCount = meshes.reduce(
  (x, m) =>
    x + (m.geometry.index?.count || m.geometry.attributes.position.count) / 3,
  0,
)
assert(triangleCount > 62000)
const up = new T.Vector3(0, 0, 1),
  camera = vehicle.getObjectByName('MRO_HIRISE_OPTICAL_AXIS')
close(
  up.clone().applyQuaternion(camera.quaternion),
  vec(motion.hiriseAxis),
  1e-9,
)
for (const key of ['lga1', 'lga2']) {
  const p = vehicle.getObjectByName(key + '-patch')
  close(p.position, vec(parts.hga[key]))
  close(
    new T.Vector3(0, 1, 0).applyQuaternion(p.quaternion),
    vec(parts.hga[key + 'Axis']),
  )
}
const all = []
for (const [i, part] of [parts.px, parts.mx, parts.hga].entries()) {
  const g = m.joints[i]
  close(g.position, vec(part.pivot))
  if (i === 2) continue
  for (const [j, c] of part.corners.entries()) {
    const actual = vehicle.worldToLocal(g.localToWorld(vec(c)))
    close(actual, vec(part.zero[j]))
    all.push(actual.x)
  }
  let cells = 0,
    area = 0
  const x = new T.Vector3(),
    y = new T.Vector3(),
    z = new T.Vector3()
  for (const panel of g.children.filter((o) =>
    o.name.startsWith('mro-pv-cells'),
  )) {
    const pos = panel.geometry.attributes.position
    for (let k = 0; k < pos.count; k += 4) {
      x.fromBufferAttribute(pos, k)
      y.fromBufferAttribute(pos, k + 1).sub(x)
      z.fromBufferAttribute(pos, k + 3).sub(x)
      area += y.cross(z).z
      cells++
    }
  }
  assert.equal(cells, 3744)
  near(area, 9.5, 1e-4)
}
near(Math.max(...all) - Math.min(...all), 13.52507691)
const poses = [
  0,
  510000,
  flight.times[0],
  flight.times[1232],
  flight.times.at(-1),
  3200000,
]
const before = poses.map((t) => {
  m.update(at(t))
  return new T.Box3().setFromObject(m.orbital, true)
})
const calls = batchFlight(vehicle, m.joints)
assert(calls <= 16)
const rig = []
vehicle.traverse((o) => {
  if (o.isMesh) rig.push(o)
})
assert.equal(rig.length, calls)
assert.equal(
  rig.reduce((s, g) => s + g.geometry.index.count / 3, 0),
  triangleCount,
)
for (const [j, t] of poses.entries()) {
  const q = at(t)
  m.update(q)
  const now = new T.Box3().setFromObject(m.orbital, true)
  close(now.min, before[j].min, 1e-5)
  close(now.max, before[j].max, 1e-5)
  const tips = m.tips.map((x) => radar.localToWorld(x.clone()))
  near(tips[0].distanceTo(tips[1]), 10)
  const lift = ([x, y, z]) => new T.Vector3(x, -z, y)
  close(tips[1].sub(tips[0]).normalize(), lift(R.apply(q[0], [1, 0, 0])))
  m.joints.forEach((group, i) => {
    close(
      up.clone().transformDirection(group.matrixWorld),
      lift(R.apply(q[0], R.apply(q[i + 1]))),
    )
  })
}
const point = new T.Vector3()
let projected = 0,
  fill = 0
for (const ahead of [false, true]) {
  const eye = new T.OrthographicCamera(-9, 9, 5, -5, 0.01, 160)
  eye.position.fromArray(direction(ahead))
  eye.lookAt(new T.Vector3())
  eye.updateMatrixWorld()
  for (const aspect of [1.02, 1.67, 2.3, 3]) {
    setViewport(eye, aspect, ahead)
    eye.updateProjectionMatrix()
    const clip = eye.projectionMatrix.clone().multiply(eye.matrixWorldInverse)
    for (const time of [
      ...poses,
      303000,
      483000,
      546000,
      861000,
      879000,
      2193000,
      2851000,
      3300000,
    ]) {
      m.update(at(time))
      for (const batch of rig) {
        const mat = clip.clone().multiply(batch.matrixWorld),
          pos = batch.geometry.attributes.position
        for (let j = 0; j < pos.count; j++) {
          point.fromBufferAttribute(pos, j).applyMatrix4(mat)
          fill = Math.max(fill, Math.abs(point.x), Math.abs(point.y))
          assert(Math.abs(point.z) < 1)
        }
      }
      projected++
    }
  }
}
assert(fill < 0.995, fill)
console.log(
  'PASS SHARAD VLR1: 6,292 trace times, ' +
    motion.radar.check.length +
    ' direct rotation checks, ' +
    meshes.length +
    ' meshes to ' +
    calls +
    ' draws, ' +
    triangleCount +
    ' triangles retained across ' +
    projected +
    ' views; peak NDC ' +
    fill.toFixed(4),
)
