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
// Common mirror / projective check. Independently evaluate determinants
// with exact decimal pixel arithmetic and a 3D scalar triple product.
const proof = loadTypeScript('src/change3/fieldGeometry.ts')
const scenarios = [
  [true, false, 0.0799632983223, 0.0800148147397, 0.0793016399298, 0.0793055177724],
  [true, true, 0.0799375480717, 0.0800405823185, 0.0792997010538, 0.0793074567471],
  [false, false, 0.0799632983223, 0.0800148147397, 0.0793017231345, 0.0793056000522],
  [false, true, 0.0799375480717, 0.0800405823185, 0.079299784721, 0.0793075385643],
]
const samples = proof.compareGeometry(f)
assert.equal(samples.pairs.length, 10)
assert.deepEqual(
  samples.pairs.map((pair) => pair.id),
  ['12', '13', '14', '15', '23', '24', '25', '34', '35', '45'],
)
const pairDiff = [
  -0.964796, -2.382647, 2.264565, -2.190744, -3.726292, 4.196172, -0.123572, -0.186392,
  -4.578406, 4.659195,
]
for (const [i, p] of samples.pairs.entries()) close(p.delta, pairDiff[i], 1e-6)
close(samples.pairs[9].paper, 1852.84337, 1e-6)
close(samples.pairs[9].image, 1848.184174, 1e-6)
const ratio = ([a, b, c, d]) => (a * b) / (c * d)
const area = (points, [i, j, k]) => {
  const [a, b, c] = [points[i], points[j], points[k]]
  return Math.abs(Number((a[0] - b[0]) * (a[1] - c[1]) - (a[1] - b[1]) * (a[0] - c[0]))) / 1e6
}
const volume = (vectors, [i, j, k]) =>
  Math.abs(vectors[i].dot(vectors[j].clone().cross(vectors[k])))
const exact = f.points.map(({ input }) =>
  input.slice(0, 2).map((v) => BigInt(Math.round(v * 100)) * 10n),
)
const exactTerms = proof.triples.map((ids) => area(exact, ids))
assert.deepEqual(exactTerms, [56476.5939, 175796.7821, 255237.0538, 486300.9704])
close(samples.fromImage.value, ratio(exactTerms), 1e-14)
const checkBound = (bound, val) =>
  assert(bound.lo <= val && val <= bound.hi, [bound.lo, val, bound.hi].join(' '))
const bit = (mask, i, j) => (mask & (1 << ((i - 1) * 2 + j)) ? 1 : -1)
for (const [include, wide, lo, hi, a, b] of scenarios) {
  const test = proof.compareGeometry(f, include, wide)
  close(test.fromImage.lo, lo, 1e-12)
  close(test.fromImage.hi, hi, 1e-12)
  close(test.fromSky.lo, a, 1e-12)
  close(test.fromSky.hi, b, 1e-12)
  close(test.gap, lo - b, 1e-12)
  assert(test.gap > 0.00063)
  close(test.fromSky.value, include ? 0.07930357883463 : 0.07930366157689, 1e-12)
  const vel = new Vector3(...f.velocityKmS).divideScalar(299792.458)
  // All 1024 corners of each ten-coordinate rounding box. Perturbing
  // both domains together is unnecessary: the two bounds are independent.
  for (let mask = 0; mask < 1024; mask++) {
    const xy = exact.map((p, i) =>
      p.map((x, j) => (i ? x + BigInt(bit(mask, i, j) * (wide ? 10 : 5)) : x)),
    )
    const directions = f.points.map(({ input }, i) => {
      const w = unit(
        input[4] + bit(mask, i, 0) * (wide ? 1e-6 : 5e-7),
        input[5] + bit(mask, i, 1) * (wide ? 1e-6 : 5e-7),
      )
      if (!include) return w
      const rot = w.clone().cross(vel)
      return w.applyAxisAngle(rot.clone().normalize(), Math.asin(rot.length()))
    })
    const areas = proof.triples.map((ids) => area(xy, ids))
    const volumes = proof.triples.map((ids) => volume(directions, ids))
    for (let i = 0; i < 4; i++) {
      checkBound(test.imageTerms[i], areas[i])
      checkBound(test.skyTerms[i], volumes[i])
    }
    checkBound(test.fromImage, ratio(areas))
    checkBound(test.fromSky, ratio(volumes))
  }
}
// Positive controls. With a common independent matrix, re-scaling
// every ray or swapping both detector axes must preserve the ratio.
const matrix = new Matrix3().set(0.003, -0.0007, -1, 0.0002, 0.002, -1, 0.0001, 0.0002, 1)
assert(Math.abs(matrix.determinant()) > 1e-6)
const alternate = samples.pixels.map(([x, y], i) =>
  new Vector3(y, x, 1)
    .applyMatrix3(matrix)
    .normalize()
    .multiplyScalar(i + 1),
)
close(ratio(proof.triples.map((id) => volume(alternate, id))), samples.fromImage.value, 1e-13)
for (const key of ['direct', 'anchored']) {
  const manufactured = structuredClone(f)
  for (const p of manufactured.points) p.input.splice(4, 2, ...p[key])
  const projected = proof.compareGeometry(manufactured)
  assert(projected.pairs.every((p) => Math.abs(p.delta) < 3e-6))
  assert.equal(projected.gap, 0)
  close(projected.fromSky.value, samples.fromImage.value, 1e-8)
}
const unlinked = structuredClone(f)
unlinked.points[0].input = [0, 0, 0, 0, 0, 0]
for (const p of unlinked.points) {
  p.input[2] = 0
  p.input[3] = 0
}
unlinked.azPitchAs.fill(0)
const noCentre = proof.compareGeometry(unlinked)
assert.deepEqual(noCentre.pairs, samples.pairs)
assert.deepEqual(noCentre.fromSky, samples.fromSky)
assert.deepEqual(noCentre.fromImage, samples.fromImage)
assert.throws(() =>
  proof.imageDet(
    [
      [0, 0],
      [1, 1],
      [2, 2],
    ],
    [0, 1, 2],
    0.001,
  ),
)
assert.throws(() =>
  proof.rayDet(
    [
      [1, 0, 0],
      [0, 1, 0],
      [0, 1, 0],
    ],
    [0, 1, 2],
    0.001,
  ),
)

const defaultState = core.readState('')
assert.deepEqual(defaultState, {
  lab: 'field',
  point: 3,
  mode: 'direct',
  run: 14,
  set: 'B',
  exp: 10,
  span: 30,
  check: 'off',
  pair: '45',
  ab: 'on',
  round: 'half',
  tri: 1,
})
assert.deepEqual(
  core.readState('#/research?view=change3&pair=53&tri=1.5&ab=n&round=0&check=on'),
  defaultState,
)
for (const check of ['pairs', 'ratio'])
  for (const { id: pair } of samples.pairs) {
    const state = { ...defaultState, check, pair, ab: 'off', round: 'last', tri: 4 }
    const url = core.address(state)
    assert.deepEqual(core.readState(url), state)
    assert.equal(core.address(defaultState, url), '#/research?view=change3')
  }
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
  'Chang’e-3 LUT: DE421, 6 points × 3 solutions, 10 pairs, 4 cross-ratio bounds, Tycho-2, 15 runs × 2 spectra, drift and deep links passed.',
)
