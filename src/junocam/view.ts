import { clamp, timings, type Timing, type Band } from './archive'
import { side } from './geometry'
export type View = {
  i: number
  b: Band
  mode: Timing
  level: number
  linear: boolean
  u: number
  v: number
  mark: boolean
  raw: boolean
}
export const defaults: View = {
  i: 8,
  b: 1,
  mode: 'ik',
  level: 50,
  linear: false,
  u: 110,
  v: 224,
  mark: true,
  raw: false,
}
export function readScan(hash: string): View {
  const q = new URLSearchParams(hash.split('?')[1] || '')
  function num(key: string, d: number, max: number, min = 0) {
    const s = q.get(key)
    return s && /^-?\d{1,6}$/.test(s) ? clamp(Number(s), min, max) : d
  }
  return {
    i: num('frame', 9, 28, 1) - 1,
    b: q.get('band') === 'B' ? 0 : q.get('band') === 'R' ? 2 : 1,
    mode: timings.find((t) => t === q.get('clock')) ?? 'ik',
    level: num('level', 50, 70, 30),
    linear: q.get('edge') === 'linear',
    u: num('u', defaults.u, side - 1),
    v: num('v', defaults.v, side - 1),
    mark: q.get('mark') !== '0',
    raw: q.get('tone') === 'edr',
  }
}
export function scanAddress(v: View, previous = '') {
  const q = new URLSearchParams(previous.split('?')[1] ?? '')
  for (const key of ['frame', 'band', 'clock', 'level', 'edge', 'u', 'v', 'mark', 'tone'])
    q.delete(key)
  q.set('view', 'junocam')
  if (v.i !== defaults.i) q.set('frame', String(v.i + 1))
  if (v.b !== 1) q.set('band', v.b === 0 ? 'B' : 'R')
  if (v.mode !== 'ik') q.set('clock', v.mode)
  if (v.level !== 50) q.set('level', String(v.level))
  if (v.linear) q.set('edge', 'linear')
  if (v.u !== defaults.u) q.set('u', String(v.u))
  if (v.v !== defaults.v) q.set('v', String(v.v))
  if (!v.mark) q.set('mark', '0')
  if (v.raw) q.set('tone', 'edr')
  return '#/research?' + q
}
