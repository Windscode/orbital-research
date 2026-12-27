/** Sun, Mars and 3I states are barycentric ICRF, km and km/s, geometric.
 * Time arguments are seconds from the published UTC minute, not exposure stamps.
 * All display directions include down-leg light time only (Horizons quantity 1).
 */
export type V = [number, number, number]
export type State = [...V, ...V]
export type Knot = [number, number, ...V]
export type Observer = 'spacecraft' | 'mars'
export interface Reference {
  distanceKm: number
  lightSeconds: number
  raDeg: number
  decDeg: number
  sweep30: number
  smear134: number
  time30: number
}
export interface Epoch {
  utcMinute: string
  paper: [number, number, number, number]
  horizons: {
    ra: number
    dec: number
    sunAU: number
    marsAU: number
    phase: number
    plane: number
    apparentRate: number
  }
  file: string
  rows: number
  sha256: string
  positions: Knot[]
  bad05ms: number[]
  maxGridErrorM: number
  sun: State[]
  mars: State[]
  comet: State[]
  control: {
    marsCheckArcsec: number
    marsCheckKm: number
    parallaxArcsec: number
    mars: Reference
    spacecraft: Reference
  }
}
export interface Geometry {
  version: number
  checkedOn: string
  solution: {
    orbit: string
    record: number
    solved: string
    arc: [string, string]
    observations: number
    note: string
    mars: string
    sun: string
    api: string
  }
  pixelArcsec: number
  paper: string
  article: string
  calibration: string[]
  momag: string
  epochs: Epoch[]
  settings: {
    marsPrior: [State, State]
    cometPrior: State
    cometNow: State
    control: { earlierSeconds: number; timeArcsec: number; geometricArcsec: number; planeDeg: number }
  }
}
export const epochs = ['0930', '1001', '1003'] as const
export type Choice = (typeof epochs)[number]
export interface View {
  epoch: Choice
  observer: Observer
  offset: number
  span: number
}
export const defaultView: View = { epoch: '1003', observer: 'spacecraft', offset: 0, span: 30 }
export const observerName = { spacecraft: '天问一号', mars: '火星中心' }
export const second = (180 * 3600) / Math.PI
export const c = 299792.458
export const au = 149597870.7
export const scale = 1.94
export const exposure = 1.34
export const minutes = ['2025-09-30T16:00', '2025-10-01T16:00', '2025-10-03T05:47']
const valid = (v: boolean, why: string) => {
  if (!v) throw new Error('HiRIC ' + why)
}
const clamp = (x: number, low: number, high: number) => Math.max(low, Math.min(high, x))

export function readAddress(hash: string): View {
  const q = new URLSearchParams(hash.split('?')[1])
  const seconds = q.get('span') || ''
  const t = q.get('offset') || ''
  return {
    epoch: epochs.find((d) => d === q.get('epoch')) ?? defaultView.epoch,
    observer: q.get('observer') === 'mars' ? 'mars' : 'spacecraft',
    offset: /^-?\d{1,3}$/.test(t) ? clamp(Number(t), -30, 30) : 0,
    span: /^\d{1,3}(\.\d{1,2})?$/.test(seconds) ? clamp(Number(seconds), exposure, 30) : 30,
  }
}

export function address(v: View, old = '') {
  const q = new URLSearchParams(old.split('?')[1])
  q.set('view', 'hiric')
  for (const key of ['epoch', 'observer', 'offset', 'span'] as const) {
    if (v[key] !== defaultView[key]) q.set(key, String(v[key]))
    else q.delete(key)
  }
  return '#/research?' + q
}

export function stamp(e: Epoch, dt: number) {
  return new Date(Date.parse(e.utcMinute + ':00Z') + Math.round(dt * 1000)).toISOString()
}

export const norm = (a: V) => Math.hypot(...a)
const times = (a: V, b: number): V => [a[0] * b, a[1] * b, a[2] * b]
const sum = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const diff = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const unit = (a: V): V => times(a, 1 / norm(a))
/** Small separations are evaluated with atan2, not a subtraction of rounded RAs. */
export const separation = (a: V, b: V) => Math.atan2(norm(cross(a, b)), dot(a, b)) * second

