import { clamped, rows, bins, type Exposure } from './archive'
export type View = {
  e: number
  m: number
  noH: boolean
  linear: boolean
  time: Exposure
  prefix: number
}
export function readNils(hash: string): View {
  const p = new URLSearchParams(hash.split('?')[1])
  const n = (key: string, limit: number, fallback: number) => {
    const s = p.get(key) || ''
    return /^\d{1,4}$/.test(s) ? clamped(+s, limit) : fallback
  }
  return {
    e: n('energy', rows, 25),
    m: n('mass', bins, 8),
    noH: p.get('fit') === 'noH',
    linear: p.get('scale') === 'linear',
    time: p.get('time') === 'steps' ? 'steps' : p.get('time') === 'readme' ? 'readme' : 'code',
    prefix: n('prefix', 18, 17),
  }
}
export function nilsAddress(v: View, old = '') {
  const p = new URLSearchParams(old.split('?')[1])
  p.set('view', 'nils')
  for (const k of ['energy', 'mass', 'fit', 'scale', 'time', 'prefix']) p.delete(k)
  if (v.e !== 25) p.set('energy', String(v.e))
  if (v.m !== 8) p.set('mass', String(v.m))
  if (v.noH) p.set('fit', 'noH')
  if (v.linear) p.set('scale', 'linear')
  if (v.time !== 'code') p.set('time', v.time)
  if (v.prefix !== 17) p.set('prefix', String(v.prefix))
  return '#/research?' + p
}
