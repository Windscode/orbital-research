import { disrBands, type DisrBand, type DisrId, type DisrTriplet } from './disr'
import {
  attitude,
  tiltMark,
  type Solution,
  type Stretch,
} from './disrProjection'
import { fitLevel, type Magnification } from './disrFootprint'
export type PixelPick = { band: DisrBand; x: number; y: number }
export type View = PixelPick & {
  pass: DisrId
  pose: Solution
  stretch: Stretch
  anchor: number
  zoom: Magnification
}
export type Bindings = {
  t: DisrTriplet
  v: View
  change: (next: Partial<View>) => void
}
export const initialPixel: Record<DisrBand, PixelPick> = {
  SLI: { band: 'SLI', x: 63, y: 253 },
  MRI: { band: 'MRI', x: 87, y: 228 },
  HRI: { band: 'HRI', x: 79, y: 44 },
}
export function bounded(n: number, limit: number) {
  return Math.min(limit - 1, Math.max(0, Math.floor(n)))
}
export function readDisr(hash: string): View {
  const q = new URLSearchParams(hash.split('?')[1])
  const band = disrBands.find((b) => b === q.get('band')) ?? 'MRI'
  const def = initialPixel[band]
  const num = (key: 'x' | 'y', n: number) => {
    const val = q.get(key)
    return val && /^-?\d+$/.test(val) ? bounded(Number(val), n) : def[key]
  }
  const pose = q.get('pose'),
    zoom = q.get('zoom')
  return {
    pass: q.get('pass') === 'high' ? 'high' : 'near',
    band,
    anchor: /^[0-6]$/.test(q.get('anchor') ?? '') ? Number(q.get('anchor')) : 3,
    x: num('x', { SLI: 128, MRI: 176, HRI: 160 }[band]),
    y: num('y', 256),
    pose: pose === 'predicted' || pose === 'early' ? pose : 'level',
    stretch: q.get('stretch') === 'shared' ? 'shared' : 'percentile',
    zoom:
      zoom === 'limb' ||
      zoom === 'swath' ||
      zoom === 'sample' ||
      zoom === 'close'
        ? zoom
        : band === 'SLI'
          ? 'swath'
          : 'close',
  }
}
export function disrAddress(v: View, base = '') {
  const q = new URLSearchParams(base.split('?')[1])
  q.set('view', 'disr')
  for (const k of [
    'pass',
    'band',
    'x',
    'y',
    'pose',
    'stretch',
    'zoom',
    'anchor',
  ] as const)
    q.set(k, String(v[k]))
  return '#/research?' + q.toString()
}
export function updateDisr(t: DisrTriplet, old: View, changes: Partial<View>) {
  const v = { ...old, ...changes }
  if (
    v.pass !== t.id ||
    changes.zoom ||
    changes.anchor != null ||
    changes.stretch
  )
    return v
  const p = attitude(t, v.pose)
  const { hit } = tiltMark(t.frames[v.band], p, v.x, v.y)
  v.zoom = fitLevel(p, hit?.point ?? null, v.zoom)
  return v
}
export function km(d: number | null | undefined) {
  return d == null
    ? '—'
    : Math.abs(d) < 1
      ? (d * 1000).toFixed(1) + ' m'
      : d.toFixed(3) + ' km'
}
export const percent = (v: number) => 100 * v + '%'
export const fix = (n: number, d = 2) => n.toFixed(d).replace('-', '−')
