import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadTypeScript } from './load-typescript.mjs'
const { reflectorSites, reflector, deg, dot, normals } = loadTypeScript(
  'src/optics/geometry.ts',
)
const { trace, idealLimit, idealAperture, critical, materials } =
  loadTypeScript('src/optics/ray.ts')
const { beamCSV, beamUrl, readBeam, examples, defaults, arnoldRows } =
  loadTypeScript('src/optics/settings.ts')
const near = (a, b, limit = 1e-8) =>
  assert.ok(Math.abs(a - b) < limit, a + ' vs ' + b)
const ordered = [...reflectorSites].sort((a, b) => a.j - b.j)
assert.deepEqual(
  ordered.map((s) => s.j),
  Array.from({ length: 426 }, (_, i) => i + 1),
)
// Arnold, NTRS 19780017949, Table 2a and the first and last lines on each
// successive page of Table 2b (exclude the separately printed infrared rows).
assert.deepEqual(
  reflectorSites.filter((s) => s.infrared).map((s) => s.alpha),
  [115, 170, 150, 130],
)
const silica = ordered.filter((s) => !s.infrared)
const anchors = [
  [107, 130],
  [177, 80],
  [127, 124],
  [171, 121],
  [168, 71],
  [118, 141],
  [68, 91],
  [138, 161],
  [88, 162],
]
anchors.forEach(([first, last], i) => {
  const page = silica.slice(i * 50, i * 50 + 50)
  assert.deepEqual([page[0].alpha, page.at(-1).alpha], [first, last])
})
for (const delta of [0, 1.25]) {
  const k = normals(delta)
  for (let i = 0; i < 3; i++) {
    near(dot(k[i], k[i]), 1)
    near(dot(k[i], k[(i + 1) % 3]), Math.sin((delta * deg) / 3600), 1e-13)
  }
}
assert.equal(arnoldRows.length, 13)
let discrepancy = 0
for (const [a, green, red] of arnoldRows) {
  for (const [index, printed] of [
    [1.461, green],
    [1.455, red],
  ]) {
    const cutoff = idealLimit(a, index)
    discrepancy = Math.max(discrepancy, Math.abs(cutoff.angle - printed))
    near(cutoff.angle, printed, 0.0005)
    near(cutoff.angle, idealLimit(a + 120, index).angle)
    assert.equal(cutoff.kind, a === 30 ? 'aperture' : 'tir')
    if (a === 30) near(idealAperture(cutoff.angle, index).fraction, 0)
  }
  assert.equal(idealLimit(a, 4.003).kind, 'open')
}
near(critical(1.461), 43.193, 0.01)
assert.deepEqual(
  examples.map(({ state }) => [
    trace(state).total,
    trace(state).events.at(-1).kind,
  ]),
  [
    [true, 'exit'],
    [false, 'exit'],
    [false, 'wall'],
    [true, 'exit'],
  ],
)
const axial = trace({ ...defaults, incidence: 0, nominal: true })
// First-order small-offset, normal-incidence result for three equal dihedrals.
near(axial.deviation, 4 * Math.sqrt(2 / 3) * 1.25 * 1.461, 0.0001)
const edge = trace({ ...defaults, incidence: 0, x: 0, y: 0 })
assert.equal(edge.events.at(-1).kind, 'edge')
assert.equal(
  trace({ ...defaults, incidence: 24, azimuth: 30, x: -10, y: -2 }).events.at(
    -1,
  ).kind,
  'trapped',
)
assert.throws(() => trace({ ...defaults, x: 100 }))
assert.throws(() => trace({ ...defaults, incidence: NaN }))
const oracle = (input, t) => {
  const { index } = materials[input.medium]
  const a = (input.azimuth * Math.PI) / 180,
    b = Math.asin(Math.sin((input.incidence * Math.PI) / 180) / index)
  const d = 2 * reflector.height * Math.tan(b)
  const x = d * Math.cos(a) - input.x,
    y = d * Math.sin(a) - input.y
  const expected = Math.hypot(x, y) < reflector.radius
  assert.equal(t.complete, expected)
  if (!expected) return
  const tip = t.events.at(-1).point
  near(tip[0], x)
  near(tip[1], y)
  near(tip[2], reflector.height)
  near(t.length, (2 * reflector.height) / Math.cos(b))
  near(t.deviation, 0)
  assert.equal(
    t.total,
    input.incidence < idealLimit(input.azimuth, index).angle,
  )
}
const paths = new Set()
let trials = 0
for (const medium of ['green', 'red', 'ir']) {
  for (const [incidence, azimuth] of [
    [18, 30],
    [23, -30],
    [2, 0],
    [35, -15],
    [58, 16],
    [46, 30],
    [44, 20],
    [50, -30],
    [53, 34],
    [0, 30],
    [61, 23],
  ]) {
    // Independent sampling on the entrance disk and analytical comparison using
    // the unfolded exit, including incomplete paths near the cylindrical wall.
    let complete = 0
    const n = 2441
    for (let i = 1; i <= n; i++) {
      const a = i * Math.PI * (3 - Math.sqrt(5)),
        r = reflector.radius * Math.sqrt((i - 0.5) / n)
      const input = {
        incidence,
        azimuth,
        medium,
        x: r * Math.cos(a),
        y: r * Math.sin(a),
        nominal: false,
      }
      const t = trace(input)
      oracle(input, t)
      assert.ok(t.events.every((e) => e.point.every(Number.isFinite)))
      if (t.complete) {
        complete++
        paths.add(t.cycle)
      }
      trials++
    }
    near(
      complete / n,
      idealAperture(incidence, materials[medium].index).fraction,
      0.009,
    )
  }
}
assert.equal(paths.size, 6)
for (const { state } of examples) {
  assert.deepEqual(readBeam(beamUrl(state)), state)
  const rows = beamCSV(state)
    .trim()
    .split('\r\n')
    .map((r) => r.split(','))
  assert.equal(rows.length, trace(state).events.length + 1)
  assert.ok(rows.every((row) => row.length === rows[0].length))
  near(+rows.at(-1)[6], trace(state).length)
}
for (const raw of [
  '',
  '&phi=61.03&x=19.05&y=19.05',
  '&phi=NaN&theta=1e308&x=-9.6&y=1e300&light=__proto__',
  '&phi=Infinity&x=foo&y=0&light=ir&offset=1',
]) {
  const state = readBeam('#/lab?experiment=corner-cube' + raw)
  assert.ok(Number.isFinite(trace(state).length))
  assert.deepEqual(readBeam(beamUrl(state)), state)
}
for (const shot of ['sphere', 'inside', 'glass', 'assembly']) {
  const img = readFileSync('public/images/plates/lageos-' + shot + '.webp')
  assert.equal(img.toString('ascii', 8, 12), 'WEBP')
  assert.ok(img.length > 30000)
}
console.log(
  'PASS',
  trials,
  'rays vs independent unfolded paths, six orders, 26 cutoff values to rounding within',
  discrepancy.toFixed(7),
  'deg, optical offsets, CSV, links and four plates.',
)
