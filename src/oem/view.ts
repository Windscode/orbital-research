import { CASES, type CaseId, type Example, type Model } from './experiment'

export type Selection = Example & { t: number }
export const bounds = (span: number) => {
  const margin = Math.max(1, Math.round(span / 12))
  return { min: -margin, max: span + margin }
}
export function readSelection(hash: string): Selection {
  const p = new URLSearchParams(hash.split('?')[1])
  const selected = CASES.find(item => item.id === p.get('case')) ?? CASES[0]
  const method = p.get('method') === 'lagrange' ? 'LAGRANGE' : 'LINEAR'
  const raw = p.get('t') ?? ''
  const n = Number(raw)
  const t = /^-?\d{1,3}$/.test(raw) && n >= -30 && n <= 390 ? n : selected.at
  return { id: selected.id, method, t }
}
export function address({id, method, t}: Selection, hash = '') {
  const p = new URLSearchParams(hash.split('?')[1])
  p.set('view','oem')
  p.set('case',id)
  p.set('method',method.toLowerCase())
  p.set('t',String(t))
  return '#/research?' + p.toString()
}
export function startingCase(id: CaseId, current: Selection): Selection {
  return { id, method: current.method, t: CASES.find(c => c.id === id)!.at }
}
export function timeStops(model: Model) {
  const [a,b] = model.segments
  const { min, max } = bounds(model.span)
  if (model.example) {
    const center = a.end < b.begin ? '缺口内' : a.end > b.begin ? '冲突区' : '交接'
    const edge = a.end === b.begin ? '中点' : '边界'
    return [{ at:min, label:'范围外' }, { at:120, label:'样本' }, { at:150, label:edge },
      { at:180, label:center }, { at:210, label:edge },
      { at:240, label:model.example.id === 'units' ? '错填行':'样本' }, { at:max, label:'范围外' }]
  }
  return Array.from(new Set([min,a.begin,a.end,...(b ? [b.begin,b.end] : []),max]))
    .sort((x,y) => x-y).map(at => ({at,label:at === min || at === max ? '范围外' : '端点'}))
}
export function magnitude(km: number) {
  if (km < 1e-8) return '≈ 0 m'
  if (km >= 1) return km.toFixed(4) + ' km'
  if (km < 0.001) return (km * 1e6).toFixed(3) + ' mm'
  return (km * 1000).toFixed(4) + ' m'
}
export function difference(speed: number) {
  if (speed < 1e-9) return '≈ 0 m/s'
  if (speed > 1) return speed.toFixed(4) + ' km/s'
  if (speed < 0.001) return (speed * 1e6).toFixed(3) + ' mm/s'
  return (speed * 1000).toFixed(4) + ' m/s'
}
