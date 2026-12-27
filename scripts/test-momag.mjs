import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { loadTypeScript } from './load-typescript.mjs'
const lib = loadTypeScript('src/momag/observations.ts')
const exact = (x, y, d = 1e-9) =>
  assert.ok(Number.isFinite(x) && Math.abs(x - y) < d, x + ' != ' + y)
const raw = readFileSync('public' + lib.jsonPath)
assert.equal(createHash('sha256').update(raw).digest('hex'), lib.eventHash)
assert(raw.length < 80_000 && gzipSync(raw).length < 32_000)
const input = JSON.parse(raw)
const { measurements: rows, archive } = lib.decode(input)
assert.equal(rows.length, 782)
assert.equal(new Date(archive.epochMs).toISOString(), '2021-12-23T23:07:45.000Z')
assert.equal(archive.crustalLimitMs, 165000)
assert.equal(archive.source.license, 'https://creativecommons.org/licenses/by/4.0/')
assert.equal(archive.source.doi, '10.1038/s41467-026-76861-1')
assert.equal(archive.source.bytes, 1070950)
assert.equal(
  archive.source.sha256,
  '6be961e9edede985976cdfbe0a2a76344c4eff987a3a6dea58d58f2a6f4242da',
)
for (const k of ['1a', '1b', '1c', '1h', '2a', '2b', '2c', '2d', '2e']) {
  assert.match(archive.source.csvSha256[k], /^[a-f0-9]{64}$/)
}
const script = readFileSync('public/repro/momag.py', 'utf8')
for (const v of [archive.source.archive, archive.source.sha256, ...archive.source.methods])
  assert(script.includes(v))
assert.equal(archive.checks.overlapRowsEach, 781)
const orders = archive.checks.axisTestRmsDeg_direct_crossed
assert.equal(Object.keys(orders).length, 8)
assert.equal(orders['+1Y,+1Z'][1], 0)
assert(Object.values(orders).every((v) => v[0] > 30))
assert.equal(Object.values(orders).filter((v) => v[1] === 0).length, 1)
for (const [v, expected] of [
  [null, null],
  [[17, 0, 0], null],
  [[1, 0, 2], 0],
  [[-5, 1, 0], 90],
  [[0, 0, -1], 180],
  [[0, -1, 0], 270],
]) {
  assert.equal(lib.clockAngle(v), expected)
}
assert.equal(lib.wrap(-359), 1)
assert.equal(lib.wrap(359), -1)
exact(lib.propagation, 11.378048780487807)
assert.equal(lib.timeText(lib.limit), '23:10:30.000')
const gapRows = rows.flatMap((r, i) => (r.tw.field === null ? [i + 1] : []))
assert.deepEqual(gapRows, [132, 133, 159, 160, 161, 491, 492, 493, 522, 523, 524])
assert.equal(lib.closest(rows, -999999999), 0)
assert.equal(lib.closest(rows, 999999999), 781)
assert.equal(lib.closest(rows, (rows[1].mv.time + rows[2].mv.time) / 2), 1)
const near = lib.series(rows, 'utc', 'empirical')
const same = lib.series(rows, 'row', 'empirical')
assert.equal(lib.agreement(near, rows).n, 771)
assert(lib.agreement(near, rows).max < 0.50001e-6)
assert.equal(lib.agreement(same, rows).n, 767)
exact(lib.agreement(same, rows).rms, 3.0984724603, 1e-8)
exact(lib.agreement(same, rows).max, 28.89413613, 1e-7)
for (let i = 0; i < rows.length; i++) {
  const n = near[i],
    m = same[i]
  assert.equal(m.twIndex, i)
  assert.equal(n.twIndex, Math.max(0, i - 1))
  assert(m.offset >= 1389 && m.offset <= 1394)
  if (!i) assert.equal(n.offset, 1389)
  else assert(n.offset >= 389 && n.offset <= 394)
  assert.equal(n.time, rows[i].mv.time)
  assert.equal(n.reference, m.reference)
  assert.equal(n.tw.time - n.time, n.offset)
  assert(rows.every((x) => Math.abs(x.tw.time - n.time) >= Math.abs(n.offset)))
  if (!n.tw.field) {
    assert.equal(n.mse, null)
    assert.equal(n.residual, null)
    assert.equal(rows[i].published, null)
    continue
  }
  // Independent transform: +Z_MSE parallel to X cross Btw, +Y_MSE
  // completes the triad. Project MAVEN, without subtracting clock angles.
  const [, y, z] = n.tw.field,
    [, v, w] = n.mv.field
  const p = Math.hypot(y, z)
  const mse = (Math.atan2((y * v + z * w) / p, (y * w - z * v) / p) * 180) / Math.PI
  exact(n.mse, mse, 2e-10)
  exact(n.mse, rows[i].published, 0.50001e-6)
  exact(n.residual, n.mse - n.reference, 1e-10)
}
assert.equal(lib.timeText(near[355].time), '23:07:54.488')
assert.equal(lib.timeText(near[355].tw.time), '23:07:54.879')
assert.deepEqual(near[355].tw.field, [-0.382, -2.722, -2.969])
exact(near[355].tw.angle, 222.51481613240088)
exact(near[355].mv.angle, 282.35217009876976)
exact(near[355].mse, 149.83735396636888)
exact(near[355].residual, 44.28996596636887)
exact(same[355].residual, 35.88268095617286)
assert.equal(near[492].mse, null)
assert.equal(same[490].mse, null)
assert.notEqual(near[490].mse, null)
assert.equal(same[493].reference, null)
assert.notEqual(same[493].mse, null)
assert.equal(same[493].residual, null)
for (const [pair, model, bracket] of [
  ['utc', 'empirical', [243486, 244487]],
  ['utc', 'nocf', [246486, 247487]],
  ['utc', 'cf', null],
  ['row', 'empirical', [209487, 210487]],
  ['row', 'nocf', [245486, 246486]],
  ['row', 'cf', null],
]) {
  const trace = lib.series(rows, pair, model)
  const crossing = lib.firstFalling(trace)
  if (!bracket) {
    assert.equal(crossing, null)
    continue
  }
  assert.deepEqual([crossing.t0, crossing.t1], bracket)
  assert(crossing.a > 0 && crossing.b < 0)
  if (pair === 'utc') {
    const rawDelay = Math.round(crossing.t1 / 1000)
    assert.equal(rawDelay, model === 'empirical' ? 244 : 247)
    assert.equal(rawDelay + Math.round(lib.propagation), model === 'empirical' ? 255 : 258)
  }
}
for (const test of [
  [
    [-1000, 1],
    [0, -1],
  ],
  [
    [0, -1],
    [1000, 1],
  ],
  [
    [0, 1],
    [1000, null],
    [2000, -1],
  ],
  [
    [0, 1],
    [2000, -1],
  ],
  [
    [0, 179],
    [1000, -179],
  ],
  [
    [0, 4],
    [0, -4],
  ],
])
  assert.equal(lib.firstFalling(test.map(([time, residual]) => ({ time, residual }))), null)
