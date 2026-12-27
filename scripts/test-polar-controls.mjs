import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadTypeScript } from './load-typescript.mjs'
const data = JSON.parse(
  readFileSync('public/data/polar/grb170207a.json', 'utf8'),
)
const {
  initial,
  regions,
  steps,
  backgrounds,
  polarHash,
  readPolar,
  normalize,
  interval,
  moveLimit,
  clock,
  bounds,
  pulses,
  withPulse,
  extent,
  peakOf,
} = loadTypeScript('src/polar/settings.ts')
const { chartDomain, chartStep, wedge, arc } =
  loadTypeScript('src/polar/plot.ts')
const {
  integrate,
  reference,
  bandsAt,
  responseMap,
  mostLikely,
  comptonPath,
  polarCsv,
} = loadTypeScript('src/polar/analysis.ts')
const { analyzePolar } = loadTypeScript('src/polar/burst.ts')
const near = (a, b, tol = 1e-8) =>
  assert.ok(Math.abs(a - b) < tol, a + ' vs ' + b)
const valid = (s) => {
  const edges = regions.flatMap((r) => s[r])
  assert.ok(edges[0] >= bounds[0] && edges[5] <= bounds[1])
  for (let i = 0; i < edges.length; i++) {
    assert.ok(Number.isInteger(4 * edges[i]))
    if (i > 0) assert.ok(edges[i] >= edges[i - 1] + (i % 2 ? 0.25 : 0))
  }
  const [lo, hi] = interval(s)
  assert.ok(lo <= s.t && s.t < hi)
  assert.deepEqual(readPolar(polarHash(s)), s)
}
assert.equal(polarHash(initial), '#/research?view=polar')
assert.deepEqual(readPolar(''), initial)
const link =
  '#/research?view=polar&signal=0,40.25&band=1&background=after&step=2&net=1&incident=750&channel=12&sector=23'
assert.equal(polarHash(readPolar(link)), link)
for (const bad of [
  'before=NaN,-2&signal=0,12.1&after=300,301&full=true&net=-1',
  'signal=-11,24&step=3&live=false&band=6&t=145',
  'incident=503&sector=24&channel=30&theta=180.5&background=other',
  'incident=0&signal=-0,25&theta=-1&channel=-2&band=1e0',
  'before=-75,-10&signal=10,10&after=-5,15',
  'signal=0,,25&before=-110,-10&after=55,146&t=12.35',
])
  assert.deepEqual(readPolar('?' + bad), initial, bad)
assert.equal(clock(data.unix, 17.25), '21:45:20.920')
assert.equal(clock(data.unix, -100), '21:43:23.670')
assert.deepEqual(moveLimit(initial, 'signal', 1, NaN), {})
const changed = readPolar('?before=-5,1&signal=1,3&after=3,12&full=1&t=-100')
valid(changed)
for (const [, w] of pulses)
  valid(normalize({ ...changed, ...withPulse(changed, w) }))
let seed = 104731,
  edits = 0
