// All source positions are expressed in the same local east, north, up axes.
// The comparison at lunar center retains this basis instead of inventing a zenith.
export type V = [number, number, number]
export type Geometry = {
  station: 'lander' | 'center'
  correction: 'CN+S' | 'NONE'
  shape: 'wgs84' | 'sphere' | 'polar'
}
export type SkyData = {
  utc: string
  frame: string
  start: number
  step: number
  count: number
  site: V
  series: Record<string, number[][]>
  bands: {
    centerNm: number
    widthNm: number
    sourceIndex: number
    alpha: number
    referenceNm: number
    ssi: number
    uncertainty: number
  }[]
}
export type Silhouette = {
  xx: number
  xy: number
  yy: number
  bx: number
  by: number
  c: number
}
export type Sky = ReturnType<typeof frameAt>
export const { cos, sin, tan, abs, atan2, asin, atan, hypot, sqrt, PI } = Math
export const deg = PI / 180,
  arcMin = deg / 60,
  turn = 2 * PI
const AU = 149597870.7,
  Rs = 695700,
  A = 6378.137,
  B = A * (1 - 1 / 298.257223563)
export const start = 4 * 3600 + 15 * 60,
  end = 10 * 3600 + 15 * 60
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const mul = (v: V, s: number): V => [v[0] * s, v[1] * s, v[2] * s]
const unit = (v: V) => mul(v, 1 / hypot(...v))
const inFrame = (v: V, axes: V[]): V => [
  dot(v, axes[0]),
  dot(v, axes[1]),
  dot(v, axes[2]),
]
export function point(sky: Sky, x: number, y: number): V {
  const a = tan(x * arcMin),
    b = tan(y * arcMin)
  return unit(
    sky.axes[2].map((z, i) => z + a * sky.axes[0][i] + b * sky.axes[1][i]) as V,
  )
}

export function checkSky(d: SkyData) {
  if (
    d.utc !== '2025-03-14' ||
    d.frame !== 'MOON_ME_DE440_ME421' ||
    d.count !== 91 ||
    d.start !== 12600 ||
    d.step !== 300 ||
    d.site?.join(',') !== '61.8103,18.5623,1733.75' ||
    d.bands?.length !== 2 ||
    d.bands.some(
      (b, i) =>
        b.centerNm !== [445.5, 669.5][i] ||
        b.alpha !== [0.648, 0.396][i] ||
        !(b.ssi > 1 && b.ssi < 2.5) ||
        b.widthNm !== 1 ||
        !(b.uncertainty > 0 && b.uncertainty < 0.02),
    )
  )
    throw Error('无法核对日食数据的日期、站址或波段')
  for (const k of [
    'lander:CN+S',
    'center:CN+S',
    'lander:NONE',
    'center:NONE',
  ]) {
    const rows = d.series[k]
    if (
      rows?.length !== d.count ||
      rows.some(
        (r) =>
          r?.length !== 9 ||
          !r.every(Number.isFinite) ||
          abs(hypot(...r.slice(0, 3)) - AU) > 1e7 ||
          abs(hypot(...r.slice(3, 6)) - 390000) > 30000 ||
          abs(hypot(...r.slice(6)) - 1) > 1e-9,
      )
    )
      throw Error('观测矢量缺失或量纲不符')
  }
  return d
}

// Six-point Lagrange interpolation. UTC contains no leap second on this date.
// Center the differences on one sample to avoid canceling large Sun positions.
export function sample(d: SkyData, g: Geometry, t: number) {
  const rows = d.series[g.station + ':' + g.correction]
  const q = (t - d.start) / d.step
  if (!(q >= 0 && q <= rows.length - 1)) throw RangeError('查询时刻超出星历')
  const i = Math.min(rows.length - 6, Math.max(0, Math.floor(q) - 2)),
    u = q - i
  const base = rows[i + 2],
    value = [...base]
  for (let j = 0; j < 6; j++) {
    if (j === 2) continue
    let w = 1
    for (let k = 0; k < 6; k++) if (k !== j) w *= (u - k) / (j - k)
    for (let a = 0; a < 9; a++) value[a] += w * (rows[i + j][a] - base[a])
  }
  return value
}

// A ray in the Sun's tangent plane is v = [k*x, k*y, 1], k = tan(alpha).
// (v'Qv)(e'Qe - a²/d²) - (v'Qe)² <= 0 within the apparent Earth.
// Q = I+(a²/b²−1)nn' where n is the pole, e the direction of Earth's center.
// Divide by k² so x and y are in projected solar radii.
function limb(
  e: V,
  n: V,
  k: number,
  d: number,
  shape: Geometry['shape'],
): Silhouette {
  const a = shape === 'polar' ? B : A
  const q = shape === 'wgs84' ? (A / B) ** 2 - 1 : 0
  const p = dot(e, n),
    u = 1 + q * p * p - (a / d) ** 2
  const m = e.map((v, i) => v + q * p * n[i])
  const at = (i: number, j: number) =>
    u * ((i === j ? 1 : 0) + q * n[i] * n[j]) - m[i] * m[j]
  return {
    xx: at(0, 0),
    xy: at(0, 1),
    yy: at(1, 1),
    bx: at(0, 2) / k,
    by: at(1, 2) / k,
    c: at(2, 2) / k ** 2,
  }
}
export function ellipse(f: Silhouette) {
  const { xx, xy, yy, bx, by, c } = f,
    det = xx * yy - xy * xy
  const x = (xy * by - bx * yy) / det,
    y = (xy * bx - xx * by) / det
  const h = -c - x * bx - y * by,
    delta = hypot(xx - yy, 2 * xy)
  const phi = 0.5 * atan2(2 * xy, xx - yy)
  return {
    x,
    y,
    phi,
    rx: sqrt((2 * h) / (xx + yy + delta)),
    ry: sqrt((2 * h) / (xx + yy - delta)),
  }
}
export const contour = (f: Silhouette, x: number, y: number) =>
  f.xx * x * x +
  2 * f.xy * x * y +
  f.yy * y * y +
  2 * (f.bx * x + f.by * y) +
  f.c

