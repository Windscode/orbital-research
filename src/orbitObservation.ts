import { EARTH_MU, EARTH_RADIUS, orbitElements } from './orbit'
import {
  DEG, EARTH_ROTATION, earthFixed, missionReport, missionState, subSatellite, validateMission,
  type MissionOrbit,
} from './orbitMission'

const turn = 2 * Math.PI
const wrap = (a: number) => ((a + 180) % 360 + 360) % 360 - 180
export const synchronousAltitude = Math.cbrt(EARTH_MU / EARTH_ROTATION ** 2) - EARTH_RADIUS

/** Compare consecutive passages through a fixed inertial direction, using the shortest signed longitude offset. */
export const longitudeStep = (period: number) => wrap(-EARTH_ROTATION * period / DEG)

export function observation(c: MissionOrbit, time: number) {
  const state = missionState(c, time)
  const {position, velocity, radius} = state
  const [x, y, z] = position
  const [vx, vy, vz] = velocity
  const relativeX = vx + EARTH_ROTATION * y
  const relativeY = vy - EARTH_ROTATION * x
  // The horizontal component of the rotating velocity is projected to the spherical surface.
  const groundSpeed = EARTH_RADIUS * Math.hypot(
    y * vz - z * relativeY, z * relativeX - x * vz, x * relativeY - y * relativeX,
  ) / (radius * radius)
  const point = subSatellite(position, time)
  return {
    state, groundSpeed, latitude: point.latitude,
    longitude: Math.hypot(x, y) <= 1e-12 * radius ? null : point.longitude,
  }
}

const eventNames = {
  ascending: '升交点', descending: '降交点', north: '最北点', south: '最南点',
  periapsis: '近地点', apoapsis: '远地点',
}
export type Passage = {kind: keyof typeof eventNames; label: string; time: number}

/** The first passage of each distinct event in [0,T). Labels may share an instant. */
export function orbitEvents(c: MissionOrbit): Passage[] {
  validateMission(c)
  const {e, period} = orbitElements(c.perigee, c.apogee)
  const events: Passage[] = []
  const add = (kind: Passage['kind'], anomaly: number) => {
    const nu = anomaly * DEG
    const E = Math.atan2(Math.sqrt(1 - e * e) * Math.sin(nu), e + Math.cos(nu))
    const elapsed = (E - e * Math.sin(E) - c.meanAnomaly * DEG) / turn
    const phase = elapsed - Math.floor(elapsed)
    const time = Math.min(phase, 1 - phase) < 1e-13 ? 0 : period * phase
    events.push({kind, label: eventNames[kind], time})
  }
  if (c.inclination > 0 && c.inclination < 180) {
    add('ascending', -c.argPerigee)
    add('descending', 180 - c.argPerigee)
    add('north', 90 - c.argPerigee)
    add('south', 270 - c.argPerigee)
  }
  if (e > 0) {
    add('periapsis', 0)
    add('apoapsis', 180)
  }
  return events.sort((a, b) => a.time - b.time)
}

export type MapPoint = { longitude: number; latitude: number; time: number }
type Site = Omit<MapPoint, 'longitude'> & { longitude: number | null }

/** Render each revolution separately. No longitude is assigned to a pole in exported observations.
 *  At a pole the horizontal velocity and its opposite give the two one-sided limits for drawing.
 *  The ±180° seam is clipped in map coordinates, independent of equal-time CSV sampling.
 */
export function projectedTrack(c: MissionOrbit): MapPoint[][][] {
  const {period} = orbitElements(c.perigee, c.apogee)
  const events = orbitEvents(c)
  const times = [...events.map(e => e.time), ...Array.from({length: 241}, (_, i) => i * period / 240)]
    .sort((a, b) => a - b)
    .filter((t, i, arr) => !i || t - arr[i - 1] > period * 1e-13)

  const sample = (time: number): Site => {
    const {longitude, latitude} = observation(c, time)
    return {longitude, latitude, time}
  }
  const edge = (p: Site, incoming: boolean): MapPoint => {
    if (p.longitude !== null) return {...p, longitude: p.longitude}
    const [x, y] = earthFixed(missionState(c, p.time).velocity, p.time)
    return {...p, longitude: wrap(Math.atan2(y, x) / DEG + (incoming ? 180 : 0))}
  }
  return [0, 1, 2].map(lap => {
    const segments: MapPoint[][] = []
    let segment: MapPoint[] = []
    const begin = (p: MapPoint) => {
      segment = [p]
      segments.push(segment)
    }
    const draw = (a: MapPoint, b: MapPoint, depth: number) => {
      const span = b.longitude - a.longitude
      const delta = wrap(span)
      // High-eccentricity perigee and near-polar sweeps need denser temporal sampling.
      const midpoint = (a.time + b.time) / 2
      if (depth < 44 && midpoint > a.time && midpoint < b.time &&
        (Math.abs(delta) > 4 || Math.abs(b.latitude - a.latitude) > 3)) {
        const mid = sample(midpoint)
        draw(a, edge(mid, true), depth + 1)
        if (mid.longitude === null) begin(edge(mid, false))
        draw(edge(mid, false), b, depth + 1)
        return
      }
      if (Math.abs(span) > 180) {
        const boundary = span > 0 ? -180 : 180
        const fraction = delta === 0 ? 0 : Math.max(0, Math.min(1, (boundary - a.longitude) / delta))
        const seam = {
          time: a.time + fraction * (b.time - a.time),
          latitude: a.latitude + fraction * (b.latitude - a.latitude),
          longitude: boundary,
        }
        segment.push(seam)
        begin({...seam, longitude: -boundary})
      }
      segment.push(b)
    }
    let previous = sample(lap * period)
    for (const offset of times.slice(1)) {
      const next = sample(offset + lap * period)
      const start = edge(previous, false)
      if (!segment.length || previous.longitude === null) begin(start)
      draw(start, edge(next, true), 0)
      previous = next
    }
    return segments
  })
}

export function observationReport(c: MissionOrbit, time: number) {
  const {latitude, longitude, groundSpeed} = observation(c, time)
  return {
    ...missionReport(c, time), version: 2,
    subSatellite: {latitude, longitude, groundSpeed},
    coordinateNote: 'East-positive geocentric longitude is null at either pole. Ground speed is the speed of the radial projection on a rotating sphere.',
    eventsFirstRevolution: orbitEvents(c),
    longitudeStepDeg: longitudeStep(orbitElements(c.perigee, c.apogee).period),
  }
}

export function groundTrackCSV(c: MissionOrbit) {
  const duration = 3 * orbitElements(c.perigee, c.apogee).period
  const rows = Array.from({length: 721}, (_, i) => {
    const t = i / 720 * duration
    const {state, latitude, longitude, groundSpeed} = observation(c, t)
    return [t, ...state.position, ...state.velocity, latitude, longitude, groundSpeed]
      .map(x => x === null ? '' : x.toPrecision(12)).join(',')
  })
  return ['t_s,x_eci_km,y_eci_km,z_eci_km,vx_eci_km_s,vy_eci_km_s,vz_eci_km_s,geocentric_lat_deg,east_lon_deg,ground_speed_km_s', ...rows].join('\n')
}
