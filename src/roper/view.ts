import { geometry, start, stop, type Sol } from './archive'
export type Filter = 'code' | 'paper' | 'diff' | 'full'
export type View = {
  sol: Sol
  index: number
  sample: number
  band: Filter
  projection: boolean
  fixed: boolean
  aligned: boolean
  background: boolean
  epsilon: number
  delay: number
}
export const clamp = (x: number, low: number, high: number) => Math.max(low, Math.min(high, x))
export function preset(sol: Sol) {
  const { sample, record } = geometry[sol]
  return { sol, sample, index: record - 2 }
}
export function readRadar(hash: string): View {
  const p = new URLSearchParams(hash.split('?')[1])
  const sol = p.get('sol') === '94' ? 94 : 288
  const { sample, record, count } = geometry[sol]
  const integer = (key: string, lo: number, hi: number, fallback: number) => {
    const s = p.get(key) ?? ''
    return /^-?\d{1,4}$/.test(s) ? clamp(+s, lo, hi) : fallback
  }
  const item = integer('record', 2, count + 2, record)
  const band = p.get('band')
  const eps = p.get('eps') ?? ''
  return {
    sol,
    index: clamp(item - (item <= 64 ? 2 : 3), 0, count - 1),
    sample: integer('sample', start, stop - 1, sample),
    band: band === 'paper' || band === 'diff' || band === 'full' ? band : 'code',
    projection: p.get('norm') === 'projection',
    fixed: p.get('gain') === 'fixed',
    aligned: p.get('align') !== '0',
    background: p.get('bg') !== '0',
    epsilon: /^\d{1,2}(\.\d{1,3})?$/.test(eps) ? clamp(Math.round(+eps * 10) / 10, 2, 8) : 4.4,
    delay: integer('shift', -8, 8, 0),
  }
}
export function radarAddress(v: View, old = '') {
  const p = new URLSearchParams(old.split('?')[1])
  for (const k of [
    'sol',
    'record',
    'sample',
    'band',
    'norm',
    'gain',
    'align',
    'bg',
    'eps',
    'shift',
  ])
    p.delete(k)
  p.set('view', 'roper')
  const standard = preset(v.sol)
  if (v.sol !== 288) p.set('sol', String(v.sol))
  if (v.index !== standard.index) p.set('record', String(v.index + (v.index < 63 ? 2 : 3)))
  if (v.sample !== standard.sample) p.set('sample', String(v.sample))
  if (v.band !== 'code') p.set('band', v.band)
  if (v.projection) p.set('norm', 'projection')
  if (v.fixed) p.set('gain', 'fixed')
  if (!v.aligned) p.set('align', '0')
  if (!v.background) p.set('bg', '0')
  if (v.epsilon !== 4.4) p.set('eps', String(v.epsilon))
  if (v.delay) p.set('shift', String(v.delay))
  return '#/research?' + p
}
