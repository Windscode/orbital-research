import { along, deg, dot, normals, reflector, type XYZ } from './geometry'

export const materials = {
  green: { name: '熔石英', wave: '532 nm', index: 1.461, offset: 1.25 },
  red: { name: '熔石英', wave: '694.3 nm', index: 1.455, offset: 1.25 },
  ir: { name: '单晶锗', wave: '10.6 μm', index: 4.003, offset: 0 },
}
export type Medium = keyof typeof materials
export type Illumination = {
  incidence: number
  azimuth: number
  medium: Medium
  nominal: boolean
  x: number
  y: number
}
const { radius: r, height: h } = reflector
const norm = (a: XYZ): XYZ => {
  const m = Math.hypot(...a)
  return [a[0] / m, a[1] / m, a[2] / m]
}
const clamp = (x: number) => Math.max(-1, Math.min(x, 1))
const eps = 1e-9
export const critical = (index: number) => Math.asin(1 / index) / deg
export const refracted = (angle: number, index: number) =>
  Math.asin(Math.sin(angle * deg) / index) / deg

// Unfold three mutually perpendicular reflections. A ray leaves at the
// opposite end of a chord in a reflected copy of the entrance, 2h away.
// The cross-section common to the two disks gives the geometric fraction
// in the ENTRANCE plane, before any cos(incidence) collecting-area factor.
export function idealAperture(incidence: number, index: number) {
  const inside = refracted(incidence, index)
  const shift = h * Math.tan(inside * deg)
  const ratio = Math.min(1, shift / r)
  return {
    inside,
    shift,
    fraction:
      (2 / Math.PI) * (Math.acos(ratio) - ratio * Math.sqrt(1 - ratio * ratio)),
  }
}

// Incoming source azimuth is measured CCW from +X as seen from outside
// the entrance. α=0 therefore places the real edges at −30°, 90°, 210°.
// Solve max_i n_i·s = cos θc for the first rear face to leave TIR. If
// the two disk images cease to overlap first, this is an aperture limit.
export function idealLimit(azimuth: number, index: number) {
  const ca = Math.cos(azimuth * deg),
    sa = Math.sin(azimuth * deg)
  const alongAxis = 1 / Math.sqrt(3)
  const across = Math.max(...normals().map((p) => p[0] * ca + p[1] * sa))
  const maxAngle = Math.asin(1 / index)
  const aperture = Math.atan(r / h)
  const m = Math.sqrt(1 - 1 / index ** 2) / Math.hypot(alongAxis, across)
  const tir = m <= 1 ? Math.atan2(across, alongAxis) - Math.acos(m) : Infinity
  const first = Math.min(maxAngle, aperture, tir)
  const angle =
    first === maxAngle ? 90 : Math.asin(clamp(index * Math.sin(first))) / deg
  const kind =
    first === maxAngle ? 'open' : first === aperture ? 'aperture' : 'tir'
  return { angle, kind }
}

type EventName = 'entry' | 'plane' | 'exit' | 'wall' | 'edge' | 'trapped'
export type Hit = {
  point: XYZ
  kind: EventName
  face?: number
  angle?: number
  total?: boolean
  length: number
}
export type Trace = {
  events: Hit[]
  towardSource: XYZ
  internal: XYZ
  outgoing?: XYZ
  deviation?: number
  critical: number
  cycle: string
  total: boolean
  complete: boolean
  length: number
}

function sideDistance(p: XYZ, d: XYZ) {
  const a = d[0] ** 2 + d[1] ** 2
  if (a < eps * eps) return Infinity
  const b = p[0] * d[0] + p[1] * d[1]
  const c = p[0] ** 2 + p[1] ** 2 - r * r
  return (-b + Math.sqrt(Math.max(0, b * b - a * c))) / a
}
const angularMiss = (a: XYZ, b: XYZ) =>
  (Math.atan2(
    Math.hypot(
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ),
    dot(a, b),
  ) *
    3600) /
  deg

// Trace the specular branch through a finite cylindrical corner cube.
// At incidence below the critical angle a reflected branch still exists.
// Stop on rim/edge hits instead of inventing a return from mount or bevels.
export function trace(input: Illumination): Trace {
  const { incidence, azimuth, nominal, medium, x, y } = input
  if (
    ![incidence, azimuth, x, y].every(Number.isFinite) ||
    incidence < 0 ||
    incidence >= 90 ||
    Math.hypot(x, y) > r + eps
  )
    throw RangeError('Outside entrance or incidence range')
  const { index, offset } = materials[medium]
  const k = normals(nominal ? offset : 0)
  const u = incidence * deg,
    a = azimuth * deg
  const towardSource: XYZ = [
    Math.sin(u) * Math.cos(a),
    Math.sin(u) * Math.sin(a),
    Math.cos(u),
  ]
  const internal: XYZ = [
    -towardSource[0] / index,
    -towardSource[1] / index,
    -Math.sqrt(1 - (Math.sin(u) / index) ** 2),
  ]
  const thetaC = critical(index)
  let p: XYZ = [x, y, h],
    d = internal
  let outgoing: XYZ | undefined,
    length = 0
  const events: Hit[] = [{ point: p, kind: 'entry', length }]
  for (let bounce = 0; bounce < 5; bounce++) {
    const side = sideDistance(p, d)
    const end = d[2] > eps ? (h - p[2]) / d[2] : Infinity
    const toPlanes = k.map((n) =>
      dot(n, d) < -eps ? -dot(n, p) / dot(n, d) : Infinity,
    )
    const t = Math.min(...toPlanes, side, end)
    if (!Number.isFinite(t) || t < -eps)
      throw Error('Ray escaped optical volume')
    p = along(p, t, d)
    length += t
    const touching = toPlanes.filter((tt) => Math.abs(tt - t) < eps).length
    if (Math.abs(t - side) < eps) {
      events.push({ point: p, kind: 'wall', length })
      break
    }
    if (touching > 1) {
      events.push({ point: p, kind: 'edge', length })
      break
    }
    if (t === end) {
      const tx = d[0] * index,
        ty = d[1] * index,
        zz = 1 - tx * tx - ty * ty
      if (zz > 0) outgoing = [tx, ty, Math.sqrt(zz)]
      events.push({ point: p, kind: zz > 0 ? 'exit' : 'trapped', length })
      break
    }
    const face = toPlanes.indexOf(t),
      n = k[face]
    const angle = Math.acos(clamp(-dot(n, d))) / deg
    events.push({
      point: p,
      kind: 'plane',
      face,
      angle,
      total: angle > thetaC,
      length,
    })
    d = norm(along(d, -2 * dot(d, n), n))
  }
  const planes = events.filter((e) => e.kind === 'plane')
  const cycle = planes.map((e) => 'ABC'[e.face!]).join(' → ')
  const complete = !!outgoing && new Set(planes.map((e) => e.face)).size === 3
  return {
    events,
    towardSource,
    internal,
    outgoing,
    deviation:
      outgoing && complete ? angularMiss(outgoing, towardSource) : undefined,
    critical: thetaC,
    cycle,
    total: complete && planes.every((e) => e.total),
    complete,
    length,
  }
}
