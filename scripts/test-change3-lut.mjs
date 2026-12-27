import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { Matrix3, Vector3 } from 'three'
import { loadTypeScript } from './load-typescript.mjs'

const core = loadTypeScript('src/change3/optics.ts')
const bytes = readFileSync('public' + core.dataPath)
const hash = createHash('sha256').update(bytes).digest('hex')
assert.equal(hash, core.tableDigest)
assert.equal(hash, '289c5370443ad4bdf11082fd354779c28c3cbb700f596eb450d9f765638501e6')
assert(bytes.length < 7100 && gzipSync(bytes).length < 3100)
const data = core.decode(JSON.parse(bytes)),
  { field: f, calibration: c } = data
const close = (x, y, tol = 1e-7) => assert(Math.abs(x - y) < tol, x + ' differs from ' + y)
const source = readFileSync('public/repro/change3_lut.py', 'utf8')
assert.equal(source.match(/"[a-f0-9]{64}"/g)?.length, 8)
assert(source.includes('I/259/tyc2'))
assert.equal(f.frame, 'MOON_ME_DE421')
assert.equal(f.utc, '2013-12-18T11:50:52Z')
assert.deepEqual(f.azPitchAs, [-82098, 95404])
assert.equal(f.catalogueSize, 96)
const m = new Matrix3().set(...f.meToLut.flat())
const r = new Matrix3().set(...f.j2000ToMe.flat())
close(r.determinant(), 1, 1e-13)
close(m.determinant(), 1.0091002953288821, 1e-13)
const rad = Math.PI / 180,
  asc = 3600 / rad
// Independent direction: transform the solved sky coordinate forward
// through the matrix, moving mirror and six plate parameters. This tests
// orientation, complement, y direction and the sign of aberration.
const unit = (ra, dec) =>
  new Vector3(
    Math.cos(dec * rad) * Math.cos(ra * rad),
    Math.cos(dec * rad) * Math.sin(ra * rad),
    Math.sin(dec * rad),
  )
function pixel(sky, anchor) {
  const v = unit(...sky)
  const velocity = new Vector3(...f.velocityKmS).divideScalar(299792.458)
  const turn = v.clone().cross(velocity)
  const app = v.applyAxisAngle(turn.clone().normalize(), Math.asin(turn.length()))
  const incoming = app.applyMatrix3(r).applyMatrix3(m).normalize().negate()
  const n = unit(
    (-82098 + (anchor ? 19.5694349 : 0)) / 3600,
    90 - (95404 + (anchor ? 245.0028706 : 0)) / 3600,
  )
  const reflected = incoming.reflect(n)
  const standard = new Vector3(reflected.x / reflected.z, reflected.y / reflected.z, 1)
  return f.plate.map((row) => standard.dot(new Vector3(...row)) / 13e-6)
}
const reference = {
  direct: [485.395158, 485.030221, 485.048775, 484.348233, 484.549605, 485.512305],
  paper: [649.026218, 648.198804, 649.349128, 645.520012, 645.609518, 649.181701],
  anchor: [0, 0.421456, 0.347562, 0.995289, 0.863798, 0.311769],
}
for (const key of Object.keys(reference)) {
  const rows = core.fieldPoints(f, key)
  for (const [i, v] of rows.entries()) {
    close(v.difference, reference[key][i], 1e-6)
    assert(v.publishedGap > 1129 && v.publishedGap < 1135)
    if (key !== 'paper') {
      const [row, col] = pixel(v.result, key === 'anchor')
      close(row, v.row, 2e-6)
      close(col, v.column, 2e-6)
    }
    const [x, y] = core.plot(v.ref, v.result)
    close(Math.atan(Math.hypot(x, y) * rad) * asc, v.difference, 1e-8)
    assert(i === 0 ? v.near.gap > 100 : v.near.gap < 0.08 && v.near.gap < v.near.before)
  }
}
assert.deepEqual(
  f.points.map((p) => p.near.tyc.split('-')[1]),
  ['1000', '1889', '1890', '975', '287', '1835'],
)
close(core.distance([359.99, 0], [0.01, 0]), 72)
close(core.distance([0, 90], [270, 90]), 0)
for (const anchor of [true, false]) {
  const [a, p] = core.mirrorAngles(f, anchor)
  close(a, -82098 + (anchor ? f.deltaMirrorAs[0] : 0))
  close(p, 95404 + (anchor ? f.deltaMirrorAs[1] : 0))
}
for (const [key, mean, sd] of [
  ['A', 17.542, 0.087276245],
  ['B', 17.52, 0.06611678],
]) {
  const v = core.calibrate(c, key)
  close(v.mean, mean)
  close(v.sd, sd)
  assert.equal(v.rows.length, 15)
  assert.equal(new Set(v.rows.map((r) => r.star.hd)).size, 7)
  for (const row of v.rows) {
    close(row.zp, row.zero[key === 'B' ? 1 : 0])
    if (key === 'B') assert(Math.abs(25 - row.reducedB - row.zp) < 0.0100001)
    assert(row.day[1] - row.day[0] < 0.00914)
    assert(row.single.at(-1) < 0.5 && row.group[4] > 49 && row.group[4] < 84)
  }
  assert.equal(v.rows[6].scatter, 0.3)
  assert.equal(v.rows[13].star.hd, 188665)
  assert.equal(v.rows[13].date, '2013-12-23')
  close(v.rows[13].zp, key === 'A' ? 17.62 : 17.55)
}
close(core.driftExample(0).leak, 1)
for (const row of c.runs) {
  const leakage = row.group.map((x) => core.driftExample(x).leak)
  assert(leakage[0] > 0.12 && leakage[4] < 1e-60)
  for (let j = 1; j < leakage.length; j++) assert(leakage[j] < leakage[j - 1])
}
const defaultState = core.readState('')
assert.deepEqual(defaultState, {
  lab: 'field',
  point: 3,
  mode: 'direct',
  run: 14,
  set: 'B',
  exp: 10,
  span: 30,
})
assert.deepEqual(
  core.readState('#/research?view=change3&point=7&run=-3&mode=x&span=0&exp=3'),
  defaultState,
)
for (const point of [0, 1, 2, 3, 4, 5])
  for (const mode of ['paper', 'anchor', 'direct'])
    for (const lab of ['field', 'light']) {
      const state = { ...defaultState, point, mode, lab, run: 7, exp: 2, span: 10, set: 'A' }
      const hash = core.address(state, '#/research?view=change3&other=1')
      assert(hash.includes('other=1'))
      assert.deepEqual(core.readState(hash), state)
      assert.equal(core.address(defaultState, hash), '#/research?view=change3&other=1')
    }
for (const damage of [
  (d) => d.field.points.reverse(),
  (d) => (d.field.points[1].direct[0] += 0.01),
  (d) => (d.field.meToLut[1][2] *= -1),
  (d) => d.field.velocityKmS.fill(0),
  (d) => d.calibration.stars[2].expected.reverse(),
  (d) => d.calibration.runs[0].single.reverse(),
  (d) => d.calibration.minutes.pop(),
  (d) => d.calibration.runs[1].m25++,
]) {
  const copy = structuredClone(data)
  damage(copy)
  assert.throws(() => core.decode(copy))
}
console.log(
  'Chang’e-3 LUT: DE421, 6 field points × 3 solutions, Tycho-2, 15 runs × 2 spectra, drift and deep links passed.',
)
