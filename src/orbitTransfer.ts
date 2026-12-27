import {EARTH_MU, EARTH_RADIUS} from './orbit'
import {DEG, defaultMission, hohmannTransfer, missionState, type MissionOrbit} from './orbitMission'

export interface TransferInput {
  initial: number
  target: number
  plane: number
}

export interface TransferGuides {
  from: number
  to: number
  initialInclination: number
  finalInclination: number
  coastTime: number
}

function endpointSpeeds({initial, target, plane}: TransferInput) {
  const low = Math.min(initial, target)
  if (low > 36000) throw new RangeError('较低圆轨道高度须在 36,000 km 以内')
  const comparison = hohmannTransfer(low, Math.max(initial, target), plane)
  const {v1, v2, vp, va} = comparison
  const direct = comparison.r1 === comparison.r2
  const descending = !direct && initial > target
  return {
    comparison, descending, direct,
    before1: descending ? v2 : v1, after1: direct ? v1 : descending ? va : vp,
    before2: direct ? v1 : descending ? vp : va, after2: descending ? v1 : v2,
  }
}

function magnitude(before: number, after: number, angle: number) {
  // Equivalent to the cosine law, stable for coincident radii and small plane changes.
  return Math.hypot(after - before, 2 * Math.sqrt(before * after) * Math.sin(angle * DEG / 2))
}

function burn(before: number, after: number, signedAngle: number) {
  const theta = signedAngle * DEG
  return {
    before, after, angle: Math.abs(signedAngle), deltaV: magnitude(before, after, signedAngle),
    along: after * Math.cos(theta) - before, normal: after * Math.sin(theta),
  }
}

/** Rotate about the common inertial x-axis. The local normal component has the opposite
 *  sign at the second impulse because the spacecraft is at the opposite end of that axis. */
export function transferPlan(input: TransferInput, split: number) {
  const {initial, target, plane} = input
  const {comparison, descending, direct, before1, after1, before2, after2} = endpointSpeeds(input)
  if (!Number.isFinite(split) || split < 0 || split > plane) throw new RangeError('首次脉冲夹角超出总夹角')
  const angle = direct ? plane : split
  const sign = descending ? 1 : -1
  const first = burn(before1, after1, sign * angle)
  const second = burn(before2, after2, -sign * (plane - angle))
  const guides: TransferGuides = {
    from: initial, to: target, initialInclination: descending ? 0 : plane,
    finalInclination: descending ? plane : 0, coastTime: direct ? 0 : comparison.coastTime,
  }
  const config: MissionOrbit = {
    ...defaultMission, raan: 0,
    perigee: Math.min(initial, target), apogee: Math.max(initial, target),
    inclination: guides.initialInclination + sign * angle,
    argPerigee: descending ? 180 : 0, meanAnomaly: descending ? 180 : 0,
  }
  return {
    input, first, second, total: first.deltaV + second.deltaV,
    config, guides, direct, descending, semiMajorAxis: comparison.a,
    strategies: {
      separateLow: comparison.lowPlaneTotal, separateHigh: comparison.highPlaneTotal,
      combinedHigh: comparison.combinedTotal, coplanar: comparison.coplanarTotal,
    },
  }
}

/** Search only the fixed, diametrically opposed, tangential two-impulse family.
 *  Refine local minima of the 240-bin scan, also searching the two boundary bins. */
export function splitSearch(input: TransferInput) {
  const {plane} = input
  const {direct, before1, after1, before2, after2} = endpointSpeeds(input)
  const cost = (angle: number) => magnitude(before1, after1, angle) + magnitude(before2, after2, plane - angle)
  const point = (angle: number) => ({angle, total: cost(angle)})
  if (direct || !plane) return {best: point(plane), samples: [point(plane)]}
  const count = 240
  const samples = Array.from({length: count + 1}, (_, i) => point(plane * (i / count)))
  let best = samples.reduce((a, b) => a.total <= b.total ? a : b)
  const k = (Math.sqrt(5) - 1) / 2
  for (let i = 0; i <= count; i++) {
    if (samples[i].total > samples[i - 1]?.total || samples[i].total > samples[i + 1]?.total) continue
    let l = samples[Math.max(0, i - 1)].angle
    let r = samples[Math.min(count, i + 1)].angle
    for (let j = 0; j < 44; j++) {
      const a = l + (1 - k) * (r - l)
      const b = l + k * (r - l)
      if (cost(a) < cost(b)) r = b
      else l = a
    }
    const candidate = point((l + r) / 2)
    if (candidate.total < best.total) best = candidate
  }
  return {best, samples}
}

export function transferReport(input: TransferInput, split: number, phase: number) {
  if (!Number.isFinite(phase) || phase < 0 || phase > 100) throw new RangeError('滑行比例超出范围')
  const plan = transferPlan(input, split)
  const elapsed = phase / 100 * plan.guides.coastTime
  return {
    format: 'orbital-transfer-study', version: 2,
    model: 'Two circular orbits. Instantaneous velocity changes about a common nodal line. Half-ellipse coast or a direct turn for equal radii.',
    units: {length: 'km', time: 's', speed: 'km/s', angles: 'deg', mu: 'km^3/s^2'},
    constants: {earthRadius: EARTH_RADIUS, mu: EARTH_MU},
    frame: 'Burn components follow the velocity and orbit normal immediately before each impulse. Inertial departure at +X, arrival at −X for nonzero coast. State during coast excludes the arrival impulse.',
    initialAltitude: input.initial, targetAltitude: input.target, planeAngleDeg: input.plane,
    result: plan, elapsed, state: missionState(plan.config, elapsed),
    search: {method: '240 equal bins with local golden-section refinement, fixed nodes only', best: splitSearch(input).best},
  }
}
