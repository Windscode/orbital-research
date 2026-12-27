import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { loadTypeScript } from './load-typescript.mjs'

const A = loadTypeScript('src/junocam/archive.ts')
const G = loadTypeScript('src/junocam/geometry.ts')
const V = loadTypeScript('src/junocam/view.ts')
const P = loadTypeScript('src/junocam/paint.ts')
const bytes = readFileSync('public/data/junocam/scan.bin')
const header = readFileSync('public/data/junocam/index.json')
const sha = (data) => createHash('sha256').update(data).digest('hex')
const index = JSON.parse(header.toString('utf8'))
const input = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
const a = A.decode(index, input)
const near = (actual, expected, eps = 1e-7) =>
  assert(Math.abs(actual - expected) < eps, actual + ' vs ' + expected)
const dot = (p, q) => p.reduce((s, x, j) => s + x * q[j], 0)
const size = (p) => Math.sqrt(dot(p, p))
const times = a.times,
  poses = times.poses
assert.equal(sha(bytes), '3ba7651e3d6b9bbf8b29c2a7705ce81579ed85780d251a91d56ea1f8fa4ba551')
assert.equal(sha(bytes), a.sha256)
assert.equal(sha(header), 'f4fc88657a3d24d8addb136e6e70606b70e13fda9dcecee0b15b772c80fe1d0c')
assert.equal(a.inputs.length, 11)
assert.equal(
  a.inputs.reduce((sum, s) => sum + s.bytes, 0),
  66705883,
)
const script = readFileSync('public/repro/junocam_spin.py', 'utf8')
for (const item of a.inputs) {
  const url = new URL(item.url)
  assert(['naif.jpl.nasa.gov', 'planetarydata.jpl.nasa.gov'].includes(url.hostname))
  assert(url.protocol === 'https:' && url.pathname.endsWith('/' + item.name))
  assert(script.includes(item.name) && script.includes(item.sha256))
}
assert.deepEqual(
  a.inputs.slice(0, 4).map((s) => s.bytes),
  [2493, 17719296, 2503, 35438592],
)
assert.equal(bytes.length, 1131886)
assert.equal(A.scanBytes, 28 * 3 * 32 * 402)
assert.equal(a.scan.byteLength, A.scanBytes)
assert.throws(() => A.decode(index, input.slice(0, -1)))
assert.throws(() => A.decode({ ...index, product: 'JNCE_2021158_34C00001_V01' }, input))
const damaged = input.slice(0)
new DataView(damaged).setUint16(A.scanBytes + 3, 0, true)
assert.throws(() => A.decode(index, damaged))
assert.deepEqual(a.camera.cy, [158.48, 3.48, -151.52])
near(a.camera.focalMm, 10.95637)
near(a.camera.pixelMm, 0.0074)
near(a.camera.k1, -5.9624209455667325e-8, 1e-14)
near(a.camera.k2, 2.7381910042256151e-14, 1e-22)
assert.equal(a.camera.bias, 0.06188)
assert.equal(a.camera.intervalBias, 0.001)
assert.equal(a.camera.cx, 814.21)
assert.equal(a.created, '2021-08-31T18:30:37')
assert.equal(times.start, '2021-06-07T16:59:21.738')
assert.equal(times.stop, '2021-06-07T16:59:32.126')
near((Date.parse(times.stop + 'Z') - Date.parse(times.start + 'Z')) / 1000, 28 * 0.371)
assert.equal(times.clock, '5/0676357527.034')
near(times.tickDiffMs, 0.361919)
near(times.midAltitude - times.altitude, 0.391196)
near(times.exposureMs, 3.2)
near(times.radius, 2631.2)
for (const [mode, bias, step] of [
  ['label', 0, 0.371],
  ['bias', 0.06188, 0.371],
  ['ik', 0.06188, 0.372],
  ['early', 0.04188, 0.372],
  ['late', 0.08188, 0.372],
]) {
  for (const [i, p] of poses[mode].entries()) {
    near(p.dt, bias + step * i)
    near(size(p.centre), 299792.458 * p.light, 3e-7)
    near(size(p.sun), 1, 1e-10)
    near(p.rpm, 1.9943, 0.0001)
    const arr = [0, 1, 2].map((j) => p.toBody.slice(j * 3, j * 3 + 3))
    for (let y = 0; y < 3; y++)
      for (let x = 0; x < 3; x++) near(dot(arr[y], arr[x]), x === y ? 1 : 0, 1e-11)
    const [x, y, z] = arr
    near(
      dot(x, [y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]]),
      1,
      1e-11,
    )
  }
}
near(poses.ik[8].dt, 3.03788)
assert.equal(poses.ik[8].utc, '2021-06-07T16:59:24.77588')
near(poses.ik[8].rpm, 1.994297192)
near(poses.ik[27].dt - poses.label[27].dt, 0.08888)
near(poses.ik[27].dt, 10.10588)

