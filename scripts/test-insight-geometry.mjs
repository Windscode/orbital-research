import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadTypeScript as load } from './load-typescript.mjs'
const d = JSON.parse(readFileSync('public/data/insight/arm.json', 'utf8'))
const {
  slerp,
  armMoments,
  armAt,
  reference,
  separation,
  joints,
  locations,
  lookDirection,
  subtract,
  armCsv,
  surveyCsv,
} = load('src/insight/geometry.ts')
const { readSettings, signalAddress, defaults } = load('src/insight/state.ts')
const parts = JSON.parse(readFileSync('public/models/insight.json')).parts
for (const [name, id] of Object.values(locations))
  assert.ok(
    parts.some((p) => p.id === id),
    name,
  )
const near = (a, b, tol = 1e-12) =>
  assert.ok(Math.abs(a - b) <= tol, 'expected ' + b + ' got ' + a)
assert.equal(armMoments(d)[defaults.moment].utc, d.utc)
assert.equal(armMoments(d).length, 8)
let worst = 0,
  n = 0
for (const point of d.kinematics.checkpoints) {
  const { points } = armAt(d, point.fraction)
  for (const [key, ref] of Object.entries(point.sm)) {
    worst = Math.max(worst, Math.hypot(...subtract(ref, points[key])))
    n++
  }
}
assert.equal(n, 70)
assert.ok(worst < 1e-11)
const pose = armAt(d, armMoments(d)[3].fraction)
for (const key of Object.keys(joints)) {
  near(
    Math.hypot(...subtract(pose.points[key], d.mechanicalCoordinates[key])),
    0,
  )
}
const a = armAt(d, 0),
  b = armAt(d, 1)
for (const [key, value] of Object.entries(d.endpointDifferenceM)) {
  near(Math.hypot(...subtract(b.points[key], a.points[key])), value)
}
near(
  slerp(
    [
      [1, 0, 0, 0],
      [-1, 0, 0, 0],
    ],
    0.3,
  )[0],
  1,
)
near(
  slerp(
    [
      [1, 0, 0, 0],
      [0, 0, 0, 1],
    ],
    0.5,
  )[3],
  Math.SQRT1_2,
)
assert.throws(() => armAt(d, 1.0001))
assert.throws(() => armAt(d, NaN))
const cycle = structuredClone(d)
cycle.kinematics.links.shoulder.parent = 'elbow'
assert.throws(() => armAt(cycle, 0.2))
assert.deepEqual(
  new Set(Object.keys(d.survey.coordinates)),
  new Set(Object.keys(locations)),
)
const closure = Math.max(
  ...Object.keys(locations).map((p) => reference(d, p).closure),
)
near(closure, d.survey.largestCoordinateResidualM)
near(
  separation(d, 'seisGround', 'shoulder').horizontal,
  d.survey.seisFromShoulderSiteHorizontalM,
)
near(separation(d, 'seisGround', 'wtsGround').horizontal, 0.0649339664582412)
near(
  separation(d, 'seisGround', 'hp3Ground').horizontal,
  d.survey.hp3OriginalFromSeisSiteHorizontalM,
)
near(separation(d, 'seisGround', 'seisGround').horizontal, 0)
for (const beam of Object.values(d.radiometer)) {
  assert.equal(beam.boundaries.length, 18)
  const axis = lookDirection(d, beam.axis)
  near(axis.deck, beam.depressionDegFromDeck)
  assert.ok(Math.abs(axis.down - axis.deck) > 3.5)
  for (const v of beam.boundaries) {
    const ray = lookDirection(d, v)
    near(Math.hypot(...ray.local), 1)
  }
}
const state = {
  ...defaults,
  panel: 'site',
  from: 'seisHook',
  to: 'riseWest',
  joint: 'blade',
  moment: 7,
}
assert.deepEqual(readSettings(signalAddress(state)), state)
assert.deepEqual(
  readSettings('?from=toString&to=__proto__&joint=constructor&moment=x'),
  defaults,
)
for (const [csv, rows, cols] of [
  [surveyCsv(d), 22, 14],
  [armCsv(d), 65, 11],
]) {
  const data = csv.trim().split('\r\n')
  assert.equal(data.length, rows)
  assert.ok(
    data.every((l) => l.split(',').length === cols && !/NaN|undefined/.test(l)),
  )
}
console.log({
  checkpoints: n,
  maxErrorMetres: worst,
  surveyPoints: 21,
  tableClosureMetres: closure,
})
