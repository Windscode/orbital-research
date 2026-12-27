import type {
  PolarWindow,
  PolarOptions,
  PolarBackground,
  PolarBin,
} from './burst'

export type Region = 'before' | 'signal' | 'after'
export type Control = Required<PolarOptions> & {
  t: number
  full: boolean
  net: boolean
  incident: number
  channel: number
  theta: number
  sector: number
}
export type Adjust = (value: Partial<Control>) => void
export const initial: Control = {
  before: [-75, -10],
  signal: [0, 25],
  after: [55, 110],
  band: -1,
  background: 'linear',
  live: true,
  step: 0.25,
  full: false,
  net: false,
  t: 17.25,
  incident: 200,
  channel: -1,
  theta: 90,
  sector: 0,
}
export const regions: Region[] = ['before', 'signal', 'after']
export const names = { before: '前本底', signal: '信号', after: '后本底' }
export const backgrounds: [PolarBackground, string][] = [
  ['linear', '两侧线性'],
  ['constant', '两侧合并'],
  ['before', '只用前窗'],
  ['after', '只用后窗'],
]
export const steps = [0.25, 0.5, 1, 2, 5]
export const pulses: [string, PolarWindow][] = [
  ['第一段', [0, 10]],
  ['第二段', [15, 25]],
  ['第三段', [30, 50]],
  ['前两段', [0, 25]],
  ['三段合看', [0, 50]],
]
export const bounds = [-100, 145] as const
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

export function interval(s: Control): PolarWindow {
  if (s.full) return bounds
  return [
    Math.max(bounds[0], Math.min(-5, s.signal[0] - 5)),
    Math.min(bounds[1], Math.max(55, s.signal[1] + 5)),
  ]
}
export function extent(s: Control, k: Region, b: 0 | 1) {
  const index = regions.indexOf(k)
  const min = b ? s[k][0] + 0.25 : index ? s[regions[index - 1]][1] : bounds[0]
  const max = b
    ? index === 2
      ? bounds[1]
      : s[regions[index + 1]][0]
    : s[k][1] - 0.25
  return { min, max }
}

export function moveLimit(
  s: Control,
  k: Region,
  end: 0 | 1,
  v: number,
): Partial<Control> {
  if (!Number.isFinite(v)) return {}
  const { min, max } = extent(s, k, end)
  const next: [number, number] = [...s[k]]
  next[end] = clamp(Math.round(v * 4) / 4, min, max) || 0
  return { [k]: next }
}
export function withPulse(s: Control, p: PolarWindow): Partial<Control> {
  return {
    signal: p,
    before: s.before[1] > p[0] ? initial.before : s.before,
    after: s.after[0] < p[1] ? initial.after : s.after,
    full: false,
  }
}

function readWindow(s: string | null, fallback: PolarWindow): PolarWindow {
  const match = /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(s || '')
  if (!match) return fallback
  const a = +match[1],
    b = +match[2]
  return a >= bounds[0] &&
    b <= bounds[1] &&
    b > a &&
    Number.isInteger(4 * a) &&
    Number.isInteger(4 * b)
    ? [a || 0, b || 0]
    : fallback
}

export function normalize(s: Control): Control {
  const [a, b] = interval(s)
  return { ...s, t: clamp(Math.round(s.t * 4) / 4, a, b - 0.25) || 0 }
}
export function readPolar(hash: string): Control {
  const q = new URLSearchParams(hash.split('?')[1])
  const number = (name: keyof Control, min: number, max: number, step = 1) => {
    const v = q.get(name)
    if (
      v &&
      /^-?\d+(?:\.\d+)?$/.test(v) &&
      +v >= min &&
      +v <= max &&
      Number.isInteger(+v / step)
    )
      return +v || 0
    return initial[name] as number
  }
  const s: Control = {
    ...initial,
    before: readWindow(q.get('before'), initial.before),
    signal: readWindow(q.get('signal'), initial.signal),
    after: readWindow(q.get('after'), initial.after),
    band: number('band', -1, 5),
    live: q.get('live') !== '0',
    net: q.get('net') === '1',
    full: q.get('full') === '1',
    background:
      backgrounds.find(([key]) => key === q.get('background'))?.[0] ?? 'linear',
    step: steps.find((dt) => String(dt) === q.get('step')) ?? 0.25,
    t: number('t', -100, 144.75, 0.25),
    incident: number('incident', 5, 750, 5),
    channel: number('channel', -1, 29),
    sector: number('sector', 0, 23),
    theta: number('theta', 0, 180),
  }
  if (s.before[1] > s.signal[0] || s.after[0] < s.signal[1]) {
    s.before = initial.before
    s.after = initial.after
    if (s.signal[0] < s.before[1] || s.signal[1] > s.after[0])
      s.signal = initial.signal
  }
  return normalize(s)
}

export function polarHash(s: Control) {
  const q = new URLSearchParams({ view: 'polar' })
  for (const k of Object.keys(initial) as (keyof Control)[]) {
    const v = s[k]
    if (String(v) !== String(initial[k]))
      q.set(k, typeof v === 'boolean' ? (v ? '1' : '0') : String(v))
  }
  return '#/research?' + q.toString().replace(/%2C/g, ',')
}

export function peakOf(curve: PolarBin[], signal: PolarWindow) {
  let best: PolarBin | undefined
  for (const b of curve)
    if (
      b.lo >= signal[0] &&
      b.hi <= signal[1] &&
      (!best || b.netRate > best.netRate)
    )
      best = b
  return best
}
export function windowLabel(w: PolarWindow) {
  return '[' + w[0] + ', ' + w[1] + ')'
}
export const bandLabel = (edges: number[], i: number) =>
  i < 0 ? '10–750' : edges[i] + '–' + edges[i + 1]
export const clock = (unix: number, s: number) =>
  new Date(Math.round((unix + s) * 1e3)).toISOString().slice(11, 23)
export const short = (v: number, d = 1) =>
  v
    .toLocaleString('en-US', {
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    })
    .replace('-', '−')

// CODATA 2022 electron rest energy in keV. The scattering angle is a
// 3-D deflection, distinct from the instrument-frame azimuth in the data.
export function scatter(incident: number, theta: number) {
  const mass = 510.99895069
  const radians = (theta * Math.PI) / 180
  const scattered = incident / (1 + (incident / mass) * (1 - Math.cos(radians)))
  return {
    scattered,
    recoil: incident - scattered,
    edge: (2 * incident * incident) / (mass + 2 * incident),
  }
}
