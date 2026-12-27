import {
  size,
  type Archive,
  type Camera,
  type Exposure,
  type Pointing,
  type Position,
  type Star,
  type Vec,
} from './archive'

export const rad = Math.PI / 180
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
export const norm = (v: Vec) => Math.hypot(...v)
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const unit = (v: Vec): Vec => {
  const length = norm(v)
  return [v[0] / length, v[1] / length, v[2] / length]
}
const offset = (c: number[], u: number, v: number) =>
  c[0] * u * u +
  c[1] * u * v +
  c[2] * v * v +
  c[3] * u * u * u +
  c[4] * u * u * v +
  c[5] * u * v * v +
  c[6] * v * v * v

/** Forward SIP. Linearised coordinates keep the instrument grid offset. */
export function linear(camera: Camera, x: number, y: number): Position {
  const u = x - camera.ref[0],
    v = y - camera.ref[1]
  return [x + offset(camera.a, u, v), y + offset(camera.b, u, v)]
}
/** Inverse SIP by fixed-point iteration for this particular 1024 px field. */
export function detector(camera: Camera, x: number, y: number): Position {
  const a = x - camera.ref[0],
    b = y - camera.ref[1]
  let u = a,
    v = b
  for (let i = 0; i < 6; i++) {
    const next = a - offset(camera.a, u, v)
    v = b - offset(camera.b, u, v)
    u = next
  }
  return [camera.ref[0] + u, camera.ref[1] + v]
}
export function ray(camera: Camera, x: number, y: number): Vec {
  const [i, j] = linear(camera, x, y)
  return unit([i - camera.ref[0], j - camera.ref[1], -camera.focalPx])
}
export function tangent(camera: Camera, d: Vec): Position {
  if (!(d[2] < 0)) throw Error('Sight line behind focal plane')
  return [
    camera.ref[0] - (camera.focalPx * d[0]) / d[2],
    camera.ref[1] - (camera.focalPx * d[1]) / d[2],
  ]
}
export const project = (camera: Camera, d: Vec) => detector(camera, ...tangent(camera, d))
export function pointing(frame: Exposure, key: Pointing): Vec {
  const v = frame.vectors[key]
  if (!v) throw Error('No star solution for this observation')
  return v
}
export function radiusPixels(a: Archive): number {
  return a.camera.focalPx * Math.tan(Math.asin(a.manifest.radiusKm / a.frame.distanceKm))
}

/** Tangent cone of an apparent sphere; radii use the light-time corrected range. */
export function outline(a: Archive, key: Pointing, count = 256): Position[] {
  const toward = unit(pointing(a.frame, key))
  const ex = unit(cross(toward, [0, 1, 0])),
    ey = cross(ex, toward)
  const k = Math.tan(Math.asin(a.manifest.radiusKm / a.frame.distanceKm))
  return Array.from({ length: count }, (_, n) => {
    const t = (n * 2 * Math.PI) / count
    const axis = (i: number) => toward[i] + k * (Math.cos(t) * ex[i] + Math.sin(t) * ey[i])
    return project(a.camera, [axis(0), axis(1), axis(2)])
  })
}

/** Near intersection. The cross product avoids subtracting squared distances
 * of order 10^12 when the desired limb precision is sub-pixel. */
export function intercept(a: Archive, centre: Vec, x: number, y: number) {
  const sight = ray(a.camera, x, y)
  const impact = norm(cross(sight, centre)),
    r = a.manifest.radiusKm
  const axial = dot(sight, centre)
  if (impact > r || axial < 0) return null
  const h = Math.sqrt((r - impact) * (r + impact)),
    range = axial - h
  const normal: Vec = [
    (range * sight[0] - centre[0]) / r,
    (range * sight[1] - centre[1]) / r,
    (range * sight[2] - centre[2]) / r,
  ]
  return { range, normal, emission: Math.atan2(impact, h) / rad }
}
export function pixelFacts(a: Archive, key: Pointing, x: number, y: number) {
  const v = pointing(a.frame, key)
  const hit = intercept(a, v, x, y)
  const arc = (dx: number, dy: number) => {
    const left = intercept(a, v, x - dx / 2, y - dy / 2),
      right = intercept(a, v, x + dx / 2, y + dy / 2)
    if (!left || !right) return null
    return (
      a.manifest.radiusKm *
      Math.atan2(norm(cross(left.normal, right.normal)), dot(left.normal, right.normal))
    )
  }
  const valid =
    Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < size && y < size
  return {
    dn: valid ? a.dn[y * size + x] : NaN,
    hit: hit && {
      range: hit.range,
      emission: hit.emission,
      width: arc(1, 0),
      height: arc(0, 1),
    },
  }
}

/** Redetermine each photocentre from the distributed 1/16 DN samples.
 * Seeds, Gaia matches and robust sky noise were determined on the FITS in
 * Python. The archived full-precision centroids are for comparison only. */
export function starCentroid(a: Archive, star: Star): Position {
  const [x, y] = star.seed
  const background: number[] = [],
    core: [number, number, number][] = []
  for (let j = -6; j <= 6; j++)
    for (let i = -6; i <= 6; i++) {
      const r = Math.hypot(i, j),
        dn = a.dn[(y + j) * size + x + i]
      if (!Number.isFinite(dn)) throw Error('Missing detector value in stellar patch')
      if (r >= 4) background.push(dn)
      else if (r < 3.4) core.push([i, j, dn])
    }
  background.sort((i, j) => i - j)
  const n = background.length
  const base = (background[Math.floor(n / 2)] + background[Math.floor((n - 1) / 2)]) / 2
  let total = 0,
    u = 0,
    v = 0
  for (const [i, j, dn] of core) {
    const weight = Math.max(0, dn - base - a.frame.sigma)
    total += weight
    u += weight * i
    v += weight * j
  }
  if (total <= 0) throw Error('Empty stellar core')
  return [x + u / total, y + v / total]
}

export function withMeasuredStars(a: Archive): Archive {
  if (!a.frame.stars.length) return a
  const stars = a.frame.stars.map((star) => ({ ...star, observed: starCentroid(a, star) }))
  return { ...a, frame: { ...a.frame, stars } }
}

export function starErrors(frame: Exposure, key: Pointing) {
  const stars = frame.stars.map((star) => {
    const at = star.predicted[key],
      dx = star.observed[0] - at[0],
      dy = star.observed[1] - at[1]
    return { ...star, at, dx, dy, error: Math.hypot(dx, dy) }
  })
  const rms = stars.length
    ? Math.sqrt(stars.reduce((v, s) => v + s.error * s.error, 0) / stars.length)
    : null
  return { stars, rms }
}
