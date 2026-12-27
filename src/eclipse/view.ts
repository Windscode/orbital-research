import { end, start, type Geometry, type SkyData } from './geometry'
import { type ContactExposure, type Inputs, clamp, expose } from './optics'
import { landingInitial, lo, hi, type FieldView } from './landing'
export type View = Inputs &
  FieldView & {
    t: number
    band: 'blue' | 'red' | 'uniform'
    mode: 'disk' | 'stop' | 'shutter'
    zoom: 'pair' | 'sun'
  }
export const baseline: View = {
  ...landingInitial,
  station: 'lander',
  correction: 'CN+S',
  shape: 'wgs84',
  x: 0,
  y: 0,
  length: 200,
  mount: 'fixed',
  shutter: 600,
  t: 32100,
  band: 'blue',
  mode: 'disk',
  zoom: 'sun',
}
export const recovery: View = {
  ...baseline,
  mode: 'shutter',
  shutter: 1200,
  t: 30864,
}
export const lastLight: View = { ...recovery, t: 30280 }
export const shapes: Record<Geometry['shape'], string> = {
  wgs84: 'WGS 84 椭球',
  sphere: '赤道半径球',
  polar: '极半径球',
}
export const href = '#/project?section=lunar-eclipse'
export function parseView(hash: string): View {
  const params = new URLSearchParams(hash.split('?')[1]),
    v = { ...baseline }
  for (const key of [
    'x',
    'y',
    'length',
    'shutter',
    't',
    'line',
    'column',
    'mast',
  ] as const) {
    const raw = params.get(key)
    if (!raw || !/^[-+]?\d{1,7}$/.test(raw)) continue
    const limits = {
      column: [lo, hi],
      line: [lo, hi],
      mast: [5, 40],
      x: [-75, 75],
      y: [-75, 75],
      length: [75, 450],
      shutter: [1, 1200],
      t: [start, end],
    }
    v[key] = clamp(Number(raw), limits[key][0], limits[key][1])
  }
  const oneOf = <K extends keyof View>(k: K, items: View[K][]) => {
    const val = params.get(k)
    return items.find((x) => x === val) ?? v[k]
  }
  v.look = oneOf('look', ['sky', 'region', 'site', 'shadow'])
  v.station = oneOf('station', ['lander', 'center'])
  v.correction = oneOf('correction', ['CN+S', 'NONE'])
  v.shape = oneOf('shape', ['wgs84', 'sphere', 'polar'])
  v.mount = oneOf('mount', ['fixed', 'follow'])
  v.band = oneOf('band', ['blue', 'red', 'uniform'])
  v.mode = oneOf('mode', ['disk', 'stop', 'shutter'])
  v.zoom = oneOf('zoom', ['sun', 'pair'])
  return v
}
export const viewHref = (v: View) => {
  const p = new URLSearchParams()
  for (const k of Object.keys(baseline) as (keyof View)[]) {
    if (v[k] !== baseline[k]) p.set(k, String(v[k]))
  }
  return p.size ? href + '&' + p : href
}
export const formatTime = (t: number, precision = 0) =>
  new Date(Math.round(t * 10 ** precision) * 10 ** (3 - precision))
    .toISOString()
    .slice(11, precision ? 20 + precision : 19)
export const bandIndex = (v: View) =>
  v.band === 'blue' ? 1 : v.band === 'red' ? 2 : 0
export const pct = (n: number) =>
  n > 1e-12 && n < 0.00005
    ? '<0.005%'
    : n > 0.99995 && n < 1 - 1e-10
      ? '>99.995%'
      : (n * 100).toFixed(2) + '%'
// Keep a true zero distinct from a faint sliver of photosphere near contact.
export const uJ = (n: number) =>
  n === 0
    ? '0'
    : Math.abs(n) < 0.001
      ? n.toExponential(2)
      : Math.abs(n) < 1
        ? n.toPrecision(4)
        : n.toFixed(2)
export const peakPower = (p: number) =>
  p > 0
    ? '采样最高 ' + (p < 0.001 ? p.toExponential(2) : p.toFixed(3)) + ' μW'
    : '采样点均为零'
export function energyBias(value: number, reference: number) {
  if (reference === 0) return '—'
  const error = (100 * (value - reference)) / reference
  if (error === 0) return '0%'
  const magnitude = Math.abs(error)
  if (magnitude < 0.00005) return '≈0%'
  if (magnitude < 0.005)
    return (error < 0 ? '−' : '+') + magnitude.toPrecision(2) + '%'
  const label =
    magnitude < 100
      ? magnitude.toFixed(2)
      : magnitude < 1000
        ? magnitude.toFixed(1)
        : magnitude < 1e5
          ? magnitude.toFixed(0)
          : magnitude.toExponential(1)
  return (error < 0 ? '−' : '+') + label + '%'
}

/** Keep the time coordinate of every node. When only the end or beginning
 * has any photosphere in view, magnify just that sliver and label its bounds.
 * This is based on the Earth contact, independently of the instrument stop.
 */
