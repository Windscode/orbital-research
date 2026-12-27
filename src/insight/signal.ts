import { radixTwo } from '../numerics/radixTwo'
import { eventStart, seisAxes } from '../marsSeis'
import type { SeisTrace, SeisAxis } from '../marsSeis'
import type { Complex, Instrument, Transfer } from './channel'

export const rate = 20
const total = 9599
export const nfft = 16384
const plan = radixTwo(nfft)
export const bands = {
  low: [0.11, 0.167, 0.5, 0.62],
  high: [0.2, 0.3, 1, 1.2],
} as const
export type Band = keyof typeof bands
export type Mode = 'gain' | 'full'
export type Phase = 'P' | 'S'
export type Vec = [number, number, number]
const pi = Math.PI
const rad = pi / 180
const tau = 2 * pi
export const timeAt = (i: number) => (i + 1) / rate
export const utcAt = (i: number) =>
  new Date(eventStart + timeAt(i) * 1000).toISOString().slice(11, -1)
export const clamp = (x: number, a: number, b: number) =>
  Math.min(b, Math.max(a, x))
const shoulder = (u: number) => (1 - Math.cos(pi * clamp(u, 0, 1))) / 2
export function pass(f: number, band: Band) {
  const [a, b, c, d] = bands[band]
  return shoulder(Math.min((f - a) / (b - a), (d - f) / (d - c)))
}
function product(f: number, points: Complex[]): Complex {
  let re = 1,
    im = 0
  for (const [x, y] of points) {
    const w = tau * f - y
    const next = -re * x - im * w
    im = re * w - im * x
    re = next
  }
  return [re, im]
}
/** Complex transfer from m/s to counts. Symmetric 241-tap filters are real
 * in the centred, delay-compensated evalresp convention. This is not a rule
 * for truncated or asymmetric FIR/IIR responses. */
export function transfer(h: Transfer, f: number): Complex {
  if (!(f > 0 && f <= 1.2))
    throw new RangeError('Outside tested frequency range')
  const [a, b] = product(f, h.zeros),
    [x, y] = product(f, h.poles)
  let scale = h.scale / (x * x + y * y)
  for (const { rate, values } of h.fir) {
    const i = (values.length - 1) / 2
    let sum = values[i]
    for (let k = 1; k <= i; k++)
      sum += 2 * values[i + k] * Math.cos((tau * f * k) / rate)
    scale *= sum
  }
  return [scale * (a * x + b * y), scale * (b * x - a * y)]
}
export function orientation(sensor: Pick<Instrument, 'dip' | 'azimuth'>): Vec {
  const a = sensor.azimuth * rad,
    d = sensor.dip * rad
  // StationXML dip increases down, Z in a ZNE trace increases up.
  return [-Math.sin(d), Math.cos(a) * Math.cos(d), Math.sin(a) * Math.cos(d)]
}
const cross = ([a, b, c]: Vec, [x, y, z]: Vec): Vec => [
  b * z - c * y,
  c * x - a * z,
  a * y - b * x,
]
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export function inverse(rows: Vec[]): Vec[] {
  const [a, b, c] = rows,
    x = cross(b, c),
    y = cross(c, a),
    z = cross(a, b)
  const det = dot(a, x)
  if (!Number.isFinite(det) || Math.abs(det) < 1e-6)
    throw new RangeError('仪器三轴无法独立分解')
  return [0, 1, 2].map((i) => [x[i] / det, y[i] / det, z[i] / det])
}
export function uniformGrid(trace: SeisTrace) {
  const { times, counts } = trace
  if (
    times.length !== 9600 ||
    counts.length !== 9600 ||
    trace.rate !== rate ||
    times.some(
      (v, i) =>
        !Number.isFinite(v) ||
        !Number.isFinite(counts[i]) ||
        (i && Math.abs(v - times[i - 1] - 50) > 1.01),
    ) ||
    times[0] > eventStart + 50 ||
    times.at(-1)! < eventStart + total * 50
  )
    throw new RangeError('三轴记录在此窗口内不连续')
  const wave = new Float64Array(total)
  for (let i = 0, j = 0; i < total; i++) {
    const t = eventStart + (i + 1) * 50
    while (times[j + 1] < t) j++
    const alpha = (t - times[j]) / (times[j + 1] - times[j])
    wave[i] = counts[j] + alpha * (counts[j + 1] - counts[j])
  }
  return wave
}
function spectrum(trace: SeisTrace) {
  const wave = uniformGrid(trace),
    mid = (total - 1) / 2
  const re = new Float64Array(nfft),
    im = new Float64Array(nfft)
  let sum = 0,
    sumT = 0,
    t2 = 0
  for (let i = 0; i < total; i++) {
    const t = i - mid
    sum += wave[i]
    t2 += t * t
    sumT += wave[i] * t
  }
  for (let i = 0; i < total; i++) {
    const taper = shoulder(Math.min(i, total - 1 - i) / (rate * 24))
    re[plan.order[i]] =
      (wave[i] - sum / total - (sumT / t2) * (i - mid)) * taper
  }
  plan.transform(re, im)
  return { re, im }
}
function restore(
  spec: ReturnType<typeof spectrum>,
  sensor: Instrument,
  band: Band,
  mode: Mode,
) {
  const re = new Float64Array(nfft),
    im = new Float64Array(nfft)
  for (let k = 1; (k * rate) / nfft < bands[band][3]; k++) {
    const f = (k * rate) / nfft,
      weight = pass(f, band)
    if (weight === 0) continue
    const [x, y] =
      mode === 'gain' ? [sensor.sensitivity, 0] : transfer(sensor, f)
    if (!Number.isFinite(x + y) || Math.hypot(x, y) < 1)
      throw new RangeError('仪器响应不适用于所选频带')
    // Forward transform of the conjugate, scaled to nm/s. Frequencies
    // outside the cosine shoulders and both DC and Nyquist stay at zero.
    const s = (1e9 * weight) / ((x * x + y * y) * nfft)
    const a = (spec.re[k] * x + spec.im[k] * y) * s,
      b = (spec.re[k] * y - spec.im[k] * x) * s
    re[plan.order[k]] = re[plan.order[nfft - k]] = a
    im[plan.order[k]] = b
    im[plan.order[nfft - k]] = -b
  }
  plan.transform(re, im)
  return re.slice(0, total)
}