/** Cubic Hermite interpolant and analytic derivative at reception or emission. */
export function stateAt(series: State[], first: number, t: number): [V, V] {
  const h = 30
  const index = (t - first) / h
  valid(index >= 0 && index <= series.length - 1, 'ephemeris bounds')
  const i = Math.min(Math.floor(index), series.length - 2)
  const s = index - i
  const a = series[i],
    b = series[i + 1]
  const q: V = [0, 0, 0],
    v: V = [0, 0, 0]
  for (let k = 0; k < 3; k++) {
    const d = b[k] - a[k],
      l = h * a[k + 3],
      r = h * b[k + 3]
    q[k] = a[k] + s * ((1 - s) * (1 - s) * l + s * ((3 - 2 * s) * d + (s - 1) * r))
    v[k] = ((3 * s * s - 4 * s + 1) * l + 6 * s * (1 - s) * d + (3 * s * s - 2 * s) * r) / h
  }
  return [q, v]
}

export function position(e: Epoch, t: number): V {
  valid(t >= -30 && t <= 60, 'orbiter bounds')
  const index = (t + 30) / 10
  const k = Math.min(Math.floor(index), 8)
  const u = index - k,
    a = e.positions[k],
    b = e.positions[k + 1]
  return [a[2] + u * (b[2] - a[2]), a[3] + u * (b[3] - a[3]), a[4] + u * (b[4] - a[4])]
}

export function observerAt(e: Epoch, t: number) {
  const [mars, mv] = stateAt(e.mars, -30, t)
  const [sun, sv] = stateAt(e.sun, -30, t)
  const x = unit(diff(sun, mars))
  const z = unit(cross(x, diff(sv, mv)))
  const y = cross(z, x)
  const mso = position(e, t)
  const baseline = sum(sum(times(x, mso[0]), times(y, mso[1])), times(z, mso[2]))
  return { mars, spacecraft: sum(mars, baseline), x, y, z, mso, baseline }
}

export interface Sight {
  ray: V
  km: number
  delay: number
  ra: number
  dec: number
}
function direction(ray: V) {
  return {
    ra: ((Math.atan2(ray[1], ray[0]) * 180) / Math.PI + 360) % 360,
    dec: (Math.atan2(ray[2], Math.hypot(ray[0], ray[1])) * 180) / Math.PI,
  }
}

function sight(e: Epoch, t: number, observer: V, comet = e.comet, first = -150): Sight {
  // 100 s keeps the first iterate inside the saved [−150,−30] s emission grid.
  let delay = 100
  for (let j = 0; j < 8; j++) {
    const p = stateAt(comet, first, t - delay)[0]
    const ray = diff(p, observer)
    const km = norm(ray),
      next = km / c
    if (Math.abs(next - delay) < 1e-10)
      return {
        ray,
        km,
        delay: next,
        ...direction(ray),
      }
    delay = next
  }
  throw new Error('HiRIC light time')
}

export function at(e: Epoch, t: number) {
  const o = observerAt(e, t)
  const mars = sight(e, t, o.mars)
  const spacecraft = sight(e, t, o.spacecraft)
  const parallax = separation(spacecraft.ray, mars.ray)
  const transverse = norm(cross(o.baseline, unit(mars.ray)))
  return {
    t,
    mars,
    spacecraft,
    parallax,
    transverse,
    radial: dot(o.baseline, unit(mars.ray)),
    mso: o.mso,
  }
}
export type Pair = ReturnType<typeof at>

/** Check one parameter at a time, independent of the orbiter controls.
 * Fixed to 2025 Oct 3. NAIF naif0012.tls DELTET, valid TAI-UTC = 37 s.
 * Both Mars and comet are shifted for the time-scale test. The ecliptic
 * comparison uses two simultaneous geometric states without light time.
 */
