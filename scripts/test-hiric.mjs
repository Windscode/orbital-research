import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { Vector3 } from 'three'
import { loadTypeScript } from './load-typescript.mjs'

const h = loadTypeScript('src/hiric/geometry.ts')
const bytes = readFileSync('public/data/hiric/geometry.json')
const sha = createHash('sha256').update(bytes).digest('hex')
assert.equal(sha, '3564349253e0cfc352871817eff1978da2c97a9078a0c67d09138790f8e34267')
assert.ok(bytes.length < 10000 && gzipSync(bytes).length < 4400)
const g = h.validate(JSON.parse(bytes))
const python = readFileSync('public/repro/hiric.py', 'utf8')
for (const item of [
  g.paper,
  g.article,
  ...g.calibration,
  g.solution.solved,
  g.solution.note,
  ...g.solution.arc,
]) {
  assert.ok(python.includes(item), item)
}
assert.equal(g.solution.observations, 117)
assert.equal(g.solution.record, 90004939)
assert.equal(g.solution.orbit, 'JPL#55')
const near = (x, y, d = 1e-7) =>
  assert.ok(Number.isFinite(x) && Math.abs(x - y) <= d, x + ' vs ' + y + ' (±' + d + ')')
const arrayNear = (a, b, d) => {
  assert.equal(a.length, b.length)
  a.forEach((x, i) => near(x, b[i], d))
}
const vec = (a) => new Vector3().fromArray(a)
const R = (180 * 3600) / Math.PI
const los = (ra, dec) => {
  const a = (ra * Math.PI) / 180,
    d = (dec * Math.PI) / 180
  return new Vector3(Math.cos(a) * Math.cos(d), Math.sin(a) * Math.cos(d), Math.sin(d))
}
const arc = (p, q) => 2 * R * Math.asin(p.clone().normalize().distanceTo(q.clone().normalize()) / 2)
const clone = (v) => JSON.parse(JSON.stringify(v))
for (const mutate of [
  (q) => (q.solution.orbit = 'JPL#56'),
  (q) => (q.epochs[0].positions[3][3] += 10),
  (q) => (q.epochs[0].positions[3][0] = -2550),
  (q) => (q.epochs[1].utcMinute += ':00'),
  (q) => (q.epochs[1].comet[1][0] = null),
  (q) => q.epochs[2].mars.pop(),
  (q) => (q.pixelArcsec = 9.4),
  (q) => q.epochs[2].bad05ms.pop(),
  (q) => q.settings.marsPrior.shift(),
  (q) => (q.settings.cometPrior[2] -= 1500),
  (q) => (q.settings.cometNow[0] += 1500),
  (q) => (q.settings.control.timeArcsec += 1),
]) {
  const changed = clone(g)
  mutate(changed)
  assert.throws(() => h.validate(changed))
}

// Independent solution. Use only positions and a Lagrange interpolant, including
// the derivative of Mars's orbit. Project -v onto the MSO equatorial plane
// to recover +Y without forming the implementation's angular momentum vector.
// Use Newton's method (not fixed point iteration) for the emission epoch.
function lagrange(table, first, t) {
  const p = new Vector3(),
    v = new Vector3(),
    u = (t - first) / 30
  for (let i = 0; i < table.length; i++) {
    let L = 1,
      D = 0
    for (let k = 0; k < table.length; k++) {
      if (i === k) continue
      D = (D * (u - k)) / (i - k) + L / (i - k)
      L *= (u - k) / (i - k)
    }
    p.addScaledVector(vec(table[i]), L)
    v.addScaledVector(vec(table[i]), D / 30)
  }
  return { p, v }
}
function independent(e, time, orbiter, marsFirst = -30, cometFirst = -150) {
  const { p, v } = lagrange(e.mars, marsFirst, time)
  if (orbiter) {
    const sun = lagrange(e.sun, -30, time)
    const x = sun.p.sub(p).normalize()
    const y = sun.v.sub(v).projectOnPlane(x).normalize()
    const z = x.clone().cross(y)
    const i = Math.min(Math.floor((time + 30) / 10), 8)
    const f = (time + 30) / 10 - i
    for (const [j, a] of [x, y, z].entries())
      p.addScaledVector(a, (1 - f) * e.positions[i][2 + j] + f * e.positions[i + 1][2 + j])
  }
  let s = time - 110
  for (let it = 0; it < 7; it++) {
    const target = lagrange(e.comet, cometFirst, s)
    const r = target.p.sub(p)
    const dist = r.length()
    const err = dist - (time - s) * 299792.458
    if (Math.abs(err) < 0.000001) return r
    s -= err / (299792.458 + r.dot(target.v) / dist)
  }
  assert.fail('No light time root')
}