export function shutterWindow(
  result: ReturnType<typeof expose>,
  check: ContactExposure,
) {
  const { slices } = result
  const light = check.segments.filter((s) => !s.dark)
  const zoom = light.length === 1 && check.sunlit < 4 * check.step
  const begin = zoom ? light[0].begin : slices[0].t
  const end = zoom ? light[0].stop : slices[slices.length - 1].t
  const dark = check.segments
    .filter((s) => s.dark)
    .flatMap((s) => [s.begin, s.stop].map((t) => ({ t, power: [0, 0] })))
  const inPlot = (s: { t: number }) => s.t >= begin && s.t <= end
  const curve = [...check.nodes, ...slices, ...dark]
    .filter(inPlot)
    .sort((a, b) => a.t - b.t)
  const marks = [
    slices[0],
    slices[(slices.length - 1) / 2],
    slices[slices.length - 1],
  ].filter(inPlot)
  const peak = Math.max(...curve.flatMap((p) => p.power))
  return { begin, end, curve, marks, peak, zoom }
}

function timestamp(d: SkyData, t: number) {
  const us = Math.round(t * 1e6)
  return (
    d.utc +
    'T' +
    formatTime(Math.floor(us / 1e6)) +
    '.' +
    String(us % 1e6).padStart(6, '0') +
    'Z'
  )
}

export function table(v: View, result: ReturnType<typeof expose>, d: SkyData) {
  const { slices, energy, three, coarse } = result
  const meta = [
    v.station,
    v.correction,
    v.shape,
    v.mount,
    v.x,
    v.y,
    v.length,
    v.shutter,
    v.t,
  ]
  const header = [
    'utc',
    'elapsed_s',
    'visible_projected_fraction',
    'visible_445',
    'visible_669',
    'pupil_uniform',
    'pupil_445',
    'pupil_669',
    'full_445_uW',
    'full_669_uW',
    'input_445_uW',
    'input_669_uW',
    'weight_s',
    'weight_three_s',
    'station',
    'aberration',
    'earth',
    'tracking',
    'right_arcmin',
    'up_arcmin',
    'spacing_mm',
    'duration_s',
    'mid_utc_s',
    'simpson32_445_uJ',
    'simpson32_669_uJ',
    'simpson16_445_uJ',
    'simpson16_669_uJ',
    'three_445_uJ',
    'three_669_uJ',
    'weight_17_s',
  ]
  const n = slices.length - 1
  const lines = slices.map(({ t, plain, instrument, power, reference }, i) => {
    const w = i === 0 || i === n ? 1 : i % 2 ? 4 : 2
    const threeW = i === 0 || i === n ? 1 : i === n / 2 ? 4 : 0
    const halfW = i % 2 ? 0 : i === 0 || i === n ? 1 : i % 4 ? 4 : 2
    return [
      timestamp(d, t),
      t - slices[0].t,
      ...plain,
      ...instrument,
      ...reference,
      ...power,
      (w * v.shutter) / (3 * n),
      (threeW * v.shutter) / 6,
      ...meta,
      ...energy,
      ...coarse,
      ...three,
      (halfW * 2 * v.shutter) / (3 * n),
    ].join(',')
  })
  return [header.join(','), ...lines].join('\r\n') + '\r\n'
}
/** One row per weighted node. UTC is rounded to microseconds for display,
 * while t_utc_s and the boundaries retain the exact floating-point times. */
export function contactTable(v: View, result: ContactExposure, d: SkyData) {
  const header = [
    'utc',
    't_utc_s',
    'segment',
    'begin_utc_s',
    'end_utc_s',
    'phase',
    'rule',
    'input_445_uW',
    'input_669_uW',
    'weight_s',
    'energy_445_uJ',
    'energy_669_uJ',
    'station',
    'aberration',
    'earth',
    'tracking',
    'right_arcmin',
    'up_arcmin',
    'spacing_mm',
    'duration_s',
    'mid_utc_s',
  ]
  const rows = result.segments.flatMap((s, i) =>
    s.nodes.map(({ t, power, weight }) =>
      [
        timestamp(d, t),
        t,
        i + 1,
        s.begin,
        s.stop,
        s.phase,
        s.dark ? 'totality' : 'GL20_sin2',
        ...power,
        weight,
        ...result.energy,
        v.station,
        v.correction,
        v.shape,
        v.mount,
        v.x,
        v.y,
        v.length,
        v.shutter,
        v.t,
      ].join(','),
    ),
  )
  return [header.join(','), ...rows].join('\r\n') + '\r\n'
}

export const saveTable = (data: string, t: number, segmented = false) => {
  const blob = new Blob([data], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download =
    'eclipse_20250314_' +
    formatTime(t).replaceAll(':', '') +
    (segmented ? 'Z_contacts.csv' : 'Z.csv')
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 3000)
}