export function settingsAudit(g: Geometry) {
  const e = g.epochs[2],
    { marsPrior, cometPrior, cometNow } = g.settings
  const tdb = (Date.parse(stamp(e, 0)) - Date.UTC(2000, 0, 1, 12)) / 1000
  const m = 6.239996 + 1.99096871e-7 * tdb
  const earlierSeconds = 37 + 32.184 + 0.001657 * Math.sin(m + 0.01671 * Math.sin(m))
  const early = stateAt([...marsPrior, ...e.mars], -90, -earlierSeconds)[0]
  const moved = sight(e, -earlierSeconds, early, [cometPrior, ...e.comet], -180)
  const obs = at(e, 0)
  const geometric = diff([cometNow[0], cometNow[1], cometNow[2]], stateAt(e.mars, -30, 0)[0])
  const [x, y, z] = geometric
  const eps = 84381.448 / second
  const tilted: V = [x, Math.cos(eps) * y + Math.sin(eps) * z, Math.cos(eps) * z - Math.sin(eps) * y]
  const pair = (a: V, b: V) => ({ correct: direction(a), wrong: direction(b), arcsec: separation(a, b) })
  const project = tangent(obs.mars.ray)
  return {
    earlierSeconds,
    parallax: obs.parallax,
    delay: obs.mars.delay,
    time: pair(obs.mars.ray, moved.ray),
    light: pair(obs.mars.ray, geometric),
    plane: pair(geometric, tilted),
    vectors: {
      time: project(moved.ray),
      light: project(geometric),
      spacecraft: project(obs.spacecraft.ray),
    },
  }
}

/** Gnomonic, east and north in arcsec. Screen x is reversed in the plot. */
export function tangent(origin: V) {
  const axial = unit(origin),
    east = unit(cross([0, 0, 1], axial)),
    north = cross(axial, east)
  return (ray: V): [number, number] => {
    const z = dot(axial, ray)
    valid(z > 0, 'tangent hemisphere')
    return [(second * dot(ray, east)) / z, (second * dot(ray, north)) / z]
  }
}

export function observe(e: Epoch, v: View) {
  const initial = at(e, 0)
  const start = at(e, v.offset),
    end = at(e, v.offset + v.span)
  const one = at(e, v.offset + exposure)
  const project = tangent(initial.mars.ray)
  const motion = (id: Observer) => {
    const angle = separation(start[id].ray, end[id].ray)
    return {
      angle,
      sweep: angle / scale,
      rate: (angle / v.span) * 60,
      single: separation(start[id].ray, one[id].ray) / scale,
      clock: separation(start[id].ray, initial[id].ray) / scale,
    }
  }
  const mars = motion('mars'),
    spacecraft = motion('spacecraft')
  const selected = v.observer === 'mars' ? mars : spacecraft
  // The difference of lengths omits the change in direction. Compare vectors
  // in one tangent plane, and isolate orbital translation in a frozen scene.
  const relative = (q: Pair) => {
    const a = project(q.spacecraft.ray)
    const b = project(q.mars.ray)
    return [a[0] - b[0], a[1] - b[1]]
  }
  const a = relative(start),
    b = relative(end)
  const east = b[0] - a[0],
    north = b[1] - a[1]
  const frozen = (t: number) => diff(start.mars.ray, observerAt(e, t).baseline)
  const drift = {
    east,
    north,
    total: Math.hypot(east, north),
    lengthDifference: Math.abs(spacecraft.angle - mars.angle),
    orbitOnly: separation(frozen(start.t), frozen(end.t)),
  }
  return { initial, start, end, project, mars, spacecraft, selected, drift, ray: start[v.observer] }
}
export type Result = ReturnType<typeof observe>

