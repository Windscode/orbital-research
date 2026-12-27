import type { PhaseData, SegmentFit, WaveConfig } from './wave'
import {
  webbSegments,
  webbFields,
  type WebbFieldId,
  type XY,
} from './reference'

export const panels = { psf: '星像对照', pupil: '逐片测量', rays: '四次反射' }
export const alternatives = {
  after: '调镜后',
  swap: '只换这一片',
  restore: '换回这一片',
  planar: '只改平面项',
  piston: '增加光程',
  ideal: '零像差',
}
export const displays = {
  change: '后减前',
  before: '调镜前',
  after: '调镜后',
  residual: '扣除平面',
}
export const fields = [
  ...(Object.keys(webbFields) as WebbFieldId[]),
  'AXIS',
] as const
export const fieldInfo = (name: (typeof fields)[number]) =>
  name === 'AXIS'
    ? {
        id: 'AXIS',
        ref: [0, 0] as XY,
        corners: [] as XY[],
        channel: 'axis',
        arcsecPerPixel: null,
      }
    : webbFields[name]
export const numbers = webbSegments.map((s, i) => ({ name: s.id, id: i + 1 }))
export const clip = (n: number, l: number, r: number) =>
  Math.min(r, Math.max(l, n))
export type State = Omit<WaveConfig, 'mode'> & {
  mode: keyof typeof alternatives
  view: keyof typeof panels
  span: 'core' | 'wide' | 'same'
  radius: number
  map: keyof typeof displays
  depth: number
  field: (typeof fields)[number]
  spot: number
  u: number
  v: number
  camera: 'wide' | 'rear' | 'side'
  beam: boolean
}
export type Bind = { s: State; set: (v: Partial<State>) => void }
export type PhaseBind = Bind & { data: PhaseData; fits: SegmentFit[] }
export const start: State = {
  view: 'psf',
  mode: 'after',
  id: 15,
  wave: 2000,
  piston: 500,
  span: 'wide',
  radius: 80,
  map: 'change',
  depth: 5,
  field: 'A5',
  spot: 0,
  u: -0.22,
  v: 1.3235,
  camera: 'wide',
  beam: true,
}
export const nameOf = (id: number) => webbSegments[id - 1].id
export function readWebb(hash: string): State {
  const p = new URLSearchParams(hash.split('?')[1])
  const num = (key: keyof State, l: number, r: number, factor = 1) => {
    const t = p.get(key)
    if (
      !t ||
      !/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(t) ||
      !Number.isFinite(Number(t))
    )
      return Number(start[key])
    return clip(Math.round(+t * factor) / factor, l, r)
  }
  function pick<T extends keyof State>(
    key: T,
    choices: readonly string[],
  ): State[T] {
    const t = p.get(key) ?? ''
    return choices.includes(t) ? (t as State[T]) : start[key]
  }
  const field = pick('field', fields)
  return {
    view: pick('view', Object.keys(panels)),
    mode: pick('mode', Object.keys(alternatives)),
    span: pick('span', ['core', 'wide', 'same']),
    map: pick('map', Object.keys(displays)),
    id: num('id', 1, 18),
    wave: num('wave', 700, 5000),
    piston: num('piston', -2000, 2000),
    radius: num('radius', 20, 400),
    depth: num('depth', 3, 7),
    field,
    spot: num('spot', 0, fieldInfo(field).corners.length),
    u: num('u', -3.3, 3.3, 1e4),
    v: num('v', -3.3, 3.3, 1e4),
    camera: pick('camera', ['wide', 'side', 'rear']),
    beam: p.get('beam') !== '0',
  }
}
export function webbLink(s: State, base = '') {
  const p = new URLSearchParams(base.split('?')[1])
  p.set('experiment', 'webb')
  for (const k of Object.keys(start) as (keyof State)[]) {
    if (s[k] === start[k]) p.delete(k)
    else p.set(k, s[k] === false ? '0' : String(s[k]))
  }
  return '#/lab?' + p.toString()
}
export const fmt = (x: number, d = 2) =>
  Number.isFinite(x) ? x.toFixed(d).replace('-', '−') : '—'
export const signed = (x: number, d = 2) => (x > 0 ? '+' : '') + fmt(x, d)
export function download(name: string, body: string) {
  const a = document.createElement('a')
  const uri = URL.createObjectURL(
    new Blob([body], { type: 'text/csv;charset=utf-8' }),
  )
  a.href = uri
  a.download = 'webb-' + name + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(uri), 2000)
}
export function nodeCSV(fits: SegmentFit[]) {
  return (
    [
      'segment,mask_id,pixels,x0,y0,before_rms_nm,after_rms_nm,delta_rms_nm,delta_squared_fraction,offset_nm,x_nm_per_sample,y_nm_per_sample,residual_rms_nm',
      ...fits.map((r) =>
        [
          nameOf(r.id),
          r.id,
          r.n,
          r.cx,
          r.cy,
          r.beforeNm,
          r.afterNm,
          r.changeNm,
          r.energy,
          r.mean,
          r.dx,
          r.dy,
          r.residualNm,
        ].join(','),
      ),
    ].join('\n') + '\n'
  )
}
