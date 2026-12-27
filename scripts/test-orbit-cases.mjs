import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import ts from 'typescript'
import {loadTypeScript} from './load-typescript.mjs'

const {EARTH_MU: mu, EARTH_RADIUS: R, orbitElements} = loadTypeScript('src/orbit.ts')
const {
  defaultMission: leo, missionState, earthFixed, EARTH_J2, EARTH_ROTATION, DEG,
  sunSynchronousInclination, rotatePerifocal,
} = loadTypeScript('src/orbitMission.ts')
const {
  orbitEvents, observation, projectedTrack, synchronousAltitude, longitudeStep, observationReport, groundTrackCSV,
} = loadTypeScript('src/orbitObservation.ts')
const {transferPlan, splitSearch, transferReport} = loadTypeScript('src/orbitTransfer.ts')
const {
  criticalInclination, quadrupoleAcceleration, integrateDrift, secularDrift, driftReport, solarDrift,
} = loadTypeScript('src/orbitDrift.ts')

let count = 0
function test(label, check) {
  check()
  count++
  console.log('PASS', label)
}
function close(a, b, tolerance = 1e-9) {
  assert.ok(Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tolerance, `${a} vs ${b}, tolerance ${tolerance}`)
}
const dot = (a, b) => a.reduce((s, value, i) => s + value * b[i], 0)
const cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d]
const subtract = (v, w) => v.map((x, i) => x - w[i])
const norm = a => Math.hypot(...a)
const unit = a => a.map(x => x / norm(a))
const phase = x => Math.atan2(Math.sin(x), Math.cos(x))
const serialized = record => {
  const copy = JSON.parse(JSON.stringify(record))
  const inspect = value => {
    if (typeof value === 'number') assert.ok(Number.isFinite(value))
    else if (value !== null && typeof value === 'object') Object.values(value).forEach(inspect)
  }
  inspect(record)
  return copy
}
const geo = {...leo, perigee: synchronousAltitude, apogee: synchronousAltitude, inclination: 0}
const heo = {...leo, perigee: 600, apogee: 39700, argPerigee: 270, inclination: criticalInclination}
const polar = {...leo, perigee: 800, apogee: 800, inclination: 90, raan: 0}
const extreme = {...leo, perigee: 200, apogee: 80000, argPerigee: 65, inclination: 143, raan: 179, meanAnomaly: 49}
const period = c => orbitElements(c.perigee, c.apogee).period

test('Event times agree with Cartesian node, latitude-extremum and radial roots in all three revolutions', () => {
  for (const c of [leo, heo, extreme, polar, {...extreme, inclination: 0}, {...leo, meanAnomaly: 360}]) {
    const T = period(c)
    const events = orbitEvents(c)
    assert.equal(events.length, (c.inclination === 0 ? 0 : 4) + (c.perigee === c.apogee ? 0 : 2))
    for (const {kind, time} of events) {
      assert.ok(time >= 0 && time < T)
      const f = t => {
        const {position: r, velocity: v} = missionState(c, t)
        if (kind === 'ascending' || kind === 'descending') return r[2]
        if (kind === 'north' || kind === 'south') return v[2] * dot(r, r) - r[2] * dot(r, v)
        return dot(r, v)
      }
      const ascending = ['ascending', 'south', 'periapsis'].includes(kind)
      for (let lap = 0; lap < 3; lap++) {
        const t = time + T * lap
        let lo = t - 22, hi = t + 17
        assert.equal(f(lo) < 0, ascending)
        assert.equal(f(hi) > 0, ascending)
        for (let j = 0; j < 42; j++) {
          const mid = (lo + hi) / 2
          if ((f(mid) < 0) === ascending) lo = mid
          else hi = mid
        }
        close(t, (lo + hi) / 2, 1e-7)
      }
    }
  }
  assert.deepEqual(orbitEvents(geo), [])
  assert.equal(orbitEvents(leo)[0].time, 0)
  assert.equal(orbitEvents({...leo, meanAnomaly: 360})[0].time, 0)
})

