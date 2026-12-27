/** Instantaneous lunar geometry, kilometres and SI seconds. No light-time corrections. */
export type Vec = [number, number, number]
export type Body = 'earth' | 'sun'
export type Orbit = {
  utc: string
  frame: string
  span: number
  step: number
  radii: Record<Body | 'moon', number[]>
  samples: number[][]
}
export type ResidualCheck = {
  peak:number
  midpointPeak:number
  rms:number
  peakSecond:number
  peakUtc:string
  spiceState:number[]
}
export type Reference = {
  control:number[][]
  reference: Record<Body, Record<'center' | 'any' | 'full', [number, number]>>
  terrain: { values: number[] }
  source: Record<string, string>
  interpolation?: {
    epochUtc:string; epochEt:number; count:number; knots:number
    firstSecond:number; lastSecond:number; stepSeconds:number
    positionMm:ResidualCheck; velocityMmPerS:ResidualCheck
  }
}
export type Camera = { lon: number; lat: number; roll: number }
export const coverCamera: Camera = { lon: 11, lat: 15, roll: 32 }
export const defaultTime = 2310
export const toRad = Math.PI / 180
export const dot = (a: Vec, b: Vec) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const norm = (a: Vec) => Math.hypot(...a)
export const vector = (lon: number, lat: number): Vec => [
  Math.cos(lon*toRad)*Math.cos(lat*toRad), Math.sin(lon*toRad)*Math.cos(lat*toRad), Math.sin(lat*toRad),
]
export const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x))
const xyz = [0, 1, 2] as const
const pack = (f: (i: number) => number) => xyz.map(f) as Vec
export function cameraAxes({lon, lat, roll}: Camera) {
  const east = vector(lon + 90, 0), north = vector(lon, 90 + lat)
  const c = Math.cos(roll*toRad), s = Math.sin(roll*toRad)
  return {
    right: pack(i => c*east[i] + s*north[i]),
    up: pack(i => c*north[i] - s*east[i]),
    out: vector(lon, lat),
  }
}
export type Basis = ReturnType<typeof cameraAxes>

/** Cubic Hermite interpolation of the six SPICE components including rotating-frame velocity.
 *    Earth and Sun vectors vary slowly over 30 s. Compare event roots to gfoclt in the tests.
 */
export function stateAt(o: Orbit, seconds: number) {
  const t = clamp(seconds, 0, o.span)
  const h = o.step, k = Math.min(o.samples.length - 2, Math.floor(t/h))
  const a = o.samples[k], b = o.samples[k + 1]
  const u = (t-k*h)/h, w = u*u*(3-2*u), dw = 6*u*(1-u)/h
  const r = pack(i => a[i]+(b[i]-a[i])*w + h*u*(1-u)*((1-u)*a[i+3]-u*b[i+3]))
  const v = pack(i => (b[i]-a[i])*dw + (1-u)*(1-3*u)*a[i+3] + u*(3*u-2)*b[i+3])
  const target = (j: number) => pack(i => a[i+j]+(b[i+j]-a[i+j])*u)
  return {t, r, v, earth: target(6), sun: target(9)}
}
type State = ReturnType<typeof stateAt>

/** Recompute a stored peak against the original SPICE six-vector at that ET offset. */
export function residualAt(o: Orbit, sample: ResidualCheck) {
  const {r,v} = stateAt(o, sample.peakSecond)
  const error = (values: Vec, offset: number) =>
    norm(pack(i => values[i] - sample.spiceState[i + offset])) * 1e6
  return {positionMm:error(r,0), velocityMmPerS:error(v,3)}
}

export function limbAngle(s: State, body: Body, radius: number) {
  const direction = pack(i => s[body][i]-s.r[i])
  const d = norm(s.r)
  const cosine = clamp(-dot(s.r, direction) / (d * norm(direction)), -1, 1)
  return (Math.acos(cosine) - Math.asin(radius / d)) / toRad
}
export function observation(o: Orbit, seconds: number, offset = 0) {
  const state = stateAt(o, seconds)
  const {r, v} = state, radius = o.radii.moon[0], d = norm(r)
  const earth = limbAngle(state, 'earth', radius+offset)
  const sun = limbAngle(state, 'sun', radius+offset)
  const sunlightRadius = Math.asin(o.radii.sun[0]/norm(pack(i => state.sun[i]-r[i])))/toRad
  return {
    ...state, height: d - radius, speed: norm(v), radial: dot(r, v)/d,
    lon: Math.atan2(r[1],r[0])/toRad, lat: Math.atan2(r[2],Math.hypot(r[0],r[1]))/toRad,
    earthAngle: earth, sunAngle: sun, sunlightRadius,
  }
}
export type Readout = ReturnType<typeof observation>

/** Bracket crossings on this pass only. The shortest tested shadow exceeds 2300 s. */
function transitions(o: Orbit, f: (s: State) => number): number[] {
  const roots: number[] = []
  let sign = f(stateAt(o, 0)) < 0
  for (let i = 1; i < o.samples.length; i++) {
    let hi = i*o.step, lo = hi-o.step
    const next = f(stateAt(o, hi)) < 0
    if (next === sign) continue
    while (hi-lo > 0.0001) {
      const mid = (hi+lo)/2
      if ((f(stateAt(o, mid)) < 0) === sign) lo = mid
      else hi = mid
    }
    roots.push((hi+lo)/2)
    sign = next
  }
  return roots
}
export function passage(o: Orbit, offset = 0) {
  const radius = o.radii.moon[0] + offset
  const center = (body: Body) => {
    const [ingress, egress] = transitions(o, s => limbAngle(s, body, radius))
    return {ingress, egress, duration: egress-ingress}
  }
  const sun = center('sun'), earth = center('earth')
  const [apolune, perilune] = transitions(o, s => dot(s.r, s.v))
    .sort((a,b) => norm(stateAt(o, b).r) - norm(stateAt(o, a).r))
  return {sun, earth, apolune, perilune, delay: earth.egress - sun.egress}
}
export type Events = ReturnType<typeof passage>
export function clockText(o: Orbit, t: number, precision = 0) {
  const k = 10**precision
  return new Date(Date.parse(o.utc) + Math.round(t*k)*1000/k).toISOString().slice(11, precision ? 20+precision : 19)
}
export function elapsed(t: number) {
  const s = Math.round(Math.abs(t))
  return Math.floor(s/60) + ' 分 ' + String(s%60).padStart(2,'0') + ' 秒'
}
export function groundHeight(ref: Reference, time: number) {
  const values = ref.terrain.values
  const i = Math.min(Math.floor(time), values.length - 2)
  return (values[i]+(time-i)*(values[i+1]-values[i]))/1000
}

/** Orthographic projection in units of the reference lunar radius. */
export function project(point: Vec, camera: Basis, radius: number) {
  const x = dot(point, camera.right)/radius, y = -dot(point, camera.up)/radius
  const z = dot(point, camera.out)/radius
  return {x,y,z,hidden:z < 0 && x*x+y*y < 1}
}

export function pathSegments(o: Orbit, axes: Basis) {
  const paths = {front:'', back:''}
  let previous: ReturnType<typeof project> | undefined
  for (const row of o.samples) {
    const point = project([row[0],row[1],row[2]], axes, o.radii.moon[0])
    const p = (v: typeof point) => (v.x*500).toFixed(2)+' '+(v.y*500).toFixed(2)
    if (previous) {
      const key = point.hidden ? 'back' : 'front'
      if (!paths[key] || point.hidden !== previous.hidden) paths[key] += 'M'+p(previous)
      paths[key] += 'L'+p(point)
    }
    previous = point
  }
  return paths
}