assert.equal(
  lib.firstFalling([
    { time: 0, residual: 4 },
    { time: 1000, residual: 0 },
  ]).after,
  1,
)
for (const reference of ['cf', 'nocf', 'empirical'])
  for (const index of [0, 1, 355, 490, 781])
    for (const pairing of ['utc', 'row'])
      for (const corrected of [true, false]) {
        const state = { reference, index, pairing, corrected }
        const path = lib.address(
          state,
          '#/research?view=momag&row=7&ref=cf&pair=row&corr=1&from=mag',
        )
        assert(path.includes('from=mag'))
        assert.deepEqual(lib.readView(path), state)
      }
assert.equal(lib.readView('#/research?view=momag&row=0').index, 0)
assert.equal(lib.readView('#/research?view=momag&row=999').index, 781)
assert.deepEqual(
  lib.readView('#/research?view=momag&row=1e20&pair=0&ref=unknown&corr=2'),
  lib.readView(''),
)
for (const modify of [
  (d) => d.rows.pop(),
  (d) => d.rows[1][0]++,
  (d) => (d.rows[1][4] += 3),
  (d) => (d.rows[0][1] = null),
  (d) => (d.rows[2][3] = NaN),
  (d) => (d.rows[10][6] += 1),
  (d) => (d.rows[35][8] += 2),
  (d) => d.epochMs++,
  (d) => (d.source.archive = 'data:bad'),
  (d) => (d.source.sha256 = null),
]) {
  const copy = structuredClone(input)
  modify(copy)
  assert.throws(() => lib.decode(copy))
}
console.log(
  'PASS MOMAG/MAVEN · 782+782 samples, 771 MSE angles, 4 gap groups, dual alignment, 3 references, 165 s lower bound, crossing and propagation checks, 60 URL states',
)