export function instrumentAnalysis(archive: {
  channels: Instrument[]
  traces: Record<SeisAxis, SeisTrace>
}) {
  const { channels, traces } = archive
  if (
    channels.length !== 3 ||
    channels.some((c, i) => c.axis !== seisAxes[i] || c.sensitivity <= 0)
  )
    throw new RangeError('台站通道次序或增益不符')
  const rows = channels.map(orientation),
    rotation = inverse(rows)
  const axes = channels.map((c) => spectrum(traces[c.axis]))
  const cache = new Map<string, { uvw: Float64Array[]; zne: Float64Array[] }>()
  function compute(band: Band, mode: Mode) {
    const key = band + mode,
      prior = cache.get(key)
    if (prior) return prior
    const uvw = axes.map((s, i) => restore(s, channels[i], band, mode))
    const zne = rotation.map(([u, v, w]) =>
      Float64Array.from(
        uvw[0],
        (value, i) => value * u + uvw[1][i] * v + uvw[2][i] * w,
      ),
    )
    const data = { uvw, zne }
    cache.set(key, data)
    return data
  }
  return { compute, rows, rotation, channels }
}

export function windowStats(
  zne: Float64Array[],
  start: number,
  seconds: number,
) {
  if (
    !Number.isFinite(start + seconds) ||
    seconds < 0.5 ||
    start < 0.05 ||
    start + seconds > 480
  )
    throw new RangeError('选区超出八分钟记录')
  const lo = Math.ceil(start * rate) - 1,
    hi = Math.ceil((start + seconds) * rate) - 1,
    samples = hi - lo
  const [z, n, e] = zne
  let east = 0,
    north = 0,
    peakZ = 0,
    peak = lo,
    peakH = 0,
    powerH = 0,
    powerV = 0
  for (let i = lo; i < hi; i++) {
    east += e[i]
    north += n[i]
    const h = Math.hypot(n[i], e[i])
    if (Math.abs(z[i]) > peakZ) {
      peakZ = Math.abs(z[i])
      peak = i
    }
    peakH = Math.max(peakH, h)
    powerV += z[i] ** 2
    powerH += h * h
  }
  east /= samples
  north /= samples
  let nn = 0,
    ee = 0,
    ne = 0
  for (let i = lo; i < hi; i++) {
    nn += (n[i] - north) ** 2
    ee += (e[i] - east) ** 2
    ne += (e[i] - east) * (n[i] - north)
  }
  const separation = Math.hypot(nn - ee, 2 * ne)
  // Eigenvector of the larger eigenvalue of the 2x2 horizontal covariance.
  // No arrowhead: neither the sign nor propagation direction follows from PCA.
  const angle =
    separation > 1e-10 * (nn + ee)
      ? (Math.atan2(2 * ne, nn - ee) / (2 * rad) + 180) % 180
      : null
  return {
    angle,
    dominance: nn + ee > 0 ? 0.5 * (1 + separation / (nn + ee)) : null,
    start,
    seconds,
    lo,
    hi,
    samples,
    rmsH: Math.sqrt(powerH / samples),
    rmsZ: Math.sqrt(powerV / samples),
    peakZ,
    peakH,
    peak,
    north,
    east,
    nn: nn / samples,
    ee: ee / samples,
    ne: ne / samples,
  }
}
export type Stats = ReturnType<typeof windowStats>
export type Analysis = ReturnType<typeof instrumentAnalysis>
export type Processed = ReturnType<Analysis['compute']>