export function validate(g: Geometry): Geometry {
  valid(g.version === 1 && g.pixelArcsec === scale && g.epochs.length === 3, 'schema')
  valid(
    g.solution.orbit === 'JPL#55' &&
      g.solution.mars === 'mar099' &&
      g.solution.sun === 'DE441' &&
      g.solution.solved === '2026-Oct-21_09:51:09',
    'solution',
  )
  for (const [i, e] of g.epochs.entries()) {
    valid(e.utcMinute === minutes[i] && e.positions.length === 10, 'epoch')
    valid(e.mars.length === 4 && e.sun.length === 4 && e.comet.length === 5, 'table size')
    valid(
      [...e.mars, ...e.sun, ...e.comet].every((s) => s.length === 6 && s.every(Number.isFinite)),
      'state',
    )
    valid(
      e.positions.every(
        (k) =>
          k.length === 5 && k.every(Number.isFinite) && k[0] <= 0 && k[1] >= 0 && k[1] - k[0] <= 2002,
      ),
      'MSO knots',
    )
    valid(e.bad05ms.length === [0, 10, 6][i] && e.maxGridErrorM < 8, 'quality')
    const check = observe(e, defaultView)
    valid(Math.abs(check.start.parallax - e.control.parallaxArcsec) < 1e-6, 'parallax')
    for (const id of ['spacecraft', 'mars'] as const) {
      const ref = e.control[id]
      valid(
        Math.abs(check.start[id].km - ref.distanceKm) < 0.0001 &&
          Math.abs(check[id].sweep - ref.sweep30) < 1e-6 &&
          Math.abs(check[id].single - ref.smear134) < 1e-6,
        'geometry',
      )
    }
  }
  const { marsPrior, cometPrior, cometNow, control } = g.settings
  valid(
    marsPrior.length === 2 &&
      [...marsPrior, cometPrior, cometNow].every((s) => s.length === 6 && s.every(Number.isFinite)),
    'settings nodes',
  )
  const a = settingsAudit(g)
  valid(
    Math.abs(a.earlierSeconds - control.earlierSeconds) < 1e-6 &&
      Math.abs(a.time.arcsec - control.timeArcsec) < 1e-6 &&
      Math.abs(a.light.arcsec - control.geometricArcsec) < 1e-6 &&
      Math.abs(a.plane.arcsec / 3600 - control.planeDeg) < 1e-7,
    'settings control',
  )
  return g
}

/** Geometry samples on a one-second calculation grid plus the chosen end time.
 * Neither index nor sample count represents a camera exposure number.
 */
export function csv(e: Epoch, v: View) {
  const lines = [
    'utc_computed,table_utc_minute,dt_from_table_sec,dt_from_start_sec,observer,ra_icrf_deg,dec_icrf_deg,range_km,downleg_sec,parallax_arcsec,separation_from_start_arcsec,shift_px_1p94arcsec,mso_x_km,mso_y_km,mso_z_km,solution',
  ]
  const initial = at(e, v.offset)
  const seconds = Array.from({ length: Math.ceil(v.span) }, (_, i) => i).concat(v.span)
  for (const s of seconds) {
    const t = v.offset + s
    const pair = at(e, t)
    for (const id of [v.observer, v.observer === 'mars' ? 'spacecraft' : 'mars'] as const) {
      const q = pair[id]
      const delta = s === 0 ? 0 : separation(initial[id].ray, q.ray)
      lines.push(
        [
          stamp(e, t),
          e.utcMinute + 'Z',
          t.toFixed(2),
          s.toFixed(2),
          id,
          q.ra.toFixed(7),
          q.dec.toFixed(7),
          q.km.toFixed(3),
          q.delay.toFixed(6),
          pair.parallax.toFixed(6),
          delta.toFixed(6),
          (delta / scale).toFixed(6),
          ...(id === 'mars' ? [0, 0, 0] : pair.mso).map((x) => x.toFixed(3)),
          'JPL#55',
        ].join(','),
      )
    }
  }
  return lines.join('\r\n') + '\r\n'
}

const observers: Observer[] = ['mars', 'spacecraft']

/** E and N axes share a scale at every epoch. Keep the camera fixed as the clock moves. */
export function plot(e: Epoch, r: Result) {
  const bounds = Array.from({ length: 10 }, (_, i) => at(e, -30 + i * 10))
  const all = bounds.flatMap((q) => observers.map((id) => r.project(q[id].ray)))
  const [a, b] = [0, 1].map((i) => Math.min(...all.map((p) => p[i])))
  const [c, d] = [0, 1].map((i) => Math.max(...all.map((p) => p[i])))
  const zoom = Math.min(486 / (c - a), 234 / (d - b))
  const x = (east: number) => 300 + zoom * ((a + c) / 2 - east)
  const y = (north: number) => 171 + zoom * ((b + d) / 2 - north)
  const coords = (q: Pair, id: Observer) => {
    const [east, north] = r.project(q[id].ray)
    return [x(east), y(north)] as const
  }
  const lines = Array.from({ length: 41 }, (_, k) => 5 * (k - 20))
  return { x, y, coords, zoom, lines, bounds }
}
