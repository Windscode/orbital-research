/** L'LORRI 1x1 products, FITS storage orientation. Public data in public/data/lucy/dinkinesh. */
export type XY = [number, number]
export type V3 = [number, number, number]
export type Quat = [number, number, number, number]
export type Matrix = [V3, V3, V3]
export type Rect = [number, number, number, number]
export type Payload = { name: string; length: number; sha256: string }
export type Frame = {
  id: number
  file: string
  et: number
  utc: string
  time: number
  rangeKm: number
  phase: number
  sc: V3
  angles: XY
  cd: [XY, XY]
  nominal: XY
  apparent: XY
  anchors: [number, number, number, number][]
  spkKm: number
  ck: number
  utcRoundKm: number
  saturated: number
  high: number
  windows?: [Rect, Rect]
}
export type Sip = [number[], number[]]
export type TrackingTest = {
  id: number
  time: number
  offset: [number, number, number]
  swing: XY
}
export type Geometry = {
  frames: Frame[]
  closest: { et: number; utc: string; km: number; speed: number }
  sip: Sip
  areas: Payload
  track: {
    file: Payload
    cameraToIpp: Matrix
    sampleCount: number
    ckRecords: XY
    maxStep: number
    maxMm: number
    maxPixels: number
    tests: TrackingTest[]
  }
}
export const deg = Math.PI / 180
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k]
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
export const norm = (a: V3) => Math.hypot(...a)
export const unit = (a: V3) => scale(a, 1 / norm(a))
export const angle = (a: V3, b: V3) => Math.atan2(norm(cross(a, b)), dot(a, b))
export const clamp = (x: number, a: number, b: number) =>
  Math.min(b, Math.max(a, x))
export const matVec = (m: Matrix, v: V3): V3 => [
  dot(m[0], v),
  dot(m[1], v),
  dot(m[2], v),
]
export const transpose = (m: Matrix) =>
  m.map((_, i) => [m[0][i], m[1][i], m[2][i]]) as Matrix
export function matMul(a: Matrix, b: Matrix): Matrix {
  const c = transpose(b)
  return a.map((row) => matVec(c, row)) as Matrix
}
export function celestial(v: V3): XY {
  return [
    (Math.atan2(v[1], v[0]) / deg + 360) % 360,
    Math.atan2(v[2], Math.hypot(v[0], v[1])) / deg,
  ]
}
function polynomial([a, b, c, d, e, f, g]: number[], x: number, y: number) {
  return (a + d * x + e * y) * x * x + b * x * y + (c + f * x + g * y) * y * y
}
/** FITS celestial TAN-SIP. CRPIX1/2 = 512.5 in one-based coordinates.
 * x,y below use zero-based centres. The CD matrix is in degrees.
 */
export function camera(f: Frame, sip: Sip) {
  const [l, d] = f.angles.map((v) => v * deg),
    [[a, b], [c, e]] = f.cd
  const det = a * e - b * c
  const z: V3 = [
    Math.cos(l) * Math.cos(d),
    Math.sin(l) * Math.cos(d),
    Math.sin(d),
  ]
  const east: V3 = [-Math.sin(l), Math.cos(l), 0],
    north = cross(z, east)
  function sight([x, y]: XY, distortion = true) {
    const u = x - 511.5,
      v = y - 511.5
    const m = distortion ? u + polynomial(sip[0], u, v) : u
    const n = distortion ? v + polynomial(sip[1], u, v) : v
    const t = add(
      scale(east, deg * (a * m + b * n)),
      scale(north, deg * (c * m + e * n)),
    )
    return unit(add(z, t))
  }
  function pixel(v: V3): XY {
    const k = dot(v, z) * deg
    if (k <= 0) throw RangeError('Direction behind the detector')
    const u = dot(v, east) / k,
      y = dot(v, north) / k
    const p = (e * u - b * y) / det,
      q = (a * y - c * u) / det
    let m = p,
      n = q
    for (let i = 0; i < 12; i++) {
      const x = p - polynomial(sip[0], m, n),
        z = q - polynomial(sip[1], m, n)
      const converged = Math.max(Math.abs(x - m), Math.abs(z - n)) < 1e-10
      m = x
      n = z
      if (converged) return [m + 511.5, n + 511.5]
    }
    throw RangeError('Direction beyond the polynomial model')
  }
  return { sight, pixel }
}
export function angularMeasure(f: Frame, sip: Sip, a: XY, b: XY) {
  const { sight } = camera(f, sip)
  const theta = angle(sight(a), sight(b))
  return {
    radians: theta,
    arcsec: (theta / deg) * 3600,
    metres: theta * f.rangeKm * 1000,
    pixels: Math.hypot(a[0] - b[0], a[1] - b[1]),
    linearMetres: angle(sight(a, false), sight(b, false)) * f.rangeKm * 1000,
  }
}

export async function unpack(blob: ArrayBuffer, p: Payload) {
  const reader = new Blob([blob])
    .stream()
    .pipeThrough(new DecompressionStream('deflate'))
  const data = await new Response(reader).arrayBuffer()
  if (data.byteLength !== p.length)
    throw Error('Unexpected LORRI product length')
  if (globalThis.crypto?.subtle) {
    const code = await crypto.subtle.digest('SHA-256', data)
    const digest = Array.from(new Uint8Array(code), (n) =>
      n.toString(16).padStart(2, '0'),
    ).join('')
    if (digest !== p.sha256) throw Error('LORRI data integrity failure')
  }
  return data
}
export function lanes(bytes: ArrayBuffer) {
  const u = new Uint8Array(bytes)
  let offset = 0
  const little = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1
  function read<
    T extends Uint8Array | Uint16Array | Float32Array | Float64Array,
  >(a: T) {
    const n = a.length,
      w = a.BYTES_PER_ELEMENT
    if (offset + n * w > u.length) throw RangeError('Invalid byte lanes')
    const v = new Uint8Array(a.buffer)
    for (let j = 0; j < w; j++) {
      const start = little ? j : w - j - 1
      for (let i = 0; i < n; i++) v[start + i * w] = u[offset++]
    }
    return a
  }
  const done = () => {
    if (offset !== u.length) throw RangeError('Unexpected trailing CCD bytes')
  }
  return { read, done }
}