test('Rotating spherical footprint speed agrees with a central difference, including polar passages and GEO', () => {
  for (const c of [leo, geo, heo, polar, extreme]) {
    const T = period(c)
    const projected = t => unit(earthFixed(missionState(c, t).position, t)).map(x => R * x)
    const dt = .025
    for (const t of [0, T / 4, .34 * T, 1.23 * T, ...orbitEvents(c).map(e => e.time)]) {
      const speed = norm(subtract(projected(t + dt), projected(t - dt))) / (2 * dt)
      const a = observation(c, t)
      close(a.groundSpeed, speed, 3e-7)
      const b = observation(c, t + T)
      if (a.longitude !== null && b.longitude !== null) {
        close(phase((b.longitude - a.longitude) * DEG) / DEG, longitudeStep(T), 1e-8)
      }
    }
  }
  close(observation(geo, 1.3 * period(geo)).groundSpeed, 0, 1e-13)
  close(longitudeStep(period(geo)), 0)
  close(period(geo), 2 * Math.PI / EARTH_ROTATION)
  assert.equal(observation(polar, period(polar) / 4).longitude, null)
})

test('Map clipping joins both sides of the date line and uses opposite longitude limits at each pole', () => {
  for (const c of [
    leo, {...polar, raan: 180}, polar, {...extreme, inclination: 90}, heo, extreme,
    {...extreme, inclination: 90.000001}, {...extreme, inclination: 89.999999},
  ]) {
    const tracks = projectedTrack(c)
    assert.equal(tracks.length, 3)
    for (let lap = 0; lap < 3; lap++) {
      const segments = tracks[lap]
      close(segments[0][0].time, lap * period(c))
      close(segments.at(-1).at(-1).time, (lap + 1) * period(c))
      let poles = 0
      for (const [i, segment] of segments.entries()) {
        for (const [k, point] of segment.entries()) {
          assert.ok(Math.abs(point.longitude) <= 180 && Math.abs(point.latitude) <= 90)
          if (k) assert.ok(Math.abs(point.longitude - segment[k - 1].longitude) <= 4.0001)
        }
        if (!i) continue
        const a = segments[i - 1].at(-1), b = segment[0]
        close(a.time, b.time)
        close(a.latitude, b.latitude)
        if (Math.abs(a.longitude - b.longitude) > 350) {
          close(Math.abs(a.longitude), 180)
          close(a.longitude, -b.longitude)
        } else {
          close(Math.abs(a.latitude), 90, 1e-8)
          close(Math.abs(a.longitude - b.longitude), 180, 1e-8)
          poles++
        }
      }
      assert.equal(poles, c.inclination === 90 ? 2 : 0)
    }
  }
})

test('Time-series CSV preserves 721 samples with six pole longitudes left blank, JSON preserves the convention', () => {
  const rows = groundTrackCSV(polar).split('\n')
  assert.equal(rows.length, 722)
  assert.match(rows[0], /east_lon_deg,ground_speed_km_s$/)
  const data = rows.slice(1).map(row => row.split(','))
  assert.equal(data.filter(row => row[8] === '').length, 6)
  close(Number(data.at(-1)[0]), 3 * period(polar), 1e-6)
  close(Number(data[60][7]), 90)
  assert.equal(data[60][8], '')
  const record = serialized(observationReport(polar, period(polar) / 4))
  assert.equal(record.subSatellite.longitude, null)
  close(record.subSatellite.groundSpeed, Number(data[60][9]), 1e-8)
  assert.equal(record.eventsFirstRevolution.length, 4)
})

test('Published 300 km / 28.6° LEO to 42,164 km radius examples agree within printed precision', () => {
  // https://orbital-mechanics.space/orbital-maneuvers/plane-change-example/
  const input = {initial: 300, target: 42164 - R, plane: 28.6}
  const full = transferPlan(input, input.plane), atHigh = transferPlan(input, 0)
  close(full.total, 6.469, .0006)
  close(atHigh.total, 4.258, .0006)
  close(atHigh.strategies.coplanar, 3.893, .0006)
  close(splitSearch(input).best.total, 4.233, .0006)
})

const standard = {initial: 400, target: 35786, plane: 28.5}
const tasks = [standard, {initial: 200, target: 80000, plane: 60},
  {initial: 399, target: 400, plane: 14.5}, {initial: 800, target: 33000, plane: 0},
  {initial: 18000, target: 22000, plane: .005}]

