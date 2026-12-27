import { baseline, groundPass, recordSize, type Site } from '../relay/ground'

export const heaterStop = 18
export const capacity = 50
export const initialK = 300
export const minPower = 40
export const maxPower = 120
export const minStep = 10
export const maxStep = 800
export const conductances = Array.from(
  { length: maxStep - minStep + 1 },
  (_, i) => (minStep + i) / 100,
)
export const source = { power: 80, g: 2 }
export type Sensor = 'A' | 'B'
export type Channels = 'A' | 'AB'
export type Clock = 'sample' | 'received'
export type Quantum = 0.1 | 0.5 | 1
export type Settings = {
  site: Site
  q: Quantum
  packets: number[] | null
  channels: Channels
  clock: Clock
  probe: number | null
}
export const defaults: Settings = {
  site: baseline,
  q: 0.5,
  packets: [4, 6],
  channels: 'A',
  clock: 'sample',
  probe: null,
}

// A square pulse, same heat capacity on each side. Use the exact mean
// and difference, in kelvins above the initial temperature per watt.
export function gains(t: number, g: number) {
  const u = Math.min(t, heaterStop)
  const mean = u / (2 * capacity)
  const split =
    (-Math.expm1((-2 * g * u) / capacity) *
      Math.exp((-2 * g * (t - u)) / capacity)) /
    (4 * g)
  return { A: mean + split, B: mean - split }
}
export function temperatures(t: number, g: number, power: number) {
  const unit = gains(t, g)
  return { A: initialK + power * unit.A, B: initialK + power * unit.B }
}
function quantize(value: number, q: Quantum) {
  const n = 1 / q
  return Math.round(value * n) / n
}

export function receive(site: Site, q: Quantum) {
  return groundPass(site).final.reports.map(
    ({ sample, complete: received, sent, dropped }, i) => {
      const info = { id: i + 1, sample, received, sent, dropped }
      // An incomplete packet provides a byte count but no thermometer reading.
      if (received === null || sent !== recordSize)
        return { ...info, values: null }
      const exact = temperatures(sample, source.g, source.power)
      return {
        ...info,
        values: { A: quantize(exact.A, q), B: quantize(exact.B, q) },
      }
    },
  )
}
export type Row = ReturnType<typeof receive>[number]
export type Observation = {
  packet: number
  sensor: Sensor
  t: number
  kelvin: number
}
export function observations(
  rows: Row[],
  options: Pick<Settings, 'packets' | 'channels' | 'clock'>,
) {
  const result: Observation[] = []
  for (const row of rows) {
    if (
      !row.values ||
      row.received === null ||
      (options.packets !== null && !options.packets.includes(row.id))
    )
      continue
    const t = options.clock==='sample'?row.sample:row.received
    result.push({ packet: row.id, sensor: 'A', t, kelvin: row.values.A })
    if (options.channels === 'AB')
      result.push({ packet: row.id, sensor: 'B', t, kelvin: row.values.B })
  }
  return result
}

export type Fit = {
  g: number
  low: number
  high: number
  feasible: boolean
  error: number
  power: number
}
/**
 * For fixed G each datum requires P in [(rise-e)/gain,(rise+e)/gain].
 * Intervals on the real line have a common point iff they intersect pairwise.
 * The smallest admissible e follows from every pair and both power limits.
 * Keep this minimax witness separate from the feasible band at q/2.
 */
export function fitPower(data: Observation[], g: number, q: Quantum): Fit {
  if (!Number.isFinite(g) || g <= 0 || !data.length)
    throw new RangeError('需要正热导和至少一个测点')
  const points = data.map((d) => ({
    gain: gains(d.t, g)[d.sensor],
    rise: d.kelvin - initialK,
  }))
  let error = 0,
    low = minPower,
    high = maxPower
  for (const [i, a] of points.entries()) {
    if (!(a.gain > 0) || !Number.isFinite(a.rise))
      throw new RangeError('非法热响应')
    low = Math.max(low, (a.rise - q / 2) / a.gain)
    high = Math.min(high, (a.rise + q / 2) / a.gain)
    error = Math.max(
      error,
      a.rise - maxPower * a.gain,
      minPower * a.gain - a.rise,
    )
    for (let j = 0; j < i; j++) {
      const b = points[j]
      error = Math.max(
        error,
        Math.abs(a.rise * b.gain - b.rise * a.gain) / (a.gain + b.gain),
      )
    }
  }
  const power = Math.min(
    maxPower,
    Math.max(minPower, ...points.map((a) => (a.rise - error) / a.gain)),
  )
  return { g, low, high, feasible: low <= high, error, power }
}

export function invert(data: Observation[], q: Quantum) {
  if (!data.length) return null
  const fits = conductances.map((g) => fitPower(data, g, q))
  const branches: Fit[][] = []
  let group: Fit[] = []
  let best = fits[0],
    count = 0
  for (const fit of fits) {
    if (fit.error < best.error) best = fit
    if (fit.feasible) {
      if (!group.length) branches.push(group)
      group.push(fit)
      count++
    } else {
      group = []
    }
  }
  const bands = branches.map((part) => ({
    gMin: part[0].g,
    gMax: part[part.length - 1].g,
    pMin: Math.min(...part.map((f) => f.low)),
    pMax: Math.max(...part.map((f) => f.high)),
    part,
  }))
  return { fits, bands, best, count }
}
export type Result = NonNullable<ReturnType<typeof invert>>
export function fitAt(result: Result, probe: number | null) {
  return probe === null
    ? result.best
    : (result.fits[Math.round(probe * 100) - minStep] ?? result.best)
}
export function recordsCsv(rows: Row[], options: Settings) {
  const { mast, mask, rate, interrupt } = options.site
  const selected = observations(rows, options)
  const lines = rows.map((row) => {
    const reading = selected.find((d) => d.packet === row.id)
    return [
      row.id,
      row.sample,
      row.received ?? '',
      row.sent,
      recordSize,
      +row.dropped,
      row.values?.A.toFixed(1) ?? '',
      row.values?.B.toFixed(1) ?? '',
      options.q,
      reading ? options.channels : '',
      reading ? options.clock : '',
      reading?.t ?? '',
      mast,
      mask,
      rate,
      +interrupt,
    ].join(',')
  })
  return [
    'packet,sample_s,received_s,bytes_received,bytes_expected,dropped,T_A_K,T_B_K,quantum_K,used_channels,time_basis,model_time_s,mast_m,mask_deg,rate_kbit_s,interrupted',
    ...lines,
    '',
  ].join('\r\n')
}