// Independent Appendix C breakpoints, then train only on 1-based odd readouts.
let all = 0,
  checks = 0
for (let c = 0; c < 256; c++) {
  const expanded =
    c <= 23
      ? c
      : c <= 43
        ? 2 * c - 23
        : c <= 89
          ? 4 * c - 109
          : c <= 184
            ? 8 * c - 465
            : c <= 209
              ? 16 * c - 1937
              : 32 * c - 5281
  assert.equal(A.linear(c), expanded)
}
assert.equal(A.linear(255), 2879)
for (const b of A.bands) {
  const c = a.channels[b]
  let lo = 0,
    hi = Infinity
  for (const [code, d, train] of c.pairs) {
    if (train && code) {
      const l = A.linear(code)
      lo = Math.max(lo, d / l)
      hi = Math.min(hi, (d + 1) / l)
    }
  }
  assert(lo < hi)
  near(lo, c.lo, 1e-11)
  near(hi, c.hi, 1e-11)
  assert.equal(c.pairs.length, [96, 146, 171][b])
  assert.equal(a.rdr[b][60], [1313, 606, 494][b])
  const n = c.pairs.reduce((n, r) => n + r[3], 0)
  assert.equal(n, 2953216)
  for (const [code, d, train, test] of c.pairs) {
    assert.equal(Math.floor(((lo + hi) / 2) * A.linear(code)), d)
    assert.equal(a.rdr[b][code], d)
    checks += test
    all += train + test
  }
  for (let i = 0; i < 28; i++) {
    const base = i * A.frameStride + b * A.bandStride
    for (let k = base; k < base + A.bandStride; k++) assert(a.rdr[b][a.scan[k]] >= 0)
    const first = A.sample(a, base),
      last = A.sample(a, base + A.bandStride - 1)
    assert.deepEqual(
      [first.i, first.b, first.x, first.y, first.row],
      [i, b, 25, 3, i * 384 + b * 128 + 3],
    )
    assert.deepEqual([last.x, last.y, last.row], [1629, 127, i * 384 + b * 128 + 127])
  }
}
assert.equal(checks, 8859648)
assert.equal(all, 17719296)
assert.equal(A.sample(a, -1), null)

// Verify full-rate strips against the overlapping 1:4 sample grid.
const counts = Array(28).fill(0)
for (const s of a.strips) {
  counts[s.i]++
  const z = s.codes
  const sky = z.slice(0, 15).reduce((x, y) => x + y, 0) / 15
  const bright = z.slice(-15).sort()[7]
  assert(sky <= 16 && bright >= 40)
  for (let j = 0; j < 65; j++) {
    const x = s.seed + j - 32
    if (x >= 25 && x % 4 === 1) {
      assert.equal(a.scan[A.offset(s.i, s.b, x, s.y)], z[j])
    }
  }
  for (const linear of [true, false]) {
    const u = [30, 50, 70].map((t) => G.crossing(s, t, linear).x)
    assert(u.every((x) => Number.isFinite(x) && x >= s.seed - 32 && x <= s.seed + 32))
    assert(u[0] <= u[1] && u[1] <= u[2])
  }
}
assert.deepEqual(counts, [
  22,
  33,
  47,
  48,
  48,
  48,
  48,
  48,
  48,
  48,
  48,
  48,
  48,
  48,
  44,
  32,
  19,
  8,
  ...Array(10).fill(0),
])
assert.deepEqual(
  A.bands.map((b) => a.strips.filter((s) => s.b === b).length),
  [248, 249, 236],
)
const row = a.strips.find((s) => s.i === 8 && s.b === 1 && s.y === 67)
assert.equal(row.seed, 710)
near(G.crossing(row, 50).x, 710.0935897435897)
near(G.crossing(row, 50, true).x, 710.3129487179488)
for (const b of A.bands) {
  for (const x of [23, 137, 690, 830, 1529, 1630])
    for (const y of [0, 25, 63, 92, 127]) {
      const ray = G.ray(a.camera, b, x, y)
      near(size(ray), 1)
      const p = G.project(a.camera, b, ray)
      near(x, p.x, 1e-6)
      near(y, p.y, 1e-6)
    }
}
assert.equal(G.project(a.camera, 1, [0, 0, -1]), null)
const expected = [15.2037325, 6.7657521, 5.588713, 7.4321208, 5.6474112]
A.timings.forEach((mode, j) => {
  const data = G.metrics(a, mode)
  near(data.rms, expected[j])
  near(data.rms, a.expected[mode])
  assert(data.frames.slice(18).every((x) => x === null))
  // Separate check using acos rather than the cross product.
  const err = a.strips.map((s, k) => {
    const v = G.ray(a.camera, s.b, G.crossing(s, 50).x, s.y)
    const p = poses[mode][s.i].centre
    const e =
      (Math.acos(dot(v, p) / size(p)) - Math.asin(2631.2 / size(p))) * (10.95637 / 0.0074)
    near(data.residuals[k], e, 1e-9)
    return e * e
  })
  near(Math.sqrt(err.reduce((a, b) => a + b) / err.length), data.rms, 1e-9)
})
near(G.metrics(a, 'ik', 30).rms, 5.29447808)
near(G.metrics(a, 'ik', 70).rms, 5.85219953)
near(G.metrics(a, 'ik', 50, true).rms, 5.77065982)