function independentCost({initial, target, plane}, split) {
  const r1 = R + initial, r2 = R + target
  // Angular momentum from equal specific energies at the two turning radii.
  const h = Math.sqrt(2 * mu * r1 * r2 / (r1 + r2))
  const cost = (r, a) => Math.hypot(h / r * Math.sin(a * DEG), h / r * Math.cos(a * DEG) - Math.sqrt(mu / r))
  return cost(r1, split) + cost(r2, plane - split)
}

test('Split search beats an independent dense angular sweep and retains direction symmetry', () => {
  for (const input of tasks) {
    const {initial, target, plane} = input
    const {best} = splitSearch(input)
    const reverse = splitSearch({initial: target, target: initial, plane}).best
    close(best.total, independentCost(input, best.angle))
    close(best.total, reverse.total)
    if (plane > .01) close(best.angle + reverse.angle, plane, 2e-5)
    for (let k = 0; k <= 30000; k++) {
      assert.ok(best.total <= independentCost(input, plane * k / 30000) + 1e-11)
    }
  }
  const {best} = splitSearch(standard)
  close(best.angle, 2.2311257, 2e-6)
  close(best.total, 4.19629709, 1e-8)
})

test('Ascending and descending half-ellipses meet both circles, with signed local impulses matching vector differences', () => {
  for (const original of tasks) {
    for (const input of [original, {...original, initial: original.target, target: original.initial}]) {
      const {initial, target, plane} = input
      for (const split of [0, plane / 3, plane]) {
        const plan = transferPlan(input, split)
        const start = missionState(plan.config, 0), end = missionState(plan.config, plan.guides.coastTime)
        close(norm(subtract(start.position, [R + initial, 0, 0])), 0, 2e-8)
        close(norm(subtract(end.position, [-R - target, 0, 0])), 0, 2e-8)
        const circular = (r, inc, sign) => [0, Math.cos(inc * DEG), Math.sin(inc * DEG)].map(x => x * sign * Math.sqrt(mu / r))
        const v1 = circular(R + initial, plan.guides.initialInclination, 1)
        const v2 = circular(R + target, plan.guides.finalInclination, -1)
        for (const [before, after, r, burn] of [
          [v1, start.velocity, start.position, plan.first],
          [end.velocity, v2, end.position, plan.second],
        ]) {
          const vector = subtract(after, before)
          close(norm(vector), burn.deltaV)
          close(dot(unit(before), vector), burn.along)
          close(dot(unit(cross(r, before)), vector), burn.normal)
          close(dot(unit(r), vector), 0)
        }
        close(plan.total, independentCost(input, split))
        const record = serialized(transferReport(input, split, 100))
        close(record.elapsed, plan.guides.coastTime)
        close(record.state.radius, R + target)
      }
    }
  }
})

test('Equal radii collapse to a single plane change or no maneuver', () => {
  for (const plane of [0, 1e-8, 15, 60]) {
    const input = {initial: 400, target: 400, plane}
    const plan = transferPlan(input, plane / 2)
    close(plan.guides.coastTime, 0)
    close(plan.total, 2 * Math.sqrt(mu / (R + 400)) * Math.sin(plane * DEG / 2), 1e-14)
    close(plan.total, splitSearch(input).best.total)
    close(plan.second.deltaV, 0)
    close(plan.first.angle, plane)
  }
})

test('Cartesian J2 acceleration matches the gradient of the quadrupole potential', () => {
  const potential = r => mu * EARTH_J2 * R ** 2 / (2 * norm(r) ** 3) * (1 - 3 * (r[2] / norm(r)) ** 2)
  for (const r of [[6950,0,0], [0,0,7523], [-5750,2229,7399], [26804,-43086,11581]]) {
    const gradient = r.map((_, i) => {
      const shifted = d => potential(r.map((x, k) => k === i ? x + d : x))
      return (shifted(.05) - shifted(-.05)) / .1
    })
    close(norm(subtract(gradient, quadrupoleAcceleration(r))), 0, 2e-14)
  }
})

