import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { loadTypeScript } from './load-typescript.mjs'
const lib = (s) => loadTypeScript('src/nils/' + s + '.ts')
const { readNils, nilsAddress } = lib('view')
const { fit, compare } = lib('solver')
const { decode, timeBounds, exposure, corrected, differential, withPaperCurve } = lib('archive')
const read = (path) => readFileSync('public/data/change6-nils/' + path)
const original = JSON.parse(read('source.json'))
const a = JSON.parse(read('calibration-v27.json'))
const csv = read('nils_exm_matrix_surface.csv')
const bin = read('response-v27.bin')
const bytes = bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength)
const sha = (buffer) => createHash('sha256').update(buffer).digest('hex')
const near = (n, r, tol = 1e-8) => assert.ok(Math.abs(n - r) < tol, n + ' vs ' + r)
const sum = (x) => x.reduce((a, b) => a + b, 0)
assert.equal(sha(bin), '23c6570cdcc351f389c19891af75bf8a6a08873731c52868dfffa2cda513158e')
assert.equal(sha(bin), a.responseSha256)
assert.equal(sha(csv), a.matrixSha256)
assert.equal(a.matrixSha256, original.sha256)
assert.equal(a.readmeSha256, original.readmeSha256)
assert.equal(a.bundleSha256, original.softwareSha256)
assert.ok(a.license.includes(original.dataLicense))
assert.equal(original.dataDoi, a.doi)
assert.ok(csv.length + bin.length + read('calibration-v27.json').length < 100000)
const source = readFileSync('public/repro/nils_spectrum.py', 'utf8')
for (const hash of [a.matrixSha256, a.readmeSha256, a.bundleSha256])
  assert(source.includes(hash))
assert(!source.includes('import nils_analysis'))
const { data, all, overflow } = decode(a, csv.toString(), bytes)
assert.equal(all, 58510)
assert.equal(overflow, 977)
assert.equal(sum(data.map((row) => row.retained)), 57533)
assert.equal(data[46].total, 8517)
assert.equal(data[46].counts[1], 2619)
assert.equal(data[46].counts[63], 244)
assert.equal(data[46].energy, 8.5)
assert.equal(((100 * data[46].counts[1]) / data[46].total).toFixed(2), '30.75')
assert.equal(Math.round(data[46].total / a.readmeSeconds), 197)
assert.deepEqual(data[25].counts.slice(0, 4), [24, 111, 86, 42])
assert.equal(data[25].counts[19], 1)
assert.equal(data[25].counts[39], 1)
assert.equal(data[25].total, 374)
assert.equal(data[25].retained, 373)
assert.equal(data[25].energy, 189)
near(a.energyEV[25], 188.595624)
assert.equal(a.timeMultiplier[25], 528)
assert.equal(a.startUtc, '2024-06-02T03:01:53.075Z')
assert.equal(a.endUtc, '2024-06-03T03:37:35.021Z')
assert.equal(sum(a.directionSamples), 2742)
assert.equal(sum(a.directions.map((d) => a.directionSamples[d])), 1371)
near(a.summedGF, 0.000642429978, 1e-15)
assert.equal(corrected(60, -44), null)
near(corrected(1050, -32), (-32 * 1052 + 300) / 1080)
near(differential(42, 1050, 0.014, 7.84e-5 * 0.03125), 5.83e5, 150)
const exposures = [
  ['code', 42.75, 2452.31644],
  ['steps', 42.84375, 2448.0535],
  ['readme', 43.3, 2421.16692],
]
for (const [mode, expected, flux] of exposures) {
  const { collected, acceptance } = exposure(a, mode)
  near(collected, expected)
  near(
    differential(
      a.reference[25].theta[1],
      a.energyEV[25],
      a.startEfficiency[25] * a.stopEfficiency[25],
      acceptance,
    ),
    flux,
    1e-4,
  )
}
let maxKKT = 0,
  maxDiff = 0