// The earlier epoch was checked with NAIF naif0012.tls using str2et and UTC2ET.
// Recompute the optical difference by the independent position-only method.
{
  const a = h.settingsAudit(g)
  const e = g.epochs[2]
  const t = 69.18234419822693
  near(a.earlierSeconds, t, 1e-6)
  const padded = {
    ...e,
    mars: [...g.settings.marsPrior, ...e.mars],
    comet: [g.settings.cometPrior, ...e.comet],
  }
  const correct = independent(e, 0, false)
  const early = independent(padded, -t, false, -90, -180)
  const geometric = vec(g.settings.cometNow).sub(vec(e.mars[1]))
  const tilted = geometric.clone().applyAxisAngle(new Vector3(1, 0, 0), -84381.448 / R)
  near(a.time.arcsec, arc(correct, early), 0.00008)
  near(a.light.arcsec, arc(correct, geometric), 0.00008)
  near(a.plane.arcsec, arc(geometric, tilted), 0.000001)
  near(a.time.arcsec, 42.40852735, 0.000001)
  near(a.light.arcsec, 45.45496594, 0.000001)
  near(a.plane.arcsec / 3600, 18.901727726, 1e-8)
  arrayNear(a.vectors.time, [39.18647, -16.2143], 1e-5)
  arrayNear(a.vectors.light, [-39.55237, 22.40009], 1e-5)
  arrayNear(a.vectors.spacecraft, [-42.13578, -19.22048], 1e-5)
  for (const pair of [a.time, a.light, a.plane]) {
    near(pair.arcsec, arc(los(pair.correct.ra, pair.correct.dec), los(pair.wrong.ra, pair.wrong.dec)))
  }
}

const expected = [
  [
    '0930',
    86401,
    2.881,
    [-810, 190, -8593.606, -859.671, 11650.071],
    22.914408985,
    6.65526781,
    0.297255063,
    34527394,
    3838,
    0,
  ],
  [
    '1001',
    86400,
    2.638,
    [-621, 379, -10469.484, -97.067, 10963.002],
    4.169541864,
    8.214595909,
    0.366907106,
    31105285,
    632,
    5,
  ],
  [
    '1003',
    86400,
    3.43,
    [-347, 653, -5081.437, -1661.189, 11744.256],
    46.312534873,
    9.519344515,
    0.425202665,
    28963367,
    6502,
    2,
  ],
]
let maxArc = 0,
  maxKm = 0,
  links = 0
