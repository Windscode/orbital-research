import { clamp, type Frame, type Geometry, type XY } from './imaging'
import { moonVisible } from './framing'
import { baseline, type Settings } from './ccd'
import type { Selection } from './stereo'
import type { Lock } from './tracking'
export const sections = {
  flyby: '飞掠影像',
  stereo: '两星间距',
  ccd: '去除拖影',
  error: '核对误差',
  pointing: '镜头追踪',
}
export type Section = keyof typeof sections
export type Session = Selection &
  Settings & {
    section: Section
    frame: number
    crop: 'wide' | 'focus' | 'selam'
    axes: boolean
    points: XY[]
    pick: number
    x: number
    y: number
    t: number
    lock: Lock
    close: boolean
  }
export type Bindings = {
  g: Geometry
  v: Session
  change: (patch: Partial<Session>) => void
}
export const findFrame = (g: Geometry, id: number) =>
  g.frames.find((f) => f.id === id)!
export const idsFor = (g: Geometry) =>
  g.frames.filter((f) => f.windows).map((f) => f.id)
export function readLucy(g: Geometry, hash: string): Session {
  const q = new URLSearchParams(hash.split('?')[1])
  const get = (k: string) => q.get(k) ?? ''
  function num(
    k: string,
    fallback: number,
    min: number,
    max: number,
    integer = true,
  ) {
    const text = get(k)
    if (!/^-?(?:\d+\.?\d*|\.\d+)$/.test(text) || !Number.isFinite(Number(text)))
      return fallback
    return clamp(integer ? Math.round(Number(text)) : Number(text), min, max)
  }
  const ids = idsFor(g),
    chosen = ids.filter((i) => get('ids').split(',').includes(i.toString()))
  const points: XY[] = []
  for (const t of get('mark').split('|').slice(0, 2)) {
    if (!/^\d{1,4},\d{1,4}$/.test(t)) break
    const p = t.split(',').map(Number) as XY
    if (p.some((k) => k >= 1024)) break
    points.push(p)
  }
  const s = get('section')
  const frame = g.frames.find((f) => f.id === Number(get('frame')))?.id ?? 3613
  return {
    section: Object.hasOwn(sections, s) ? (s as Section) : 'flyby',
    frame,
    crop:
      get('crop') === 'wide'
        ? 'wide'
        : get('crop') === 'selam' && moonVisible(frame)
          ? 'selam'
          : 'focus',
    axes: get('axes') === '1',
    points,
    pick: ids.find((i) => i === Number(get('pick'))) ?? 3607,
    ids: chosen.length >= 2 ? chosen : ids,
    threshold: num('threshold', 50, 30, 160),
    flux: get('weight') === 'dn',
    dx: num('dx', 0, -1, 1),
    dy: num('dy', 0, -1, 1),
    x: num('x', 637, 0, 1023),
    y: num('y', 613, 0, 1023),
    transfer: num('transfer', baseline.transfer, 0, 100),
    flat: get('flat') !== '0',
    fill: get('fill') !== '0',
    twice: get('twice') === '1',
    t: num('t', 0, g.frames[0].time, g.frames.at(-1)!.time, false),
    lock:
      get('lock') === 'body'
        ? 'body'
        : get('lock') === 'platform'
          ? 'platform'
          : 'actual',
    close: get('close') === '1',
  }
}
export function lucyLink(v: Session, base = '') {
  const q = new URLSearchParams(base.split('?')[1])
  q.set('view', 'lucy')
  q.set('section', v.section)
  const values = {
    frame: v.frame,
    crop: v.crop,
    mark: v.points.join('|'),
    axes: +v.axes,
    pick: v.pick,
    ids: v.ids.join(','),
    threshold: v.threshold,
    weight: v.flux ? 'dn' : 'area',
    dx: v.dx,
    dy: v.dy,
    x: v.x,
    y: v.y,
    transfer: v.transfer,
    flat: +v.flat,
    twice: +v.twice,
    fill: +v.fill,
    t: v.t,
    lock: v.lock,
    close: +v.close,
  }
  const defaults = {
    frame: 3613,
    crop: 'focus',
    mark: '',
    axes: 0,
    pick: 3607,
    ids: '3571,3580,3598,3601,3604,3607,3682,3685,3694',
    threshold: 50,
    weight: 'area',
    dx: 0,
    dy: 0,
    x: 637,
    y: 613,
    transfer: 100,
    flat: 1,
    twice: 0,
    fill: 1,
    t: 0,
    lock: 'actual',
    close: 0,
  }
  for (const [key, n] of Object.entries(values)) {
    if (n === defaults[key as keyof typeof values]) q.delete(key)
    else q.set(key, String(n))
  }
  return '#/research?' + q.toString().replaceAll('%2C', ',')
}
export const fmt = (n: number, d = 2) =>
  Number.isFinite(n) ? n.toFixed(d).replace('-', '−') : '—'
export const signed = (n: number, d = 2) => (n > 0 ? '+' : '') + fmt(n, d)
export const timeLabel = (f: Frame) => f.utc.slice(11, -1)
export const count = (n: number) => n.toLocaleString('en-US')
export function downloadCsv(name: string, data: string) {
  const a = document.createElement('a')
  const obj = URL.createObjectURL(
    new Blob([data], { type: 'text/csv;charset=utf-8' }),
  )
  a.download = 'lucy-' + name + '.csv'
  a.href = obj
  a.click()
  setTimeout(() => URL.revokeObjectURL(obj), 1200)
}
