import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { Quaternion, Vector3 } from 'three'
import { loadTypeScript } from './load-typescript.mjs'

const lib = loadTypeScript('src/maven/attitude.ts')
const obs = loadTypeScript('src/momag/observations.ts')
const input = readFileSync('public' + lib.reconstructionPath)
const hash = createHash('sha256').update(input).digest('hex')
assert.equal(hash, lib.reconstructionHash)
assert.equal(hash, '54f9b7ba7b2cca74ebe93dc5cf17b9be67c4887c1a7246a665a72d3b7ff22dd3')
assert(input.length < 90000 && gzipSync(input).length < 40000)
const table = JSON.parse(input)
const { measurements: rows } = obs.decode(JSON.parse(readFileSync('public' + obs.jsonPath)))
const samples = lib.flight(table, rows)
const source = readFileSync('public/repro/maven_momag.py', 'utf8')
assert(source.includes(table.eventHash))
assert.equal(source.match(/"[a-f0-9]{64}"/g)?.length, 26) // 19 kernels, 2 historical ones, 2 STS/XML pairs and event.json
assert.deepEqual(table.sourceDois, [
  '10.17189/1414251',
  '10.17189/1414249',
  '10.17189/1520434',
  '10.1038/s41467-026-76861-1',
])
const close = (a, b, tol = 1e-9) => assert(Math.abs(a - b) < tol, a + ' ≠ ' + b)
const vector = (a, b, tol = 1e-9) =>
  close(new Vector3(...a).distanceTo(new Vector3(...b)), 0, tol)
assert.equal(samples.length, 782)
assert.deepEqual(table.iauMars, { radiiKm: [3396.19, 3396.19, 3376.2], nadirRows: [630, 782] })
assert.equal(
  samples.findIndex((v) => v.ellipsoidHit),
  629,
)
assert.equal(samples.filter((v) => v.ellipsoidHit !== v.nadirAngle < v.diskAngle).length, 3)
assert.equal(samples[629].time - samples[626].time, 3000)
assert.equal(obs.timeText(samples[0].time), '23:01:59.490')
assert.equal(obs.timeText(samples.at(-1).time), '23:15:00.485')
// Independently use Three's vector rotation and explicit ±20° matrices
// instead of the UI's quaternion-to-basis code or exported MAG bases.
function quat(base, [w, x, y, z]) {
  return new Quaternion(x + base[1], y + base[2], z + base[3], w + base[0]).normalize()
}
const q0 = quat(table.scToMso, [0, 0, 0, 0])
const a0 = quat(table.appToSc, [0, 0, 0, 0])
const toDeg = 180 / Math.PI,
  t = 20 / toDeg,
  c = Math.cos(t),
  s = Math.sin(t)