// In this single eclipse the centers never align. The first harmonic dominates
// the small quadrupole of the ellipse on each solar ring. Consequently there
// are two extrema and at most one connected visible arc. Reject other cases.
function extreme(f: Silhouette, r: number, maximum: boolean) {
  let theta = atan2(f.by, f.bx) + (maximum ? 0 : PI)
  for (let i = 0; i < 4; i++) {
    const a = cos(theta),
      b = sin(theta),
      j = a * a - b * b,
      k = 2 * a * b
    const slope =
      -f.bx * b + f.by * a + r * (((f.yy - f.xx) * k) / 2 + f.xy * j)
    const curv = -f.bx * a - f.by * b + r * ((f.yy - f.xx) * j - 2 * f.xy * k)
    theta -= slope / curv
  }
  return theta
}
const ringAt = (f: Silhouette, r: number, theta: number) =>
  contour(f, r * cos(theta), r * sin(theta))
export function ringRange(f: Silhouette, r: number) {
  const lo = extreme(f, r, false),
    hi = extreme(f, r, true)
  return { lo, hi, min: ringAt(f, r, lo), max: ringAt(f, r, hi) }
}
export function arc(f: Silhouette, r: number): [number, number] {
  const { lo, hi, min, max } = ringRange(f, r)
  if (max <= 0) return [0, 0]
  if (min >= 0) return [0, turn]
  function cut(to: number) {
    let lit = hi,
      shade = to
    for (let i = 0; i < 34; i++) {
      const mid = (lit + shade) / 2
      if (ringAt(f, r, mid) > 0) lit = mid
      else shade = mid
    }
    return (lit + shade) / 2
  }
  return [cut(lo - turn), cut(lo)]
}

function cutoff(f: Silhouette, sun: { min: number; max: number }) {
  if (sun.max <= 0 || sun.min >= 0) return 1
  // Smallest radius at which a concentric ring reaches the limb.
  let a = 0,
    b = 1
  const maximum = f.c < 0
  for (let i = 0; i < 35; i++) {
    const r = (a + b) / 2
    if (ringAt(f, r, extreme(f, r, maximum)) < 0 === maximum) a = r
    else b = r
  }
  return (a + b) / 2
}

export function frameAt(d: SkyData, g: Geometry, t: number) {
  const v = sample(d, g, t)
  const s = v.slice(0, 3) as V,
    e = v.slice(3, 6) as V,
    pole = v.slice(6, 9) as V
  const forward = unit(s),
    right = unit(cross(forward, [0, 0, 1]))
  const axes = [right, cross(right, forward), forward]
  const distance = hypot(...s),
    earthKm = hypot(...e)
  const sinAlpha = Rs / distance,
    alpha = asin(sinAlpha)
  const k = tan(alpha)
  const globe = inFrame(unit(e), axes)
  const separation = atan2(hypot(globe[0], globe[1]), globe[2])
  const f = limb(globe, inFrame(unit(pole), axes), k, earthKm, g.shape)
  if (globe[2] < 0.9 || hypot(f.bx, f.by) <= 4 * hypot(f.xx - f.yy, 2 * f.xy))
    throw RangeError('超出本次日食的几何范围')
  const rim = ringRange(f, 1)
  const phase = rim.max <= 0 ? 'umbra' : rim.min >= 0 ? 'clear' : 'partial'
  const kmRad = (v: V) => ({
    az: (atan2(v[0], v[1]) / deg + 360) % 360,
    alt: asin(v[2] / hypot(...v)) / deg,
  })
  return {
    t,
    axes,
    f,
    rim,
    phase,
    alpha,
    sinAlpha,
    k,
    separation,
    earthKm,
    distance,
    solarScale: (AU / distance) ** 2,
    tangent: cutoff(f, rim),
    sun: kmRad(s),
    earth: kmRad(e),
  }
}
export function contacts(d: SkyData, g: Geometry) {
  return [0, 1, 2, 3].map((i) => {
    let a = i < 2 ? start : 26000,
      b = i < 2 ? 26000 : end
    const test = (t: number) => {
      const edge = frameAt(d, g, t).rim
      return i === 0 || i === 3 ? edge.min : edge.max
    }
    if (test(a) > 0 === test(b) > 0) throw RangeError('无相切解')
    for (let j = 0; j < 38; j++) {
      const m = (a + b) / 2
      if (test(m) > 0 === i < 2) a = m
      else b = m
    }
    return (a + b) / 2
  })
}

export function azimuthAxes(sky: Sky, axis: V) {
  return inFrame(axis, sky.axes)
}
