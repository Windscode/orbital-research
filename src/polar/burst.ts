/** Aggregate POLAR triggers in the detector frame, with shared exposure across subsets. */
export type PolarWindow = readonly [number, number]
export type PolarBackground = 'before' | 'after' | 'constant' | 'linear'
export interface PolarOptions {
  signal?: PolarWindow
  before?: PolarWindow
  after?: PolarWindow
  band?: number // -1 for the full 10–750 keV selection
  step?: number // display only, in s
  live?: boolean
  background?: PolarBackground
}

export interface PolarData {
  schema: number
  burst: string
  epoch: string
  unix: number
  start: number
  stop: number
  step: number
  bands: number[]
  sectors: number
  products: { name: string, url: string, archive: string, bytes: number, sha256: string, cdx: string }[]
  source: string
  readme: string
  paper: string
  credit: string
  citation: string
  audit: {
    rows: number, outsideTime: number, outsideBand: number, selected: number,
    noAngle: number, wrapped: number, atZero: number, bandCounts: number[]
  }
  counts: number[]    // [time][deposited energy][azimuth], last slot = no valid angle
  liveNs: number[]    // exposure per 0.25 s bin, in ns
  areaMicro: number[] // [incident energy][merged reconstructed energy], 10⁻⁶ cm²
}

export interface PolarSummary {
  on: number
  off: number // combined counts in the active background interval(s), before scaling
  expected: number
  net: number
  sigma: number
  exposure: number
  rate: number
  bgRate: number
  netRate: number
  sigmaRate: number
}
export type PolarBin = PolarSummary & { lo: number, hi: number }
export interface PolarResponse {
  incident: number
  area: number
  bins: { lo: number, hi: number, area: number, probability: number | null }[]
}

const allBands = [10, 50, 100, 150, 300, 500, 750]
const azimuthSlots = 25
const stride = (allBands.length - 1) * azimuthSlots
const nTicks = 980
const tick = 0.25

function checkData(data: PolarData) {
  if (data?.schema !== 1 || data.burst !== 'GRB 170207A' || data.unix !== 1486503903.67 ||
      data.start !== -100 || data.stop !== 145 || data.step !== tick ||
      data.bands?.length !== allBands.length || !allBands.every((b, i) => data.bands[i] === b) ||
      data.sectors !== azimuthSlots - 1 || data.counts?.length !== nTicks * stride ||
      data.liveNs?.length !== nTicks || data.areaMicro?.length !== 150 * 30) {
    throw new RangeError('POLAR 数据版本、时标或分箱不符')
  }
}

export function polarResponse(data: PolarData, incidentKeV: number): PolarResponse {
  checkData(data)
  if (!Number.isInteger(incidentKeV) || incidentKeV < 5 || incidentKeV > 750 || incidentKeV % 5 !== 0) {
    throw new RangeError('入射道中心须为 5 至 750 keV 的 5 keV 整数倍')
  }
  const offset = (incidentKeV / 5 - 1) * 30
  const row = data.areaMicro.slice(offset, offset + 30)
  const total = row.reduce((sum, value) => {
    if (!Number.isSafeInteger(value) || value < 0) throw new RangeError('响应矩阵损坏')
    return sum + value
  }, 0)
  // The first two incident channels have zero area, so conditioning is undefined.
  const bins = row.map((value, i) => ({
    lo: 2.5 + 25 * i, hi: 27.5 + 25 * i, area: value / 1e6, probability: total ? value / total : null
  }))
  return { incident: incidentKeV, area: total / 1e6, bins }
}