for (const [i, v] of samples.entries()) {
  const tuple = table.rows[i]
  const q = quat(table.scToMso, tuple.slice(1, 5))
  const app = quat(table.appToSc, tuple.slice(8, 12))
  assert.equal(v.time, rows[i].mv.time)
  const measured = rows[i].mv.field
  const body = new Vector3(...measured).applyQuaternion(q.clone().invert())
  const { x, y, z } = body
  vector(v.field.sc, body.toArray())
  vector(v.field.py, [x, c * y + s * z, -s * y + c * z], 1e-8)
  vector(v.field.my, [-x, -c * y + s * z, s * y + c * z], 1e-8)
  const fixed = body.clone().applyQuaternion(q0)
  close(v.frozen, (Math.atan2(fixed.y, fixed.z) * toDeg + 360) % 360)
  close(v.shift, v.frozen - v.clock)
  close(v.drift, q0.angleTo(q) * toDeg, 0.000003)
  close(v.appDrift, a0.angleTo(app) * toDeg, 0.000003)
  close(
    v.marsSunAngle,
    new Vector3(0, 0, 1).applyQuaternion(q).angleTo(new Vector3(1, 0, 0)) * toDeg,
  )
  const r = new Vector3(...v.position)
  for (const [key, expected] of [
    ['IUVS_NADIR', v.nadirAngle],
    ['IUVS_LIMB', v.limbAngle],
  ]) {
    const ray = new Vector3(...table.spacecraft.boresightsSc[key])
      .applyQuaternion(a0.clone().invert())
      .applyQuaternion(app)
      .applyQuaternion(q)
    close(ray.angleTo(r.clone().negate()) * toDeg, expected, 2e-7)
    const crossTrack = r.clone().cross(ray).length()
    assert.equal(crossTrack < 3390, expected < v.diskAngle)
  }
  assert(v.deltaB > 0 && v.deltaB < 0.014)
  assert(v.geoError > 284 && v.geoError < 328)
  assert(v.ltError > 0 && v.ltError < 5)
  if (i) assert(v.altitude < samples[i - 1].altitude)
}
const ref = samples[355]
assert.deepEqual(ref.position, [1468.761, 1338.594, -3280.918])
close(ref.altitude, 445.82008, 0.00001)
close(ref.marsSunAngle, 15.54378249, 1e-7)
close(ref.sunAngle, 15.54414109, 1e-6)
close(ref.earthAngle, 0.001229078, 1e-7)
close(ref.txAngle, 0.01042576, 1e-7)
close(ref.lightTime, 1188.698844, 1e-6)
close(ref.nadirAngle, 76.686849, 1e-5)
close(ref.limbAngle, 15.503227, 1e-5)
assert.equal(
  samples.findIndex((v) => v.nadirAngle < v.diskAngle),
  626,
)
assert.equal(ref.drift, 0)
assert.equal(ref.appDrift, 0)
close(ref.shift, 0)
vector(ref.field.sc, [3.62754682, 24.76348472, 15.42831599], 1e-7)
vector(ref.field.py, [3.62754678, 28.54685869, 6.02826417], 1e-7)
vector(ref.field.my, [-3.62754678, -17.99326895, 22.96748533], 1e-7)
close(ref.deltaB, 0.00458)
close(ref.geoError, 303.92)
close(ref.ltError, 0.92)
const peak = samples.reduce(
  (k, p, i) => (Math.abs(p.shift) > Math.abs(samples[k].shift) ? i : k),
  0,
)
assert.equal(peak, 277)
close(samples[peak].drift, 0.00360031, 2e-8)
close(samples[peak].shift, -0.00267817, 2e-8)
close(samples[0].altitude, 754.454, 0.001)
close(samples.at(-1).altitude, 212.118, 0.001)
assert.equal(rows[492].tw.field, null)
close(samples[492].clock, 261.61732355, 2e-8)
assert.equal(obs.timeText(samples[492].time), '23:10:11.487')
for (const frame of ['mso', 'sc', 'py', 'my'])
  for (const index of [0, 277, 355, 492, 781]) {
    const state = {
      ...obs.readView(''),
      index,
      frame,
      corrected: true,
      pairing: 'row',
      reference: 'cf',
    }
    const url = obs.address(state, '#/research?view=momag&frame=my&from=maven')
    assert(url.includes('from=maven') && url.includes('frame=' + frame))
    assert.deepEqual(obs.readView(url), state)
    assert(!obs.address(obs.readView(''), url).includes('frame='))
  }
assert.deepEqual(obs.readView('#/research?view=momag&frame=bad'), obs.readView(''))
for (const mutate of [
  (d) => d.rows.pop(),
  (d) => d.rows[0][0]++,
  (d) => (d.rows[500][7] += 1e6),
  (d) => (d.rows[40][8] += 1e6),
  (d) => (d.rows[355][1] += 100),
  (d) => (d.rows[300][13] = 0),
  (d) => (d.spacecraft.localAxesSc.MAG_MY[0][0] = 3),
  (d) => (d.eventHash = 'wrong'),
  (d) => (d.summary.maxDriftDeg *= 2),
]) {
  const altered = structuredClone(table)
  mutate(altered)
  assert.throws(() => lib.flight(altered, rows))
}
console.log(
  'PASS MAVEN · 782 UTC matches, 4 bases, independently rotated vectors, fixed-attitude contrast, 2 position conventions, 20 URL states.',
)
