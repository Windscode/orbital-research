import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { loadTypeScript } from './load-typescript.mjs'

const { analyzePolar, polarResponse, polarDuration } = loadTypeScript('src/polar/burst.ts')
const raw = fs.readFileSync('public/data/polar/grb170207a.json')
const code = fs.readFileSync('public/repro/polar_burst.py', 'utf8')
const jsonHash = '6a1008de2965e5fbec842797f027d7897b9b89fde2ba239a2150c3a5a2727878'
const data = JSON.parse(raw)
const run = options => analyzePolar(data, options)
const near = (actual, expected, tol = 1e-7) =>
  assert.ok(Math.abs(actual - expected) < tol, actual + ' vs ' + expected)
const sum = (rows, key) => rows.reduce((s, r) => s + r[key], 0)

// No raw event files, no implicit download in this test or in the offline check.
assert.deepEqual(fs.readdirSync('public/data/polar'), ['grb170207a.json'])
assert.equal(createHash('sha256').update(raw).digest('hex'), jsonHash)
assert.ok(raw.length < 350000 && gzipSync(raw).length < 80000)
assert.ok(code.includes(jsonHash) && code.includes('--check') && code.includes('--download'))
assert.equal(data.burst, 'GRB 170207A')
assert.equal(data.epoch, '2017-02-07T21:45:03.670Z')
assert.equal(data.unix, Date.parse(data.epoch) / 1000)
near(Date.parse('2017-02-07T21:45:04Z') / 1000 - data.unix, 0.33, 1e-6)
assert.equal(data.paper, 'https://doi.org/10.1051/0004-6361/202037915')
assert.match(data.credit, /Department of Astronomy of the University of Geneva/)
assert.match(data.citation, /Kole.*A124/)
assert.equal(data.products.length, 2)
for (const file of data.products) {
  assert.match(file.sha256, /^[0-9a-f]{64}$/)
  assert.match(file.cdx, /^[A-Z2-7]{32}$/)
  assert.ok(file.url.endsWith('/' + file.name) && file.archive.endsWith('id_/' + file.url))
  assert.match(file.archive, /^https:\/\/web\.archive\.org\/web\/20251106/)
  for (const value of [file.name, file.sha256, file.cdx, file.bytes]) assert.ok(code.includes(String(value)))
}
assert.deepEqual(data.products.map(p => p.bytes), [2238425, 147183])
assert.deepEqual(data.bands, [10, 50, 100, 150, 300, 500, 750])
assert.deepEqual(data.audit, {
  rows: 248499, outsideTime: 4382, outsideBand: 218, selected: 243899,
  noAngle: 113226, wrapped: 257, atZero: 237,
  bandCounts: [54798, 64034, 36792, 65630, 19848, 2797]
})
assert.equal(data.audit.rows, data.audit.selected + data.audit.outsideTime + data.audit.outsideBand)
assert.equal(data.counts.length, 980 * 6 * 25)
assert.equal(data.liveNs.length, 980)
assert.equal(data.areaMicro.length, 30 * 150)
assert.ok(data.liveNs.every(x => Number.isInteger(x) && x > 0 && x <= 250000000))
let missing = 0
const bands = Array(6).fill(0)
for (const [i, n] of data.counts.entries()) {
  assert.ok(Number.isSafeInteger(n) && n >= 0)
  bands[Math.floor(i / 25) % 6] += n
  if (i % 25 === 24) missing += n
}
assert.equal(missing, data.audit.noAngle)
assert.deepEqual(bands, data.audit.bandCounts)

const ref = run()
assert.equal(ref.curve.length, 980)
assert.equal(sum(ref.curve, 'on'), 243899)
assert.equal(ref.before.on, 58137)
assert.equal(ref.after.on, 50742)
near(ref.before.exposure, 63.129063222)
near(ref.after.exposure, 53.359735711)
near(ref.before.center, -42.505775227)
near(ref.after.center, 82.497524804)
assert.equal(ref.missing.on, 18642)
assert.deepEqual(ref.angles.map(x => x.on), [
  1186, 1030, 973, 973, 943, 1106, 1064, 871, 797, 783, 840, 982,
  1003, 810, 835, 793, 890, 1056, 1068, 928, 875, 964, 1018, 1220
])
assert.deepEqual(ref.spectrum.map(s => s.on), [8143, 12287, 7243, 11038, 2625, 314])
const peak = ref.curve.reduce((x, y) => y.netRate > x.netRate ? y : x)
assert.deepEqual([peak.lo, peak.hi, peak.on], [17.25, 17.5, 1061])
near(peak.netRate, 3635.771839, 1e-6)
near(peak.sigmaRate, 140.361941, 1e-6)
assert.ok(ref.curve.some(s => s.net < 0))

// Independent stdlib Python reduction and direct ROOT event selections.
for (const [signal, n, t, bg, sigma, rate] of [
  [[0, 25], 41650, 23.9951520, 22414.621, 215.106, 801.636],
  [[0, 10], 17068, 9.5876093, 8938.827, 133.492, 847.883],
  [[15, 25], 19747, 9.5576615, 8945.364, 143.133, 1130.155],
  [[30, 50], 20703, 19.3716921, 18223.645, 155.721, 127.989],
  [[0, 50], 67009, 48.2156721, 45185.181, 293.722, 452.629]
]) {
  const s = run({ signal }).summary
  assert.equal(s.on, n)
  near(s.exposure, t)
  near(s.expected, bg, 0.00051)
  near(s.sigma, sigma, 0.00051)
  near(s.netRate, rate, 0.00051)
}
for (const [background, off, netRate, duration] of [
  ['before', 58137, 814.84439194, 38.0020909],
  ['after', 50742, 784.82555087, 37.8490461],
  ['constant', 108879, 801.09373573, null],
  ['linear', 108879, 801.63603727, 37.8957359]
]) {
  const result = run({ background })
  const { summary, before, after, weights } = result
  assert.equal(summary.off, off)
  near(summary.netRate, netRate)
  near(summary.expected, weights.before * before.on + weights.after * after.on)
  near(summary.sigma ** 2, summary.on + weights.before ** 2 * before.on + weights.after ** 2 * after.on)
  if (duration != null) near(polarDuration(result.curve, [0, 50]).duration, duration)
}
assert.equal(run({ live: false }).summary.exposure, 25)
near(run({ live: false }).summary.netRate, 759.19138462)

