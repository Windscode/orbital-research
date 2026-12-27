import { radixTwo } from '../numerics/radixTwo'
import { type Radar, start, stop, stepNs, width } from './archive'
import { clamp, type Filter } from './view'

export const frequencies = { paper: [15, 50, 70, 95], code: [20, 50, 80, 100] } as const
const N = 8192,
  df = 400 / N
const plan = radixTwo(N)
export function windowAt(f: number, kind: 'paper' | 'code') {
  const edge = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x, 0, 1))
  const [i, j, k, l] = frequencies[kind].map((x) => Math.round(x / df))
  const n = f / df
  return edge((n - i) / (j - i)) * edge((l - n) / (l - k))
}
function weights(kind: 'paper' | 'code') {
  return Float64Array.from({ length: N }, (_, i) => windowAt(df * Math.min(i, N - i), kind))
}
const code = weights('code'),
  paper = weights('paper')
const offset = (p: Radar, i: number, align: boolean) => (align ? p.offsets[i] : 0)
const rows = stop - start

/** Match the paper and script on a common, discrete, zero-phase raised cosine.
 * This isolates the choice of corner frequencies. We use a 768-sample prefix
 * with a validated guard on the right. The per-trace mean is still full length. */
export function transform(p: Radar, align: boolean) {
  const raw = new Float64Array(N),
    quad = new Float64Array(N),
    real = new Float64Array(N),
    imag = new Float64Array(N)
  const full = new Float64Array(rows * p.n)
  const first = new Float64Array(rows * p.n),
    second = new Float64Array(rows * p.n)
  function band(win: Float64Array, output: Float64Array, at: number) {
    for (let i = 0; i < N; i++) {
      const j = plan.order[i]
      real[j] = win[i] * raw[i]
      imag[j] = -win[i] * quad[i]
    }
    plan.transform(real, imag)
    for (let i = start; i < stop; i++) output[at + i - start] = real[i] / N
  }
  for (let n = 0; n < p.n; n++) {
    const lag = offset(p, n, align),
      scale = p.line.records[n].scale
    const m = scale[align ? 1 : 0],
      r = align ? scale[2] : 1
    raw.fill(0)
    quad.fill(0)
    for (let i = 0; i < width; i++) {
      const x = (i < lag ? 0 : p.raw[n * width + i - lag] * r) - m
      raw[plan.order[i]] = x
      if (i >= start && i < stop) full[n * rows + i - start] = x
    }
    plan.transform(raw, quad)
    band(paper, first, n * rows)
    band(code, second, n * rows)
  }
  return { full, paper: first, code: second, align }
}
type Bank = ReturnType<typeof transform>

function reduce(input: Float64Array, factor: number[], n: number, background: boolean) {
  const output = new Float64Array(input.length)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < rows; i++) {
      const k = rows * j + i
      output[k] = input[k] * factor[j]
    }
  if (!background) return output
  const diff = new Float64Array(input.length)
  const sum = new Float64Array(n + 1)
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < n; j++) sum[j + 1] = sum[j] + output[rows * j + i]
    for (let j = 0; j < n; j++) {
      const l = clamp(j - 15, 0, n - 30)
      diff[rows * j + i] = output[rows * j + i] - (sum[l + 30] - sum[l]) / 30
    }
  }
  return diff
}
const norm = (value: Float64Array, lo: number, hi: number) => {
  let a = 0,
    n = 0
  for (let j = 0; j < value.length; j += rows)
    for (let i = lo; i < hi; i++) {
      a += value[j + i - start] ** 2
      n++
    }
  return Math.sqrt(a / n)
}
export function stack(p: Radar, bank: Bank, projection: boolean, background: boolean) {
  const factor = p.line.records.map((r) => (projection ? r.scale[bank.align ? 4 : 3] : 1))
  const prepare = (x: Float64Array) => reduce(x, factor, p.n, background)
  const full = prepare(bank.full),
    paper = prepare(bank.paper),
    code = prepare(bank.code)
  const diff = code.map((x, i) => x - paper[i])
  // Each gate uses the entire line. No visual gain is applied to these measurements.
  const metrics = [
    [start, 165],
    [165, 325],
    [325, stop],
  ].map(([lo, hi]) => {
    const a = norm(paper, lo, hi),
      b = norm(code, lo, hi),
      d = norm(diff, lo, hi)
    return { lo, hi, a, b, d, relative: a ? d / a : 0 }
  })
  return { full, paper, code, diff, metrics }
}
export type Stack = ReturnType<typeof stack>
export const sampleAt = (a: Float64Array, index: number, sample: number) =>
  a[index * rows + sample - start]

export function palette(values: Stack, band: Filter, fixed: boolean) {
  const a = values[band]
  // Reference both filters to the identical paper-window scale. Only the
  // difference panel uses its own stretch. Never change the reported amplitudes.
  const reference = band === 'diff' ? values.diff : band === 'full' ? values.full : values.paper
  const count = a.length / rows
  const scale = new Float64Array(rows)
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < count; j++) scale[i] += reference[j * rows + i] ** 2 / count
  const common = Math.sqrt(scale.reduce((s, x) => s + x, 0) / rows)
  const gain = scale.map((_, i) => {
    if (fixed) return common
    const lo = Math.max(0, i - 5),
      hi = Math.min(rows, i + 6)
    let s = 0
    for (let j = lo; j < hi; j++) s += scale[j]
    return Math.sqrt(s / (hi - lo))
  })
  const signed = a.map((x, i) => clamp(x / (3 * Math.max(gain[i % rows], 1e-18)), -1, 1))
  return { signed, gain }
}

export const light = 0.299792458 // m/ns
export function depthAt(sample: number, epsilon: number, delay: number) {
  const speed = light / Math.sqrt(epsilon),
    t = (sample - start - delay) * stepNs
  const depth = t > 0 ? (speed * t) / 2 : null
  return { speed, t, depth, increment: (speed * stepNs) / 2 }
}

/** Nearest trace, measured horizontal distances. The extra self-test interval
 * stays unfilled, so a discontinuity never reappears as a new observation. */
export function findTrace(p: Radar, fraction: number, blank = false) {
  const x = p.range * clamp(fraction, 0, 1)
  let lo = 0,
    hi = p.n - 1
  while (hi > lo + 1) {
    const m = (hi + lo) >> 1
    if (p.line.records[m].distance > x) hi = m
    else lo = m
  }
  const left = x - p.line.records[lo].distance,
    right = p.line.records[hi].distance - x
  if (
    blank &&
    p.line.records[hi].record !== p.line.records[lo].record + 1 &&
    Math.min(left, right) > 0.125
  )
    return -1
  return left <= right ? lo : hi
}