// Centre-time sphere approximation vs independent NAIF SINCPT surface intercepts.
const light = G.lightTimeCheck(a)
assert.equal(light.n, 712)
near(light.median, 1.256145878)
near(light.max, 12.982216118)
light.controls.forEach((x, i) =>
  near(x, [0.01282006, 0.01324276, 0.01263377, 0.46020041, 1.15060342][i]),
)
for (const q of a.sincpt.points) if (q) near(size(q), 2631.2, 1e-6)
const map = G.mosaic(a, 'ik'),
  ref = map.ref
assert.equal(map.coverage, 78189)
const j = 224 * G.side + 110
const samples = map.pick.map((b) => A.sample(a, b[j]))
assert.deepEqual(
  samples.map((h) => [h.i, h.x, h.y, h.code, h.raw, h.rdr]),
  [
    [9, 1033, 95, 61, 135, 1353],
    [8, 1033, 55, 105, 375, 1734],
    [7, 1029, 15, 119, 487, 1837],
  ],
)
near(poses.ik[samples[0].i].dt - poses.ik[samples[2].i].dt, 0.744)
const xy = G.coordinates(ref, 110, 224)
near(xy.lat, 19.798544076)
near(xy.lon, 11.73330577)
assert.equal(G.coordinates(ref, 0, 0), null)
for (let v = 8; v < 448; v += 17)
  for (let u = 4; u < 448; u += 17) {
    const q = G.surface(ref, u, v)
    if (!q) continue
    near(size(q), 2631.2)
    assert.deepEqual(G.display(ref, q), { u, v })
  }
assert(map.pick.every((b) => b[224 * 448 + 300] === -1))
const show = P.picture(a, map, V.defaults)
assert.equal(show.selected, 18554)
assert.equal(show.out.length, 448 * 448 * 4)
assert.notDeepEqual(P.picture(a, map, { ...V.defaults, raw: true }).out, show.out)
assert.equal(P.picture(a, map, { ...V.defaults, i: 27 }).selected, 0)
assert.equal(P.stripe(a, 8, 1).length, 402 * 32 * 4)
const alt = G.mosaic(a, 'label')
assert.equal(alt.coverage, 78614)
assert.deepEqual(
  alt.pick.map((x) => A.sample(a, x[j]).y),
  [115, 75, 35],
)
const hash = '#/research?view=junocam'
assert.equal(V.scanAddress(V.defaults), hash)
assert.deepEqual(V.readScan(hash), V.defaults)
for (const mode of A.timings)
  for (const b of A.bands) {
    const v = { i: 27, b, mode, level: 69, linear: true, u: 0, v: 447, mark: false, raw: true }
    const link = V.scanAddress(v, hash + '&model=juno&part=junocam')
    assert(link.includes('part=junocam'))
    assert.deepEqual(V.readScan(link), v)
  }
assert.deepEqual(
  V.readScan(hash + '&band=Q&clock=bad&frame=NaN&level=1.7&u=Infinity&v=1e5'),
  V.defaults,
)
assert.deepEqual(V.readScan(hash + '&frame=888&u=-1&v=888&level=888'), {
  ...V.defaults,
  i: 27,
  u: 0,
  v: 447,
  level: 70,
})
console.log(
  'JunoCam passed · 28 × BGR, 733 limb profiles, 712 paired surface intercepts, ' +
    checks +
    ' held-out RDR samples, ' +
    map.coverage +
    ' three-band map pixels.',
)