test('Averaged Cartesian perturbations reproduce nodal and apsidal rates, including both equatorial directions', () => {
  const retro = {...heo, inclination: 180 - criticalInclination}
  for (const c of [leo, polar, geo, heo, retro, extreme, {...extreme, inclination: 0}, {...extreme, inclination: 180}]) {
    const result = secularDrift(c, 180)
    const measured = integrateDrift(c, 512)
    for (const key of ['node', 'apsidal']) {
      if (result[key] === null) assert.equal(measured[key], null)
      else close(measured[key], result[key], 5e-11)
    }
    const a = rotatePerifocal([0, 0, 1], c), b = rotatePerifocal([0, 0, 1], result.comparison)
    close(result.separation, Math.atan2(norm(cross(a, b)), dot(a, b)) / DEG)
    if (result.equatorial) {
      assert.equal(result.node, null)
      close(result.separation, 0)
      if (c.apogee > c.perigee) {
        const longitude = orbit => {
          const [x, y] = rotatePerifocal([1, 0, 0], orbit)
          return Math.atan2(y, x)
        }
        close(phase(longitude(result.comparison) - longitude(c) - 180 * measured.apsidal * DEG), 0)
        assert.equal(Math.sign(result.apsidal), c.inclination === 0 ? 1 : -1)
      }
    }
    if (c.apogee === c.perigee) assert.equal(result.apsidal, null)
  }
  close(integrateDrift(heo, 512).apsidal, 0, 1e-12)
  close(integrateDrift(retro, 512).apsidal, 0, 1e-12)
  assert.ok(Math.abs(integrateDrift(heo, 32).apsidal) > 1e-7)
  const record = serialized(driftReport(heo, 30))
  close(record.check.fine.apsidal, record.result.apsidal)
  assert.equal(record.check.coarse.samples, 32)
  assert.equal(record.check.fine.samples, 512)
})

test('Solar-synchronous target, full nodal rotation and coordinate degeneracies remain distinct', () => {
  const sun = {...leo, perigee: 700, apogee: 700, inclination: sunSynchronousInclination(700, 700)}
  close(secularDrift(sun, 30).node, solarDrift)
  close(secularDrift(polar, 180).node, 0)
  assert.equal(secularDrift(geo, 30).sso, null)
  assert.equal(secularDrift(geo, 30).node, null)
  assert.equal(secularDrift(geo, 30).apsidal, null)
  const days = 360 / Math.abs(secularDrift(leo, 30).node)
  const result = secularDrift(leo, days)
  close(Math.abs(result.comparison.raan - leo.raan), 360)
  close(result.separation, 0)
})

test('Non-finite or physically inadmissible inputs reject before calculation', () => {
  for (const call of [
    () => orbitEvents({...leo, inclination: 181}), () => projectedTrack({...leo, perigee: 12}),
    () => transferPlan(standard, -1), () => transferPlan(standard, 28.6),
    () => splitSearch({...standard, target: 80001}), () => splitSearch({...standard, target: NaN}),
    () => transferPlan({...standard, target: 75000, initial: 38000}, 0),
    () => transferReport(standard, 0, 101), () => secularDrift(leo, Infinity),
    () => integrateDrift(heo, 0), () => integrateDrift(leo, 9000),
  ]) assert.throws(call, RangeError)
})


test('Range controls expose exact preset values for visual and assistive technologies', () => {
  const ui = ts.transpileModule(readFileSync('src/orbitLabUI.tsx','utf8'), {
    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX},
  })
  const builtin = createRequire(import.meta.url), uiExports = {}
  new Function('require','exports',ui.outputText)(builtin, uiExports)
  for (const value of [35786, synchronousAltitude, criticalInclination, splitSearch(standard).best.angle]) {
    const markup = renderToStaticMarkup(createElement(uiExports.Field, {
      name: 'Test', step: 10, unit: 'km', value, min: 0, max: 80000, onChange: () => {},
    }))
    const range = markup.match(/<input[^>]+type="range"[^>]*>/)?.[0]
    assert.ok(range)
    assert.ok(range.includes('step="any"'))
    assert.ok(range.includes(`value="${value}"`))
    assert.ok(range.includes(`aria-valuetext="${Number(value.toFixed(5))}km"`))
  }
})

console.log(`Validated ${count} orbit laboratory groups with independent geometry, optimization, quadrature and export checks.`)