// Time rebinning must not change integrals or the 0.25 s exposure correction.
for (const step of [0.25, 0.5, 1, 2, 5]) {
  const { curve, summary } = run({ step })
  assert.equal(curve.length, Math.ceil(245 / step))
  assert.equal(curve[0].lo, -100)
  assert.equal(curve.at(-1).hi, 145)
  assert.deepEqual(summary, ref.summary)
  assert.equal(sum(curve, 'on'), 243899)
  near(sum(curve, 'exposure'), data.liveNs.reduce((s, n) => s + n, 0) / 1e9)
  if (25 % step === 0) {
    for (const key of ['net', 'expected', 'on']) {
      near(sum(curve.filter(row => row.lo >= 0 && row.hi <= 25), key), summary[key])
    }
  }
}
for (const band of [-1, 0, 1, 2, 3, 4, 5]) {
  const { spectrum, angles, summary, missing } = run({ band })
  const split = [...angles, missing]
  for (const key of ['on', 'off', 'expected', 'net', 'rate', 'bgRate', 'netRate']) {
    near(sum(split, key), summary[key])
    near(band === -1 ? sum(spectrum, key) : spectrum[band][key], summary[key])
  }
  near(split.reduce((s, row) => s + row.sigma ** 2, 0), summary.sigma ** 2)
  assert.deepEqual(spectrum, ref.spectrum)
}

// A point identical to a single OFF estimate cancels exactly, including its variance.
const self = run({ before: [-1, 0], background: 'before', step: 1 }).curve.find(row => row.lo === -1)
near(self.net, 0)
near(self.sigma, 0)
const partial = run({ before: [-1, 0], background: 'before', live: false, step: 2 })
const bin = partial.curve.find(row => row.lo === -2)
near(bin.expected, 2 * partial.before.on)
near(bin.sigma ** 2, bin.on) // (+1 on [-2,-1), -1 on [-1,0))

const span = polarDuration(ref.curve, [0, 50])
near(span.t05, 2.29817575)
near(span.t95, 40.19391164)
near(span.duration, 37.89573589)
near(polarDuration(ref.curve, [0, 25]).duration, 19.44997755)
const toy = rates => rates.map((netRate, lo) => ({ lo, hi: lo + 1, netRate }))
// A negative residual changes the target total. First upcrossings must be retained.
const negative = polarDuration(toy([10, -2, 2]), [0, 3])
near(negative.t05, 0.05)
near(negative.t95, 0.95)
near(polarDuration(toy([-2, 10, 2]), [0, 3]).duration, 2.75 - 1.25)
for (const curve of [[], toy([1, -2, 1]), toy([1, NaN, 1]), toy([1, 2]), toy([1, 2, 3]).slice(1)]) {
  assert.equal(polarDuration(curve, [0, 3]), null)
}
assert.equal(polarDuration(run({ step: 2 }).curve, [0, 25]), null)

for (let energy = 5; energy <= 750; energy += 5) {
  const { incident, area, bins } = polarResponse(data, energy)
  assert.equal(incident, energy)
  assert.equal(bins.length, 30)
  assert.equal(bins[0].lo, 2.5)
  assert.equal(bins.at(-1).hi, 752.5)
  near(sum(bins, 'area'), area)
  if (incident <= 10) {
    assert.equal(area, 0)
    assert.ok(bins.every(row => row.probability === null))
  } else {
    assert.ok(area > 0)
    near(sum(bins, 'probability'), 1)
  }
}
for (const [energy, area, lo, probability] of [
  [100, 33, 27.5, 0.46077514], [200, 222, 52.5, 0.40661328],
  [500, 398, 227.5, 0.10365767], [750, 396.251074885, 327.5, 0.06844546]
]) {
  const row = polarResponse(data, energy)
  const peak = row.bins.reduce((x, y) => y.area > x.area ? y : x)
  near(row.area, area, 15e-6)
  assert.equal(peak.lo, lo)
  near(peak.probability, probability)
}
for (const bad of [0, 5.5, 91, 755, NaN]) assert.throws(() => polarResponse(data, bad), RangeError)
for (const bad of [
  { signal: [12, 12] }, { signal: [-12, 0] }, { before: [-101, -50] },
  { after: [24, 42] }, { after: [60, 146] }, { signal: [0.1, 1] },
  { step: 0 }, { step: NaN }, { band: 6 }, { band: 1.5 }, { background: 'bad' }
]) assert.throws(() => run(bad), RangeError)
assert.throws(() => analyzePolar({ ...data, unix: data.unix + 0.33 }), RangeError)
assert.throws(() => analyzePolar({ ...data, counts: data.counts.slice(1) }), RangeError)
assert.throws(() => analyzePolar({ ...data, liveNs: data.liveNs.map((n, i) => i ? n : 0) }), RangeError)
console.log('POLAR GRB 170207A passed | 243899 triggers, 980 time bins, 6 energy bands, 24 sectors, 150 response rows')
