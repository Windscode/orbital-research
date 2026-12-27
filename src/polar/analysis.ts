import {
  analyzePolar,
  polarDuration,
  polarResponse,
  type PolarData,
  type PolarBin,
  type PolarSummary,
} from './burst'
import { backgrounds, initial, peakOf, scatter, type Control } from './settings'

export function integrate(data: PolarData, s: Control) {
  const full = analyzePolar(data, s)
  const base =
    s.step === data.step ? full : analyzePolar(data, { ...s, step: data.step })
  const peak = peakOf(full.curve, s.signal)
  const duration = polarDuration(base.curve, s.signal)
  const alternatives = backgrounds.map(([method, label]) => {
    const variant =
      method === s.background
        ? base
        : analyzePolar(data, { ...s, background: method, step: data.step })
    return {
      method,
      label,
      rate: variant.summary.netRate,
      sigma: variant.summary.sigmaRate,
      duration: polarDuration(variant.curve, s.signal),
    }
  })
  const changed = analyzePolar(data, { ...s, live: !s.live }).summary
  return { ...full, peak, duration, alternatives, changed }
}

export function reference(data: PolarData) {
  const base = analyzePolar(data, initial)
  const span = polarDuration(base.curve, [0, 50])
  return {
    curve: base.curve,
    short: polarDuration(base.curve, [0, 25])!,
    long: span!,
  }
}

export function bandsAt(data: PolarData, s: Control) {
  return data.bands
    .slice(1)
    .map((_, band) => analyzePolar(data, { ...s, band }).curve)
}
export type Integrated = ReturnType<typeof integrate>

export function responseMap(data: PolarData) {
  return Array.from({ length: 150 }, (_, i) => polarResponse(data, 5 * (i + 1)))
}

export function mostLikely(row: ReturnType<typeof polarResponse>) {
  return row.area > 0
    ? row.bins.reduce((i, b, j, a) => (b.area > a[i].area ? j : i), 0)
    : null
}

export function polarCsv(data: PolarData, s: Control, result: Integrated) {
  const { summary, curve, spectrum, angles, missing } = result
  const group = [
    'record',
    'lower_inclusive',
    'upper_exclusive',
    'axis',
    'energy_lo_keV',
    'energy_hi_keV',
    'on_count',
    'off_count',
    'effective_s',
    'estimated_bg_count',
    'net_count',
    'count_sigma',
    'total_per_s',
    'bg_per_s',
    'net_per_s',
    'sigma_per_s',
    'incident_center_keV',
    'response_cm2',
    'p_given_detected',
    'origin_utc',
    'signal_lo_s',
    'signal_hi_s',
    'before_lo_s',
    'before_hi_s',
    'after_lo_s',
    'after_hi_s',
    'bg_method',
    'dead_time_correction',
    'bin_s',
  ]
  const rows = [group.join(',')]
  const a = s.band < 0 ? 10 : data.bands[s.band],
    b = s.band < 0 ? 750 : data.bands[s.band + 1]
  const settings = [
    data.epoch,
    ...s.signal,
    ...s.before,
    ...s.after,
    s.background,
    +s.live,
    s.step,
  ]
  const value = (n: number) => Number(n.toPrecision(13))
  const add = (
    k: string,
    lo: number | string,
    hi: number | string,
    unit: string,
    v: PolarSummary,
  ) => {
    const columns = [
      v.on,
      v.off,
      v.exposure,
      v.expected,
      v.net,
      v.sigma,
      v.rate,
      v.bgRate,
      v.netRate,
      v.sigmaRate,
    ].map(value)
    const limits = k === 'energy' ? [lo, hi] : [a, b]
    rows.push(
      [k, lo, hi, unit, ...limits, ...columns, '', '', '', ...settings].join(
        ',',
      ),
    )
  }
  add('integral', ...s.signal, 's', summary)
  for (const [key, rows, unit] of [
    ['time', curve, 's'],
    ['energy', spectrum, 'keV'],
    ['azimuth', angles, 'deg'],
  ] as [string, PolarBin[], string][]) {
    for (const bin of rows) add(key, bin.lo, bin.hi, unit, bin)
  }
  add('no_angle', '', '', '', missing)
  const response = polarResponse(data, s.incident)
  for (const b of response.bins) {
    rows.push(
      [
        'response',
        b.lo,
        b.hi,
        'keV',
        '',
        '',
        ...Array(10).fill(''),
        s.incident,
        b.area,
        b.probability === null ? '' : value(b.probability),
        ...settings,
      ].join(','),
    )
  }
  return rows.join('\r\n') + '\r\n'
}

export function comptonPath(incident: number, theta: number) {
  const angle = (theta * Math.PI) / 180
  const { scattered, recoil, edge } = scatter(incident, theta)
  const scatteredX = Math.cos(angle),
    scatteredY = -Math.sin(angle)
  const dx = incident - scattered * scatteredX,
    dy = -scattered * scatteredY
  const p = Math.hypot(dx, dy)
  return {
    recoil,
    scattered,
    edge,
    ray: [scatteredX, scatteredY],
    electron: p > 0 ? [dx / p, dy / p] : null,
  }
}