for (const [i, e] of g.epochs.entries()) {
  const [epoch, rows, grid, ms, parallax, shift, smear, distance, baseline, badIn30] = expected[i]
  assert.equal(h.epochs[i], epoch)
  assert.equal(e.rows, rows)
  assert.equal(e.bad05ms.filter((t) => t >= 0 && t < 30000).length, badIn30)
  assert.ok(e.bad05ms.every((t) => t >= -30000 && t < 60000))
  assert.ok(e.file.includes('MSO_01Hz_2025' + epoch + '_2C_'))
  assert.ok(python.includes(e.file) && python.includes(e.sha256))
  assert.deepEqual(e.positions[3], ms)
  assert.equal(e.maxGridErrorM, grid)
  assert.deepEqual(h.position(e, 0), ms.slice(2))
  assert.equal(h.stamp(e, 0), e.utcMinute + ':00.000Z')
  assert.deepEqual(
    [e.horizons.sunAU, e.horizons.marsAU, e.horizons.phase, e.horizons.plane].map((v, j) =>
      Number(v.toFixed(j < 2 ? 3 : 1)),
    ),
    e.paper,
  )
  assert.equal(e.utcMinute.slice(0, 10) < g.solution.arc[0], i < 2)
  const v = { ...h.defaultView, epoch }
  const a = h.observe(e, v)
  near(a.start.parallax, parallax)
  near(a.selected.sweep, shift)
  near(a.drift.total, [0.1859568601, 0.2079346186, 0.1973713154][i])
  near(a.drift.orbitOnly, [0.1873339767, 0.2085167607, 0.1946708549][i])
  const fixed = (t) => vec(a.start.mars.ray).sub(vec(h.observerAt(e, t).baseline))
  near(arc(fixed(0), fixed(30)), a.drift.orbitOnly)
  const axial = vec(a.start.mars.ray).normalize()
  const plane = (p) => vec(p).divideScalar(vec(p).dot(axial))
  const step = (id) => plane(a.end[id].ray).sub(plane(a.start[id].ray))
  near(R * step('spacecraft').distanceTo(step('mars')), a.drift.total, 1e-8)
  near(a.selected.single, smear)
  near(a.start.transverse, baseline, 0.5)
  near(a.ray.km, distance, 0.5)
  assert.ok(a.ray.km < a.start.mars.km)
  assert.ok(a.ray.delay > 95 && a.ray.delay < 116)
  assert.ok(a.selected.rate > 25 && a.selected.rate < 38)
  assert.ok(a.selected.sweep > a.selected.single)
  assert.ok(a.selected.single < 0.5)
  const d = arc(vec(a.start.mars.ray), los(e.horizons.ra, e.horizons.dec))
  near(d, e.control.marsCheckArcsec, 1e-8)
  near(a.start.mars.km - e.horizons.marsAU * 149597870.7, e.control.marsCheckKm, 1e-6)
  assert.ok(d < 0.000021)
  assert.ok(Math.abs(a.start.mars.km - e.horizons.marsAU * 149597870.7) < 0.003)
  const gridPlot = h.plot(e, a)
  const o = h.observerAt(e, 0)
  for (const axis of [o.x, o.y, o.z]) near(h.norm(axis), 1, 1e-12)
  assert.ok(o.z[2] > 0.88)
  arrayNear(vec(o.x).cross(vec(o.y)).toArray(), o.z, 1e-12)
  const m = vec(o.spacecraft).sub(vec(o.mars))
  arrayNear(
    [o.x, o.y, o.z].map((axis) => m.dot(vec(axis))),
    ms.slice(2),
    5e-8,
  )
  near(h.norm(a.start.mso), Math.hypot(a.start.transverse, a.start.radial), 1e-7)
  // Freeze the emission point at Mars's retarded epoch. The error is bounded
  // by how far the comet can move in the difference of the two light times.
  const frozen = Math.atan2(a.start.transverse, a.start.mars.km - a.start.radial) * R
  const speedLimit = Math.max(...e.comet.map((row) => Math.hypot(...row.slice(3)))) + 0.01
  const tol = R * Math.asin((speedLimit * Math.abs(a.start.mars.delay - a.ray.delay)) / a.ray.km)
  assert.ok(Math.abs(frozen - parallax) < tol && tol < 0.026)
  for (const id of ['spacecraft', 'mars']) {
    const official = e.control[id]
    near(a.start[id].ra, official.raDeg)
    near(a.start[id].dec, official.decDeg)
    near(a.start[id].delay, official.lightSeconds)
    near(a[id].sweep, official.sweep30)
    near(a[id].single, official.smear134)
    const later = h.at(e, 30)
    near(arc(vec(a.start[id].ray), vec(later[id].ray)) / 1.94, a[id].sweep)
    near(h.observe(e, { ...v, observer: id, offset: -30 }).selected.clock, official.time30)
  }
  for (let k = -30; k <= 60; k++) {
    const pair = h.at(e, k)
    for (const id of ['spacecraft', 'mars']) {
      const r = independent(e, k, id === 'spacecraft')
      const ref = vec(pair[id].ray)
      maxArc = Math.max(maxArc, arc(r, ref))
      maxKm = Math.max(maxKm, Math.abs(r.length() - ref.length()))
      const [x, y] = gridPlot.coords(pair, id)
      assert.ok(x >= 56.9 && x <= 543.1 && y >= 53.9 && y <= 288.1)
      const [x0, y0] = gridPlot.coords(h.at(e, Math.max(k - 1, -30)), id)
      if (k > -30) assert.ok(x > x0 && y < y0)
    }
  }
  for (let offset = -30; offset <= 30; offset++) {
    for (const observer of ['spacecraft', 'mars'])
      for (const span of [1.34, 2.53, 15, 29.99, 30]) {
        const view = { ...v, offset, span, observer }
        const reading = h.observe(e, view)
        near(reading.end.t - reading.start.t, span, 1e-10)
        near((reading.selected.rate * span) / 60, reading.selected.sweep * 1.94, 1e-9)
        assert.ok(reading.selected.sweep > 0.29 && reading.selected.sweep < 10)
        assert.ok(reading.drift.lengthDifference <= reading.drift.total)
        assert.ok(reading.drift.total <= 0.22 && reading.drift.north > 0)
        const hash = h.address(view, '#/research?view=hiric&read=sample')
        assert.ok(hash.includes('read=sample'))
        assert.deepEqual(h.readAddress(hash), view)
        links++
      }
  }
  for (const span of [1.34, 15, 30]) {
    const csv = h
      .csv(e, { ...v, offset: 30, span })
      .trimEnd()
      .split('\r\n')
      .map((line) => line.split(','))
    assert.equal(csv.length, 1 + (1 + Math.ceil(span)) * 2)
    assert.ok(csv.every((r) => r.length === 16))
    assert.ok(csv.slice(1).every((r) => r.every((cell) => cell && !/NaN|Infinity|undefined/.test(cell))))
    assert.equal(csv[1][0], h.stamp(e, 30))
    assert.equal(csv.at(-1)[0], h.stamp(e, 30 + span))
    const result = h.observe(e, { ...v, offset: 30, span })
    const shift = csv[0].indexOf('shift_px_1p94arcsec')
    near(+csv.at(-2)[shift], result.spacecraft.sweep, 1e-6)
    near(+csv.at(-1)[shift], result.mars.sweep, 1e-6)
  }
  for (const t of [-30.01, 60.01, Infinity, NaN]) assert.throws(() => h.at(e, t))
}
assert.deepEqual(
  h.readAddress('#/research?view=hiric&epoch=1103&span=NaN&offset=-3.5&observer=earth'),
  h.defaultView,
)
assert.deepEqual(h.readAddress('#/research?view=hiric&epoch=1001&observer=mars&span=0.3&offset=-64'), {
  epoch: '1001',
  span: 1.34,
  offset: -30,
  observer: 'mars',
})
assert.equal(h.address(h.defaultView), '#/research?view=hiric')
assert.equal(h.readAddress('#/research?view=hiric&offset=999&span=200').span, 30)
assert.equal(h.readAddress('#/research?view=hiric&offset=999&span=200').offset, 30)
const project = h.tangent([1, 0, 0])
arrayNear(project([1, 0, 0]), [0, 0])
arrayNear(project([1, 1 / R, 0]), [1, 0])
arrayNear(project([1, 0, 1 / R]), [0, 1])
assert.throws(() => project([-1, 0, 0]))
near(h.separation([1, 0, 0], [1, 1e-11, 0]), R * 1e-11, 1e-14)
assert.ok(maxArc < 0.0002 && maxKm < 0.02, JSON.stringify({ maxArc, maxKm }))
console.log(
  JSON.stringify({
    epochs: 3,
    links,
    independentSightlines: 546,
    maxArcsec: maxArc,
    maxRangeKm: maxKm,
    bytes: bytes.length,
  }),
)
