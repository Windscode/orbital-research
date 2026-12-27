import { thresholds, type FrameId, type Pointing, type Threshold } from './archive'
import { clamp } from './geometry'

export type Tool = 'limb' | 'pixel' | 'stars'
export type View = {
  frame: FrameId
  tool: Tool
  threshold: Threshold
  angle: number
  x: number
  y: number
  sky: Pointing
  star: number
  full: boolean
}
export type Change = (patch: Partial<View>) => void
const defaultPixel = (frame: FrameId) =>
  frame === '75p' ? { x: 432, y: 522 } : { x: 352, y: 454 }
const pose = (frame: FrameId): Pointing => (frame === '75p' ? 'state' : 'sky')
const defaults = (frame: FrameId): View => ({
  frame,
  tool: 'limb',
  threshold: 50,
  angle: 0,
  star: 0,
  full: false,
  sky: pose(frame),
  ...defaultPixel(frame),
})
export function readPluto(hash: string): View {
  const q = new URLSearchParams(hash.split('?')[1] ?? '')
  const tool =
    q.get('tool') === 'stars' ? 'stars' : q.get('tool') === 'pixel' ? 'pixel' : 'limb'
  const frame = tool === 'stars' || q.get('frame') === '72p' ? '72p' : '75p'
  const v = defaults(frame)
  function number(key: string, fallback: number, min: number, max: number) {
    const text = q.get(key)
    return text && /^-?\d{1,7}$/.test(text) ? clamp(Number(text), min, max) : fallback
  }
  const sky = q.get('sky')
  return {
    ...v,
    tool,
    threshold: thresholds.find((k) => String(k) === q.get('level')) ?? 50,
    angle: number('angle', 0, -80, 80),
    x: number('x', v.x, 0, 1023),
    y: number('y', v.y, 0, 1023),
    sky: frame === '72p' && (sky === 'state' || sky === 'extra') ? sky : v.sky,
    star: number('star', 1, 1, 9) - 1,
    full: q.get('full') === '1',
  }
}
export function changePluto(v: View, patch: Partial<View>): View {
  const frame = patch.tool === 'stars' ? '72p' : (patch.frame ?? v.frame)
  const reset = frame !== v.frame
  const next = {
    ...v,
    ...(reset ? { frame, sky: pose(frame), ...defaultPixel(frame), full: false } : {}),
    ...patch,
  }
  if (next.frame === '75p') {
    next.sky = 'state'
    if (next.tool === 'stars') next.tool = 'limb'
  }
  return next
}
export function plutoAddress(v: View, previous = '') {
  const q = new URLSearchParams(previous.includes('?') ? previous.split('?')[1] : '')
  for (const key of ['frame', 'tool', 'level', 'angle', 'x', 'y', 'sky', 'star', 'full'])
    q.delete(key)
  q.set('view', 'pluto')
  if (v.frame === '72p') q.set('frame', v.frame)
  if (v.tool !== 'limb') q.set('tool', v.tool)
  if (v.threshold !== 50) q.set('level', String(v.threshold))
  if (v.angle !== 0) q.set('angle', String(v.angle))
  const p = defaultPixel(v.frame)
  if (v.x !== p.x) q.set('x', String(v.x))
  if (v.y !== p.y) q.set('y', String(v.y))
  if (v.sky !== pose(v.frame)) q.set('sky', v.sky)
  if (v.star !== 0) q.set('star', String(v.star + 1))
  if (v.full) q.set('full', '1')
  return '#/research?' + q
}
