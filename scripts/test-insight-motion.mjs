import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { loadTypeScript as load } from './load-typescript.mjs'
const { readMarsMiniSeed } = load('src/marsSeis.ts')
const {
  instrumentAnalysis,
  transfer,
  pass,
  orientation,
  inverse,
  windowStats,
  timeAt,
  uniformGrid,
} = load('src/insight/signal.ts')
const { defaults, signalAddress, readSettings, phaseTime, exportMotion } = load(
  'src/insight/state.ts',
)
const { radixTwo } = load('src/numerics/radixTwo.ts')
const reference = JSON.parse(
  readFileSync('public/data/insight/response-reference.json'),
)
const inputs = 'public/data/mars-seis/'
const { picks, channel: channels } = reference
for (const [file, hash] of Object.entries(reference.sources)) {
  assert.equal(
    createHash('sha256')
      .update(readFileSync(inputs + file))
      .digest('hex'),
    hash,
    file,
  )
}
const report = JSON.parse(readFileSync(inputs + 'reference.json'))
for (const p of report.picks) assert.equal(phaseTime(p.utc), picks[p.phase])
assert.throws(() => phaseTime('2019-05-22T02:22:59Z'))
const bytes = readFileSync(inputs + 's0173a.mseed')
const traces = readMarsMiniSeed(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
)
const { compute, rows, rotation } = instrumentAnalysis({ channels, traces })
const near = (a, b, tol = 1e-10) =>
  assert.ok(Math.abs(a - b) <= tol, 'expected ' + b + ' got ' + a)
const station = readFileSync(inputs + 'elyse.station.xml', 'utf8')
for (const [i, c] of channels.entries()) {
  const section =
    station
      .split('<Channel code="' + c.axis + '"')[1]
      ?.split('</Channel>')[0] ??
    [
      ...station.matchAll(
        /<Channel [^>]*code="(BH.)"[^>]*>([\s\S]+?)<\/Channel>/g,
      ),
    ].find((m) => m[1] === c.axis)?.[2]
  assert.ok(section, c.axis)
  const fir = [
    ...section.matchAll(/<Numerator[^>]*>([^<]*)<\/Numerator>/g),
  ].map((r) => Number(r[1]))
  assert.deepEqual(fir, [1, ...c.fir.flatMap((s) => s.values)])
  assert.equal(c.fir[0].values.length, 241)
  near(
    rows[i].reduce((n, x) => n + x * x, 0),
    1,
  )
  for (let j = 0; j < 3; j++)
    near(
      rows[i].reduce((s, x, k) => s + x * rotation[k][j], 0),
      i === j ? 1 : 0,
    )
  for (const [j, freq] of reference.frequencies.entries()) {
    const h = transfer(c, freq),
      target = reference.transfer[c.axis][j],
      scale = Math.hypot(...target)
    near(h[0] / scale, target[0] / scale)
    near(h[1] / scale, target[1] / scale)
  }
}
near(orientation({ azimuth: 0, dip: -90 })[0], 1)
near(orientation({ azimuth: 0, dip: 0 })[1], 1)
near(orientation({ azimuth: 90, dip: 0 })[2], 1)
assert.throws(() => inverse([rows[0], rows[0], rows[1]]))
assert.throws(() => transfer(channels[0], 0))
assert.throws(() =>
  instrumentAnalysis({ channels: channels.slice().reverse(), traces }),
)
const broken = structuredClone(traces.BHU)
broken.times[189] += 9
assert.throws(() => uniformGrid(broken))
for (const n of [0, 1, 17, 1.5, 65537]) assert.throws(() => radixTwo(n))
let checked = 0,
  maximum = 0,
  n = 0
const external = process.argv.indexOf('--all')
const all =
  external === -1 ? undefined : readFileSync(process.argv[external + 1])
for (const [band, [a, b, c, d]] of Object.entries(reference.bands)) {
  near(pass(a, band), 0)
  near(pass(b, band), 1)
  near(pass(c, band), 1)
  near(pass(d, band), 0)
  for (const response of ['full', 'gain']) {
    const data = compute(band, response)
    assert.equal(compute(band, response), data)
    const expected = reference.cases[band + '-' + response]
    for (const point of expected.sample) {
      for (const key of ['uvw', 'zne'])
        for (let i = 0; i < 3; i++) near(data[key][i][point.i], point[key][i])
    }
    for (const [name, stats] of Object.entries(expected)) {
      if (name === 'sample') continue
      const seconds = +name.split('_')[1]
      const w = windowStats(data.zne, stats.start, seconds)
      for (const k of [
        'angle',
        'dominance',
        'samples',
        'peakZ',
        'rmsH',
        'rmsZ',
      ])
        near(w[k], stats[k])
      assert.equal(w.hi - w.lo, stats.samples)
      assert.ok(timeAt(w.lo) >= w.start && timeAt(w.hi - 1) < w.start + seconds)
      checked++
    }
    const w = windowStats(data.zne, picks.P, 15)
    const csv = exportMotion(
      { ...defaults, band, response },
      data,
      w,
      report.picks[0].utc,
    )
      .trim()
      .split('\r\n')
    assert.equal(csv.length, 301)
    assert.equal(csv[1].split(',')[0], '2019-05-23T02:22:59.100Z')
    assert.equal(csv[1].split(',')[1], '0.030905')
    assert.equal(csv[1].split(',')[7], response)
    assert.ok(csv.every((s) => s.split(',').length === 14))
    const zeros = windowStats(
      data.zne.map((z) => z.map(() => 0)),
      picks.P,
      15,
    )
    assert.equal(zeros.angle, null)
    assert.equal(zeros.dominance, null)
    for (const vector of [...data.zne, ...data.uvw])
      for (const value of vector) {
        assert.ok(Number.isFinite(value))
        if (all)
          maximum = Math.max(maximum, Math.abs(value - all.readDoubleLE(n * 8)))
        n++
      }
  }
}
if (all) {
  assert.equal(n * 8, all.byteLength)
  assert.ok(maximum < 1e-9)
}
const deep = {
  ...defaults,
  phase: 'S',
  lag: -2,
  duration: 8,
  at: 159,
  band: 'low',
  response: 'gain',
}
assert.deepEqual(readSettings(signalAddress(deep)), deep)
assert.deepEqual(
  readSettings(
    '#/research?view=insight&lag=NaN&duration=z&phase=fake&response=__proto__&at=3.2',
  ),
  defaults,
)
assert.equal(readSettings('?at=4242&duration=5').at, 99)
assert.equal(readSettings('?lag=-270').lag, -60)
assert.ok(
  signalAddress(deep, '?model=insight&part=seis').endsWith(
    'model=insight&part=seis',
  ),
)
console.log({
  channels: 3,
  records: 195,
  windows: checked,
  derivedValues: n,
  ...(all ? { denseErrorNmPerS: maximum } : { referenceValues: 240 }),
})