for (const row of data) {
  const q = compare(row, a.intervalCutoff)
  const { e, counts, retained, basis } = row
  // Original binning is discrete, not the continuous approximation mb*6400/ETOF.
  for (let j = 0; j < 64; j++) {
    const { from, until } = timeBounds(a.timeMultiplier[e], j)
    assert.ok(from >= 3 && until <= 1600 && until > from)
    const mb = (t) =>
      Math.min(63, Math.floor((Math.floor((t / 1600) * 65536) * a.timeMultiplier[e]) / 262144))
    assert.equal(mb(from), j)
    assert.equal(mb(until - 1e-6), j)
    if (j > 0) assert.equal(mb(from - 1e-6), j - 1)
  }
  for (const f of basis) near(sum(f), 1, 1e-12)
  for (const [i, solution] of [q.full, q.reduced].entries()) {
    const { theta, mean } = solution
    assert.ok(theta.every((t) => t >= 0 && Number.isFinite(t)))
    if (i) assert.equal(theta[1], 0)
    near(sum(theta), retained, 1e-6)
    near(sum(mean), retained, 1e-6)
    for (let k = 0; k < 4; k++) {
      if (i && k === 1) continue
      const gradient = basis[k].reduce((s, f, j) => s + f * (counts[j] / mean[j] - 1), 0)
      maxKKT = Math.max(maxKKT, theta[k] === 0 ? Math.max(0, gradient) : Math.abs(gradient))
    }
  }
  assert(q.reduced.dev >= q.full.dev - 1e-9)
  assert(q.lower >= 0 && q.lower <= q.full.theta[1] && q.full.theta[1] < q.upper)
  near(q.ratio(q.upper), a.intervalCutoff, 1e-5)
  if (q.lower > 0) near(q.ratio(q.lower), a.intervalCutoff, 1e-5)
  else assert(q.delta <= a.intervalCutoff + 1e-7)
  near(q.ratio(0), q.delta)
  near(q.ratio(q.full.theta[1]), 0)
  const ref = a.reference[e]
  if (ref) {
    const fromTS = [...q.full.theta, ...q.reduced.theta, q.delta, q.lower, q.upper, q.full.dev]
    const fromPython = [...ref.theta, ...ref.noHydrogen, ref.delta, ...ref.bounds, ref.deviance]
    fromTS.forEach((v, j) => (maxDiff = Math.max(maxDiff, Math.abs(v - fromPython[j]))))
  }
  if (e === 25) {
    near(q.full.theta[1], 35.58298293)
    near(q.lower, 23.562835, 1e-5)
    near(q.upper, 49.854809, 1e-5)
    near(q.delta, 41.29727393)
    assert.equal(q.full.theta[3], 0)
    const copy = { ...row, counts: [...row.counts.slice(0, 63), 123456] }
    assert.deepEqual(fit(copy), q.full)
  }
  if (e === 46) {
    assert.equal(q.full.theta[1], 0)
    assert.equal(q.lower, 0)
    near(q.upper, 10.514331, 1e-5)
  }
}
assert(maxKKT < 1e-7)
assert(maxDiff < 2e-5)
const fig = JSON.parse(read('figure6-v27.json'))
assert.equal(fig.license, 'CC BY 4.0')
assert.equal(fig.doi, a.article)
assert.equal(fig.matches, data[25].counts.slice(0, 63).filter((t) => t > 0).length)
assert(fig.largestRoundingError < 0.012)
assert(readFileSync('public/repro/nils_figure6.py', 'utf8').includes(fig.pdfSha256))
assert.throws(() => withPaperCurve(data[24], fig, 17))
assert.throws(() => withPaperCurve(data[25], fig, 18))
const electron = data[25].basis[0],
  copy = electron.slice()
for (let k = 0; k <= 17; k++) {
  const r = withPaperCurve(data[25], fig, k)
  near(sum(r.basis[0]), 1, 1e-10)
  assert.deepEqual(r.basis[0].slice(k), electron.slice(k))
  assert.deepEqual(r.basis.slice(1), data[25].basis.slice(1))
  assert.deepEqual(r.counts, data[25].counts)
  assert.deepEqual(electron, copy)
}
near(electron[8] / electron[1], 0.02490215303)
near(fig.relative[8] / fig.relative[1], 0.01851381107)
const altered = compare(withPaperCurve(data[25], fig, 17), a.intervalCutoff)
near(altered.full.theta[1], 40.0065613, 1e-6)
near(altered.lower, 27.724623, 1e-5)
near(altered.upper, 54.530289, 1e-5)
assert(altered.full.dev > a.reference[25].deviance)
assert.equal(
  nilsAddress(readNils('#/research?view=nils&prefix=0')),
  '#/research?view=nils&prefix=0',
)
assert.throws(() => decode(a, csv.toString().replace('M63', 'M01'), bytes))
assert.throws(() => decode(a, csv.toString(), bytes.slice(8)))
assert.throws(() => decode(a, csv.toString(), new ArrayBuffer(bytes.byteLength)))
assert.throws(() =>
  decode({ ...a, energyEV: a.energyEV.slice().reverse() }, csv.toString(), bytes),
)
assert.throws(() => fit(data[25], -1))
const home = '#/research?view=nils'
assert.equal(nilsAddress(readNils(home)), home)
assert.equal(readNils(home + '&mass=999').m, 63)
assert.equal(readNils(home + '&energy=-2').e, 25)
const saved = home + '&energy=46&mass=1&fit=noH&scale=linear&time=steps'
assert.equal(nilsAddress(readNils(saved)), saved)
assert(nilsAddress(readNils(saved), home + '&from=library').includes('from=library'))
assert.equal(readNils(home + '&time=readme').time, 'readme')
const b = JSON.parse(readFileSync('research/briefings.json', 'utf8')).find(
  (v) => v.id === 'change6-nils-ions',
)
for (const key of ['43.3 秒', '171 次扫描', '31.25 毫秒', '197 次/秒'])
  assert(b.analysis.includes(key))
console.log(
  'NILS v3 · 48 spectra and 3,072 time channels, 57,533 fitted, 977 overflow. KKT',
  maxKKT,
  'SciPy difference',
  maxDiff,
)
