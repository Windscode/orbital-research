import {EARTH_MU, EARTH_RADIUS, orbitElements} from './orbit'
import {
  DEG, EARTH_J2, degPerDay, j2Rates, missionState, rotatePerifocal,
  sunSynchronousInclination, validateMission, type MissionOrbit, type Vector3,
} from './orbitMission'

export const criticalInclination = Math.acos(1 / Math.sqrt(5)) / DEG
export const solarDrift = 360 / 365.2422

const cross = ([a, b, c]: Vector3, [d, e, f]: Vector3): Vector3 =>
  [b * f - c * e, c * d - a * f, a * e - b * d]
const dot = (a: Vector3, b: Vector3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/** Perturbation alone. The unperturbed two-body acceleration contributes no torque or e-vector change. */
export function quadrupoleAcceleration([x, y, z]: Vector3): Vector3 {
  const r = Math.hypot(x, y, z)
  const multiplier = 1.5 * EARTH_J2 * EARTH_MU * EARTH_RADIUS ** 2 / r ** 5
  const zFactor = 5 * (z / r) ** 2
  return [
    multiplier * x * (zFactor - 1), multiplier * y * (zFactor - 1), multiplier * z * (zFactor - 3),
  ]
}

/** One-orbit first-order rate check, distinct from the closed-form secular rates.
 *  Average the physical perturbation along a Kepler reference ellipse. Midpoints in E
 *  are weighted by dM/dE = 1 − e cos(E), so this is a time average.
 */
export function integrateDrift(c: MissionOrbit, samples: number) {
  validateMission(c)
  if (!Number.isInteger(samples) || samples < 8 || samples > 8192) throw new RangeError('无效积分点数')
  const {e} = orbitElements(c.perigee, c.apogee)
  const equatorial = c.inclination === 0 || c.inclination === 180
  const peri = rotatePerifocal([1, 0, 0], c)
  let node = 0, apsidal = 0
  for (let j = 0; j < samples; j++) {
    const E = 2 * Math.PI * (j + 0.5) / samples
    const weight = (1 - e * Math.cos(E)) / samples
    const {position: r, velocity: v} = missionState({...c, meanAnomaly: (E - e * Math.sin(E)) / DEG}, 0)
    const a = quadrupoleAcceleration(r)
    const h = cross(r, v)
    const dh = cross(r, a)
    const dNode = equatorial ? 0 : (h[0] * dh[1] - h[1] * dh[0]) / (h[0] ** 2 + h[1] ** 2)
    node += dNode * weight
    if (e === 0) continue
    const ah = cross(a, h), vh = cross(v, dh)
    const de = ah.map((x, k) => (x + vh[k]) / EARTH_MU) as Vector3
    const rotation = cross(peri, de)
    // At the equator use the inertial longitude of periapsis. No node is introduced.
    const rate = equatorial ? rotation[2] / e
      : (dot(h, rotation) / e - h[2] * dNode) / Math.hypot(...h)
    apsidal += rate * weight
  }
  return {
    samples, node: equatorial ? null : degPerDay(node),
    apsidal: e === 0 ? null : degPerDay(apsidal),
  }
}

export function secularDrift(c: MissionOrbit, days: number) {
  if (!Number.isFinite(days) || days < 0 || days > 365) throw new RangeError('漂移时间超出范围')
  const rates = j2Rates(c)
  const equatorial = c.inclination === 0 || c.inclination === 180
  // Match the actual eccentricity used by the Cartesian rate calculation.
  const circular = orbitElements(c.perigee, c.apogee).e === 0
  const direction = c.inclination === 180 ? -1 : 1
  const node = equatorial ? null : degPerDay(rates.node)
  const apsidal = circular ? null : degPerDay(equatorial
    ? rates.node + direction * rates.periapsis : rates.periapsis)
  const deltaNode = (node ?? 0) * days
  const sine = Math.sin(c.inclination * DEG) * Math.sin(deltaNode * DEG / 2)
  const separation = 2 * Math.asin(Math.min(1, Math.abs(sine))) / DEG
  const comparison: MissionOrbit = {
    ...c, raan: c.raan + deltaNode,
    argPerigee: c.argPerigee + (equatorial ? direction : 1) * (apsidal ?? 0) * days,
  }
  const sso = sunSynchronousInclination(c.perigee, c.apogee)
  return {
    equatorial, circular, node, apsidal, separation, comparison,
    apsidalElement: equatorial ? 'inertialLongitude' : 'argumentOfPeriapsis',
    sso: sso === 180 ? null : sso,
  }
}

export function driftReport(c: MissionOrbit, days: number) {
  return {
    format: 'orbital-j2-study', version: 1, config: c, days,
    constants: {earthRadius: EARTH_RADIUS, mu: EARTH_MU, J2: EARTH_J2, solarTarget: solarDrift},
    units: {length: 'km', angles: 'deg', day: '86400 s', rates: 'deg/day', mu: 'km^3/s^2'},
    model: 'First-order secular rates only. Comparison is the orbit geometry, not a propagated state. Undefined angles have null rates. Separation measures angular momentum directions.',
    result: secularDrift(c, days),
    check: {
      method: 'Time-averaged angular momentum and eccentricity vector derivatives due to Cartesian J2 acceleration. Eccentric anomaly midpoint quadrature with dM/dE weighting.',
      coarse: integrateDrift(c, 32), fine: integrateDrift(c, 512),
    },
  }
}
