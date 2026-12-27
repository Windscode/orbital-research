import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import sharp from 'sharp'
import { loadTypeScript } from './load-typescript.mjs'

const {
  experiments,
  families,
  labSearchEntries,
  labHref,
  nextExperiment,
  readExperiment,
} = loadTypeScript('src/lab/catalog.ts')
const { studies, studySearchEntries } = loadTypeScript('src/studyCatalog.ts')
const {
  geo,
  origin,
  choices,
  defaultGoal,
  startPhase,
  goalHash,
  readGoal,
  readProgress,
  flightClock,
  previewPlan,
  readTransfer,
  transferHash,
} = loadTypeScript('src/lab/maneuver.ts')
const { transferReport } = loadTypeScript('src/orbitTransfer.ts')
const directory = await readFile('src/OrbitLab.tsx', 'utf8')
const index = studySearchEntries(labSearchEntries)
assert.equal(families.length, 3)
assert.equal(experiments.length, 12)
assert.equal(new Set(experiments.map((e) => e.id)).size, experiments.length)
for (const group of families)
  assert.ok(experiments.some((item) => item.family === group.id))
for (const [i, e] of experiments.entries()) {
  assert.equal(nextExperiment(e.id), experiments[(i + 1) % experiments.length])
  const url = labHref(e.id)
  assert.equal(readExperiment(url + '&t=73'), e)
  const page = url.slice(2)
  assert.equal(index.filter((s) => s.page === page).length, 1, page)
  const row = index.find((s) => s.page === page)
  assert.equal(row.label, '交互实验')
  assert.ok(row.searchText.includes(e.keys))
  assert.ok(
    directory.includes(
      (e.id.includes('-') ? "'" + e.id + "'" : e.id) + ': lazy(',
    ),
    e.id,
  )
}
for (const s of studies.filter((s) => s.href.startsWith('#/lab?experiment=')))
  assert.ok(readExperiment(s.href))
for (const hash of [
  '#/lab',
  '#/lab?experiment=unknown',
  '#/lab?experiment=toString',
])
  assert.equal(readExperiment(hash), undefined)
for (const hash of [
  '',
  '#/lab?altitude=',
  '#/lab?altitude=+803',
  '#/lab?altitude=1200.6',
  '#/lab?altitude=0x400',
  '#/lab?altitude=35787',
])
  assert.equal(readGoal(hash), defaultGoal)
assert.equal(readProgress('#/lab'), startPhase)
assert.deepEqual(readTransfer('#/lab?experiment=transfer'), {
  task: geo,
  angle: null,
  phase: 0,
})
assert.deepEqual(
  readTransfer('#/lab?experiment=transfer&from=37000&to=38000'),
  { task: geo, angle: null, phase: 0 },
)
for (const v of ['-1', '0x10', '60.000002', '2e1', 'NaN', 'Infinity', ''])
  assert.equal(readTransfer('#/lab?tilt=' + v).task.plane, geo.plane)
assert.equal(readTransfer('#/lab?tilt=0&split=1').angle, null)
assert.equal(readTransfer('#/lab?from=400&to=400&coast=91').phase, 0)
assert.equal(
  readTransfer('#/lab?from=400&to=400&coast=91&tilt=5&split=0').angle,
  0,
)
assert.equal(flightClock(3599.8), '01:00:00')
assert.equal(flightClock(3 * 3600 + 7 * 60 + 9.24), '03:07:09')
assert.equal(flightClock(0), '00:00:00')
const earth = await sharp('public/images/lab/transfer-earth.webp')
  .ensureAlpha()
  .extractChannel('alpha')
  .raw()
  .toBuffer({ resolveWithObject: true })
assert.equal(earth.info.width, 1000)
assert.equal(earth.info.height, 1000)
let minEdge = Infinity,
  maxEdge = -Infinity
for (let i = 0; i < earth.data.length; i++) {
  const r = Math.hypot((i % 1000) - 499.5, Math.floor(i / 1000) - 499.5)
  if (earth.data[i] >= 240) maxEdge = Math.max(maxEdge, r)
  if (earth.data[i] < 240) minEdge = Math.min(minEdge, r)
}
assert.ok(minEdge > 477 && maxEdge < 483, JSON.stringify({ minEdge, maxEdge }))

let seed = 42026
const random = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 2 ** 32
const near = (a, b, tolerance = 1e-9) =>
  assert.ok(Math.abs(a - b) < tolerance, a + ' ≠ ' + b)