const rand = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296
let test = changed
for (let i = 0; i < 2000; i++) {
  const region = regions[Math.floor(3 * rand())],
    end = +(rand() > 0.5)
  const { min, max } = extent(test, region, end)
  test = normalize({
    ...test,
    ...moveLimit(test, region, end, 380 * rand() - 140),
    t: 300 * rand() - 150,
    full: rand() > 0.5,
  })
  valid(test)
  assert.ok(test[region][end] >= min && test[region][end] <= max)
  edits++
}
const ref = reference(data)
near(ref.short.duration, 19.4499775543)
near(ref.long.duration, 37.8957358878)
assert.equal(peakOf(ref.curve, [0, 25]).lo, 17.25)
assert.equal(peakOf(ref.curve, [0, 0.125]), undefined)
assert.equal(chartStep(50, 'ArrowLeft', 0.25, bounds), 49.75)
assert.equal(chartStep(50, 'Home', 0.25, bounds), -100)
assert.equal(chartStep(50, 'End', 0.25, bounds), 145)
assert.equal(chartStep(50, 'PageDown', 5, bounds), 0)
assert.equal(chartStep(120, 'PageUp', 5, bounds), 145)
assert.equal(chartStep(50, 'Return', 5, bounds), null)
let samples = 0
const configs = [
  initial,
  changed,
  readPolar(link),
  readPolar(
    '?before=-100,-99.75&signal=-99.75,144.75&after=144.75,145&full=1&t=144.75',
  ),
  readPolar('?before=-70,-20&signal=-19.75,-19&after=0,23'),
  readPolar('?before=-100,-65&signal=50.25,76.25&after=76.25,77'),
  readPolar(
    '?before=18,18.25&signal=18.25,18.5&after=18.5,18.75&live=0&step=5',
  ),
]
for (const [index, state] of configs.entries()) {
  const signal = state.signal
  for (const [background] of backgrounds) {
    const s = { ...state, background, band: index - 1 }
    const base = integrate(data, s)
    for (const step of steps) {
      const setting = { ...s, step }
      valid(setting)
      const current = analyzePolar(data, setting)
      assert.deepEqual(base.summary, current.summary)
      const bins = current.curve.filter(
        (b) => b.lo >= signal[0] && b.hi <= signal[1],
      )
      const peak = peakOf(current.curve, signal)
      if (bins.length)
        assert.equal(peak.netRate, Math.max(...bins.map((b) => b.netRate)))
      else assert.equal(peak, undefined)
      for (const net of [true, false]) {
        const p = chartDomain(current.curve, { ...setting, net })
        near(p.x(p.start), 0)
        near(p.x(p.stop), 1)
        assert.equal(p.at(p.stop), p.bins.at(-1))
        assert.equal(p.at(p.start - 1), p.bins[0])
        assert.ok(
          p.area.endsWith('H1000.000V' + (260 * p.y(0)).toFixed(3) + 'Z'),
        )
        assert.doesNotMatch(p.area + p.background, /NaN|Infinity/)
        for (const b of p.bins) {
          assert.ok(p.y(p.rate(b)) >= 0 && p.y(p.rate(b)) <= 1)
          if (!net) assert.ok(p.y(b.bgRate) >= 0 && p.y(b.bgRate) <= 1)
          assert.equal(p.at(Math.max(b.lo, p.start)), b)
          assert.equal(p.at(Math.min(b.hi, p.stop) - 1e-6), b)
          samples += 2
        }
      }
    }
    const row = base.alternatives.find((r) => r.method === background)
    near(row.rate, base.summary.netRate)
    near(row.sigma, base.summary.sigmaRate)
    assert.deepEqual(row.duration, base.duration)
    assert.deepEqual(
      base.changed,
      analyzePolar(data, { ...s, live: !s.live }).summary,
    )
    assert.deepEqual(base.duration, integrate(data, { ...s, step: 5 }).duration)
  }
  const all = analyzePolar(data, { ...state, band: -1 }).curve
  const split = bandsAt(data, state)
  all.forEach((v, i) => {
    near(
      v.on,
      split.reduce((a, b) => a + b[i].on, 0),
    )
    near(
      v.netRate,
      split.reduce((a, b) => a + b[i].netRate, 0),
    )
    near(v.sigmaRate, Math.hypot(...split.map((b) => b[i].sigmaRate)))
  })
}
const maps = responseMap(data)
assert.equal(maps.length, 150)
let rays = 0
for (const row of maps) {
  const E = row.incident
  const best = mostLikely(row)
  if (E <= 10) assert.equal(best, null)
  else {
    assert.equal(row.bins[best].area, Math.max(...row.bins.map((b) => b.area)))
    near(
      row.bins.reduce((n, b) => n + b.probability, 0),
      1,
    )
  }
  for (let theta = 0; theta <= 180; theta++) {
    const { ray, electron, scattered, recoil, edge } = comptonPath(E, theta)
    rays++
    near(scattered + recoil, E)
    near(Math.hypot(...ray), 1)
    assert.ok(recoil >= 0 && recoil <= edge + 1e-10)
    if (!theta) {
      assert.equal(electron, null)
      continue
    }
    near(Math.hypot(...electron), 1)
    const pe = Math.sqrt(recoil * (recoil + 2 * 510.99895069))
    near(pe * electron[0] + scattered * ray[0], E)
    near(pe * electron[1] + scattered * ray[1], 0)
    if (theta === 180) near(recoil, edge)
  }
}
for (let i = 0; i < 24; i++) {
  const a = i * 15,
    b = a + 15
  assert.doesNotMatch(wedge(a, b, 15, 90), /NaN|Infinity/)
  near(Math.hypot(...arc(50, a)), 50, 0.001)
}
assert.deepEqual(arc(50, 90), [0, -50])
let records = 0
for (const state of [
  ...configs,
  { ...initial, incident: 5 },
  { ...initial, incident: 10 },
]) {
  const result = integrate(data, state)
  const csv = polarCsv(data, state, result)
  assert.ok(csv.endsWith('\r\n'))
  const rows = csv
    .trimEnd()
    .split('\r\n')
    .map((line) => line.split(','))
  assert.equal(rows.length, result.curve.length + 63)
  assert.equal(new Set(rows[0]).size, 29)
  assert.equal(+rows[1][6], result.summary.on)
  near(+rows[1][10], result.summary.net)
  for (const r of rows.slice(1)) {
    records++
    assert.equal(r.length, 29)
    assert.deepEqual(
      r.slice(-10),
      [
        data.epoch,
        ...state.signal,
        ...state.before,
        ...state.after,
        state.background,
        +state.live,
        state.step,
      ].map(String),
    )
    assert.doesNotMatch(r.join(','), /undefined|NaN|Infinity|null/)
    if (r[0] === 'response') {
      assert.equal(+r[16], state.incident)
      assert.equal(r[18] === '', state.incident <= 10)
    } else if (r[0] === 'energy') assert.deepEqual(r.slice(4, 6), r.slice(1, 3))
    else
      assert.deepEqual(
        r.slice(4, 6),
        state.band === -1
          ? ['10', '750']
          : data.bands.slice(state.band, state.band + 2).map(String),
      )
  }
}
console.log(
  'POLAR ·',
  edits,
  'window edits,',
  samples,
  'picks,',
  rays,
  'Compton energy and momentum balances,',
  records,
  'CSV rows',
)
