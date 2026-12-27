import {
  type Sky,
  type SkyData,
  type Geometry,
  type V,
  arc,
  point,
  frameAt,
  turn,
  arcMin,
  azimuthAxes,
  PI,
  atan2,
  atan,
  cos,
  sin,
  tan,
  hypot,
  sqrt,
} from './geometry'

export type Camera = {
  x: number
  y: number
  length: number
  shutter: number
  mount: 'fixed' | 'follow'
}
export type Inputs = Geometry & Camera
export const aperture = 1.2,
  stop = 2.2
export const stops = (length: number) => [
  atan((stop - aperture) / length),
  atan((stop + aperture) / length),
]
const area = PI * aperture ** 2
export const clamp = (n: number, a: number, b: number) =>
  Math.min(b, Math.max(a, n))
export function overlap(shift: number) {
  if (shift >= stop + aperture) return 0
  if (shift <= stop - aperture) return 1
  const x = (shift ** 2 + aperture ** 2 - stop ** 2) / (2 * shift)
  const h = sqrt(Math.max(0, aperture ** 2 - x ** 2))
  return (
    (aperture ** 2 * atan2(h, x) +
      stop ** 2 * atan2(h, shift - x) -
      shift * h) /
    area
  )
}
export const transmission = (length: number, cosine: number) =>
  cosine <= 0
    ? 0
    : overlap(
        (length * sqrt(Math.max(0, (1 - cosine) * (1 + cosine)))) / cosine,
      )
export const offset = (x: number, y: number) =>
  atan(hypot(tan(x * arcMin), tan(y * arcMin)))

function gauss(n: number) {
  const res: [number, number][] = []
  for (let i = 1; i <= n; i++) {
    let x = cos((PI * (i - 0.25)) / (n + 0.5)),
      d = 0
    for (let j = 0; j < 16; j++) {
      let p = 1,
        q = 0
      for (let k = 1; k <= n; k++) {
        const last = q
        q = p
        p = ((2 * k - 1) * x * q - (k - 1) * last) / k
      }
      d = (n * (q - x * p)) / (1 - x * x)
      x -= p / d
      if (Math.abs(p / d) < 1e-15) break
    }
    // On [0,1]; sin² mapping smooths the square-root boundaries.
    const a = (PI * (x + 1)) / 2
    res.push([(1 - cos(a)) / 2, ((PI / 2) * sin(a)) / ((1 - x * x) * d * d)])
  }
  return res
}
const angular = gauss(32),
  radial = angular,
  temporal = gauss(20).reverse() // chronological CSV and plot order
type Pupil = {
  axis: V
  length: number
  amp: number
  heading: number
  cut: number[]
}
function pupil(sky: Sky, length: number, boresight: V): Pupil {
  const axis = azimuthAxes(sky, boresight)
  return {
    axis,
    length,
    amp: hypot(axis[0], axis[1]),
    heading: atan2(axis[1], axis[0]),
    cut: stops(length),
  }
}

// Integral of the projected intersection, divided by the solar-normal
// projection, on a visible arc. Split where the two pupils become tangent.
function integrateArc(p: Pupil, q: number, left: number, right: number) {
  const az = p.axis[2],
    b = p.amp * q,
    w = hypot(1, q)
  if (b < 1e-15) return (right - left) * az * transmission(p.length, az / w)
  if (az - b >= w * cos(p.cut[0]))
    return (
      (right - left) * az + b * (sin(right - p.heading) - sin(left - p.heading))
    )
  if (az + b <= w * cos(p.cut[1])) return 0
  const boundaries = [left, right]
  for (const angle of p.cut) {
    const c = (w * cos(angle) - az) / b
    if (c >= 1 || c <= -1) continue
    const arc = Math.acos(c)
    for (const phase of [p.heading + arc, p.heading - arc]) {
      const root = phase + Math.ceil((left - phase) / turn) * turn
      if (root > left && root < right) boundaries.push(root)
    }
  }
  boundaries.sort((a, b) => a - b)
  let total = 0
  for (let i = 1; i < boundaries.length; i++) {
    const a = boundaries[i - 1],
      b0 = boundaries[i],
      step = b0 - a
    const mid = az + b * cos((a + b0) / 2 - p.heading)
    if (mid <= w * cos(p.cut[1])) continue
    if (mid >= w * cos(p.cut[0])) {
      total += step * az + b * (sin(b0 - p.heading) - sin(a - p.heading))
      continue
    }
    for (const [u, weight] of angular) {
      const v = az + b * cos(a + step * u - p.heading)
      total += step * weight * v * transmission(p.length, v / w)
    }
  }
  return total
}