export function analyzePolar(data: PolarData, options: PolarOptions = {}) {
  checkData(data)
  const {
    signal = [0, 25], before = [-75, -10], after = [55, 110], band = -1, step = tick,
    live = true, background = 'linear'
  } = options
  const valid = ([a, b]: PolarWindow) => a >= data.start && b <= data.stop && a < b &&
    Number.isInteger(a / tick) && Number.isInteger(b / tick)
  if (![before, signal, after].every(valid) || before[1] > signal[0] || signal[1] > after[0]) {
    throw new RangeError('前本底、信号、后本底必须互不重叠，范围在 −100 至 145 s，端点按 0.25 s 对齐')
  }
  if (![0.25, 0.5, 1, 2, 5].includes(step) || !Number.isInteger(band) || band < -1 || band >= allBands.length - 1 ||
      typeof live !== 'boolean' || !['before', 'after', 'constant', 'linear'].includes(background)) {
    throw new RangeError('请检查能段、步长和本底选项')
  }

  const at = (s: number) => (s - data.start) / tick
  const time = (i: number) => data.start + i * tick
  // Cumulative counts, exposure and first moment permit exact integration of a
  // linear background over the selected live times, including partial overlaps.
  const count = new Float64Array(nTicks + 1)
  const exposure = new Float64Array(nTicks + 1)
  const moment = new Float64Array(nTicks + 1)
  const useBand = (k: number) => band === -1 || k === band
  const windows = [signal, before, after].map(([a, b]) => ({
    i: at(a), j: at(b), bands: Array<number>(allBands.length - 1).fill(0),
    angles: Array<number>(azimuthSlots).fill(0)
  }))
  for (let i = 0; i < nTicks; i++) {
    const window = windows.find(w => w.i <= i && i < w.j)
    const ns = data.liveNs[i]
    if (!Number.isInteger(ns) || ns <= 0 || ns > tick * 1e9) throw new RangeError('曝光时长异常')
    const e = live ? ns / 1e9 : tick
    exposure[i + 1] = exposure[i] + e
    moment[i + 1] = moment[i] + e * (time(i) + tick / 2)
    count[i + 1] = count[i]
    for (let k = 0; k < allBands.length - 1; k++) {
      const selected = useBand(k)
      let n = 0
      for (let j = 0; j < azimuthSlots; j++) {
        const c = data.counts[i * stride + k * azimuthSlots + j]
        if (!Number.isSafeInteger(c) || c < 0) throw new RangeError('计数矩阵损坏')
        n += c
        if (selected && window) window.angles[j] += c
      }
      if (window) window.bands[k] += n
      if (selected) count[i + 1] += n
    }
  }

  function interval(i: number, j: number) {
    const elapsed = exposure[j] - exposure[i]
    return {
      lo: time(i), hi: time(j), exposure: elapsed, center: (moment[j] - moment[i]) / elapsed,
      on: count[j] - count[i]
    }
  }
  const [on, left, right] = windows.map(w => interval(w.i, w.j))
  function scale(target: ReturnType<typeof interval>) {
    const fraction = background === 'before' ? 0 : background === 'after' ? 1 :
      background === 'constant' ? right.exposure / (left.exposure + right.exposure) :
        (target.center - left.center) / (right.center - left.center)
    return {
      exposure: target.exposure,
      a: target.exposure * (1 - fraction) / left.exposure,
      b: target.exposure * fraction / right.exposure
    }
  }

  function reduce({ a, b, exposure: e }: ReturnType<typeof scale>, n: number, l: number, r: number,
                  sharedLeft = 0, sharedRight = 0): PolarSummary {
    const expected = a * l + b * r
    const off = (background === 'after' ? 0 : l) + (background === 'before' ? 0 : r)
    const net = n - expected
    // For a light-curve point inside an OFF window, data and prediction covary.
    // Coefficients on shared counts are (1-a) and (1-b) rather than 1.
    const variance = n - sharedLeft - sharedRight + (1 - a) ** 2 * sharedLeft +
      (1 - b) ** 2 * sharedRight + a ** 2 * (l - sharedLeft) + b ** 2 * (r - sharedRight)
    const sigma = Math.sqrt(variance)
    return {
      on: n, off, expected, net, sigma, exposure: e,
      rate: n / e, bgRate: expected / e, netRate: net / e, sigmaRate: sigma / e
    }
  }
  function curveBin(i: number, j: number): PolarBin {
    const target = interval(i, j)
    function overlap({ i: start, j: end }: typeof windows[number]) {
      return Math.max(0, count[Math.min(j, end)] - count[Math.max(i, start)])
    }
    const point = reduce(scale(target), target.on, left.on, right.on, overlap(windows[1]), overlap(windows[2]))
    return { lo: target.lo, hi: target.hi, ...point }
  }

  const weights = scale(on)
  const summary = reduce(weights, on.on, left.on, right.on)
  const curve: PolarBin[] = []
  for (let i = 0; i < nTicks; i += step / tick) {
    curve.push(curveBin(i, Math.min(i + step / tick, nTicks)))
  }
  const [source, early, late] = windows
  const spectrum: PolarBin[] = source.bands.map((n, k) => ({
    lo: data.bands[k], hi: data.bands[k + 1],
    ...reduce(weights, n, early.bands[k], late.bands[k])
  }))
  function sector(k: number) {
    return reduce(weights, source.angles[k], early.angles[k], late.angles[k])
  }
  const angles: PolarBin[] = Array.from({ length: data.sectors }, (_, k) => ({
    lo: k * 15, hi: (k + 1) * 15, ...sector(k)
  }))
  return {
    summary, curve, spectrum, angles, missing: sector(data.sectors),
    before: left, after: right, weights: { before: weights.a, after: weights.b }
  }
}

export type PolarAnalysis = ReturnType<typeof analyzePolar>

/**
 * First 5% and 95% crossings of the integrated net rate over a complete window.
 * Negative bins are retained. Supply 0.25 s bins for coarse, misaligned edges.
 * This is sensitive to the selected interval and background, unlike a fixed catalog entry.
 */
export function polarDuration(curve: readonly PolarBin[], signal: PolarWindow) {
  const [start, stop] = signal
  if (!Number.isFinite(start) || !Number.isFinite(stop) || start >= stop) return null
  const bins = curve.filter(bin => bin.hi > start && bin.lo < stop)
  let edge = start
  let total = 0
  for (const { lo, hi, netRate } of bins) {
    if (lo !== edge || !(hi > lo) || !Number.isFinite(netRate)) return null
    total += netRate * (hi - lo)
    edge = hi
  }
  if (edge !== stop || !Number.isFinite(total) || total <= 0) return null

  function crossing(fraction: number) {
    const threshold = total * fraction
    let sum = 0
    for (const { lo, hi, netRate } of bins) {
      const next = sum + netRate * (hi - lo)
      if (next >= threshold && netRate > 0) return lo + (threshold - sum) / netRate
      sum = next
    }
    return null
  }
  const t05 = crossing(0.05)
  const t95 = crossing(0.95)
  if (t05 == null || t95 == null || t95 <= t05) return null
  return { t05, t95, duration: t95 - t05 }
}