const radius = 6378.137,
  mu = 398600.4418
const d = Math.PI / 180,
  sn = Math.sin(18 * d),
  cs = Math.cos(18 * d)
const goals = [
  ...choices,
  ...Array.from({ length: 500 }, () => 800 + Math.floor(random() * 34987)),
]
let states = 0,
  peak = 0
for (const goal of goals) {
  const fig = previewPlan(goal),
    { plan } = fig
  const p = radius + 400,
    q = radius + goal,
    a = (p + q) / 2,
    b = Math.sqrt(p * q)
  const e = (q - p) / (p + q)
  near(fig.radius / radius, fig.scale)
  near(
    plan.first.deltaV,
    Math.sqrt(mu / p) * (Math.sqrt((2 * q) / (p + q)) - 1),
  )
  near(
    plan.second.deltaV,
    Math.sqrt(mu / q) * (1 - Math.sqrt((2 * p) / (p + q))),
  )
  near(plan.guides.coastTime, Math.PI * Math.sqrt(a ** 3 / mu), 1e-8)
  assert.ok(fig.path.includes(' -18 0 0 '))
  for (const datum of [0, 100]) {
    const v = fig.position(datum)
    for (const i of [0, 1])
      near(v.point[i], (datum === 0 ? fig.initial : fig.final)[i])
    near(v.altitude, datum === 0 ? 400 : goal, 1e-8)
  }
  for (const phase of [
    0,
    46,
    66.48,
    100,
    ...Array.from({ length: 17 }, () => Math.round(random() * 1e4) / 100),
  ]) {
    const chart = goalHash(
      goal,
      new URLSearchParams(
        'experiment=transfer&altitude=9&from=400&part=abc&coast=15',
      ),
      phase,
    )
    assert.equal(readGoal(chart), goal)
    assert.equal(readProgress(chart), phase)
    assert.equal(readExperiment(chart), undefined)
    const settings = { task: plan.input, angle: null, phase }
    const href = transferHash(
      settings,
      new URLSearchParams(chart.split('?')[1]),
    )
    assert.deepEqual(readTransfer(href), settings)
    assert.ok(href.includes('part=abc') && !href.includes('altitude'))
    const {
      elapsed,
      speed,
      altitude,
      point: [u, v],
    } = fig.position(phase)
    assert.ok(u >= 0 && u <= 764 && v >= 0 && v <= 496)
    const x = (-cs * (u - origin[0]) + sn * (v - origin[1])) / fig.scale
    const y =
      (sn * (u - origin[0]) + cs * (v - origin[1])) /
      (fig.scale * Math.sin(38 * d))
    const r = Math.hypot(x, y)
    near(((x + a * e) / a) ** 2 + (y / b) ** 2, 1, 2e-12)
    near(altitude, r - radius, 1e-7)
    near((speed * speed) / 2 - mu / r, -mu / (2 * a))
    const E = Math.atan2(Math.max(0, y) / b, x / a + e)
    const dt = (E - e * Math.sin(E)) * Math.sqrt(a ** 3 / mu) - elapsed
    peak = Math.max(peak, Math.abs(dt))
    near(dt, 0, 1e-7)
    const rep = transferReport(settings.task, 0, settings.phase)
    near(rep.state.radius, r, 1e-7)
    near(rep.state.speed, speed)
    near(rep.elapsed, elapsed)
    states++
  }
}
for (let i = 0; i < 1000; i++) {
  const plane = Math.round(random() * 600000) / 10000,
    low = 200 + Math.floor(random() * 35801),
    high = 36001 + Math.floor(random() * 44000)
  const task = {
    initial: i % 2 ? low : high,
    target: i % 2 ? high : low,
    plane,
  }
  const s = {
    task,
    angle: i % 3 === 0 ? null : i % 3 === 1 ? 0 : plane,
    phase: Math.round(random() * 10000) / 100,
  }
  assert.deepEqual(readTransfer(transferHash(s)), s)
}
console.log(
  'Experiment directory:',
  experiments.length,
  'search routes;',
  goals.length,
  'orbits;',
  states,
  'projected states vs energy, time-of-flight & 3D export; max Δt',
  peak,
  's; limb',
  minEdge.toFixed(2),
  '..',
  maxEdge.toFixed(2),
  'px',
)