// Coordinates on the Sun's tangent plane are normalized by tan(alpha).
// The projected area element on the *orthographic* solar disk is
// r(1+k²)/(1+k²r²)² dr dφ. Normalization for I=mu^p is π/(1+p/2).
export function radiometry(
  d: SkyData,
  sky: Sky,
  length: number,
  axis: V | null = null,
) {
  const plain = [0, 0, 0],
    instrument = [0, 0, 0]
  const p = axis ? pupil(sky, length, axis) : undefined
  const { k, f, tangent } = sky
  if (sky.phase === 'umbra') return { plain, instrument }
  const split = [0, 1]
  if (tangent > 0 && tangent < 1) split.push(tangent)
  if (p) {
    const t = atan2(p.amp, p.axis[2])
    for (const c of p.cut) {
      for (const a of [Math.abs(t - c), t + c]) {
        if (a > 0 && a < sky.alpha) split.push(tan(a) / k)
      }
    }
  }
  split.sort((a, b) => a - b)
  for (let i = 1; i < split.length; i++) {
    const begin = split[i - 1],
      step = split[i] - begin
    if (step <= 1e-15 || (split[i] <= tangent && f.c < 0)) continue
    const full = split[i] <= tangent
    for (const [u, weight] of radial) {
      const r = begin + u * step
      const [start, end] = full ? [0, turn] : arc(f, r)
      const q = r * k,
        jac = (weight * step * r * (1 + k * k)) / (1 + q * q) ** 2 / PI
      const mu = sqrt((1 - r * r) / (1 + q * q))
      const open = end - start,
        seen = p ? integrateArc(p, q, start, end) : 0
      for (let j = 0; j < 3; j++) {
        const a = j ? d.bands[j - 1].alpha : 0
        const v = jac * (1 + a * 0.5) * mu ** a
        plain[j] += open * v
        instrument[j] += seen * v
      }
    }
  }
  if (sky.phase === 'clear') plain.fill(1)
  return { plain, instrument }
}

export function readLight(d: SkyData, sky: Sky, cam: Camera, held?: V) {
  const axis = held ?? point(sky, cam.x, cam.y)
  const { plain, instrument } = radiometry(d, sky, cam.length, axis)
  // SSI [W/m²/nm] × width [nm] × area [mm²] gives µW.
  const reference = d.bands.map(
    (b) => b.ssi * b.widthNm * sky.solarScale * area,
  )
  return {
    plain,
    instrument,
    reference,
    power: reference.map((p, i) => p * instrument[i + 1]),
  }
}
export function expose(d: SkyData, state: Inputs, t: number, n = 32) {
  if (n < 4 || n % 4 || n > 512 || !Number.isInteger(n))
    throw RangeError('曝光积分需要四的正整数倍子区间')
  const mid = frameAt(d, state, t)
  const axis =
    state.mount === 'fixed' ? point(mid, state.x, state.y) : undefined
  const times = Array.from(
    { length: n + 1 },
    (_, i) => t + state.shutter * (i / n - 0.5),
  )
  const slices = times.map((u, i) => {
    const sky = i === n / 2 ? mid : frameAt(d, state, u)
    const result = readLight(d, sky, state, axis)
    return { t: u, ...result }
  })
  const simpson = (k: number) => {
    const shots = [0, 0]
    for (let i = 0; i <= n; i += k) {
      const w = i === 0 || i === n ? 1 : (i / k) % 2 ? 4 : 2
      for (let j = 0; j < 2; j++) shots[j] += slices[i].power[j] * w
    }
    return shots.map((x) => (x * state.shutter * k) / (3 * n))
  }
  return {
    sky: mid,
    slices,
    now: slices[n / 2],
    energy: simpson(1),
    coarse: simpson(2),
    three: simpson(n / 2),
  }
}

/** A second time integral, independent of the equally spaced Simpson nodes.
 * Split at the unrounded contact instants for this station, limb and correction.
 * Keep the *original* exposure midpoint for a fixed mount, even if it is dark.
 * In totality the integrand vanishes identically. One midpoint with the entire
 * interval's weight records this fact and keeps the CSV weights auditable.
 */
export function contactExposure(
  d: SkyData,
  state: Inputs,
  result: ReturnType<typeof expose>,
  contacts: number[],
) {
  const { sky, slices } = result
  const held =
    state.mount === 'fixed' ? point(sky, state.x, state.y) : undefined
  const start = slices[0].t,
    end = slices[slices.length - 1].t
  const cuts = [start, ...contacts.filter((t) => t > start && t < end), end]
  const segments = cuts.slice(1).map((stop, index) => {
    const begin = cuts[index],
      span = stop - begin
    const mid = frameAt(d, state, begin + 0.5 * span)
    const dark = mid.phase === 'umbra'
    const rule: [number, number][] = dark ? [[0.5, 1]] : temporal
    const nodes = rule.map(([u, w]) => {
      const t = begin + span * u
      const instant = dark ? mid : frameAt(d, state, t)
      return {
        t,
        weight: span * w,
        ...readLight(d, instant, state, held),
      }
    })
    return { begin, stop, span, phase: mid.phase, dark, nodes }
  })
  const nodes = segments.flatMap((segment) => segment.nodes)
  const energy = [0, 1].map((j) =>
    nodes.reduce((sum, m) => sum + m.weight * m.power[j], 0),
  )
  const visible = segments.filter((s) => !s.dark)
  const sunlit = visible.reduce((sum, s) => sum + s.span, 0)
  const step = (end - start) / (slices.length - 1)
  const litSamples = slices.filter((s) => s.plain[0] > 0).length
  return { segments, nodes, energy, sunlit, litSamples, step }
}

export type ContactExposure = ReturnType<typeof contactExposure>

export function trace(
  d: SkyData,
  g: Geometry,
  from: number,
  to: number,
  step: number,
) {
  if (!(step > 0 && to >= from && (to - from) / step < 5000))
    throw RangeError('轨迹间隔超出范围')
  return Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => {
    const t = from + i * step,
      sky = frameAt(d, g, t)
    const a =
      sky.phase === 'umbra'
        ? [0, 0, 0]
        : sky.phase === 'clear'
          ? [1, 1, 1]
          : radiometry(d, sky, 0).plain
    return {
      t,
      values: a,
      angle: sky.separation / arcMin,
      alt: sky.sun.alt,
      az: sky.sun.az,
    }
  })
}
