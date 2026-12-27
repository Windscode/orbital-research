import first from '../research/fleet-scale-v24.json'
import more from '../research/fleet-scale-v26.json'
import calibrated from '../research/fleet-scale-v29.json'
import viewHeights from '../research/fleet-views-v26.json'

type Datum = { span: number; source: string; url: string }
type Wing = Datum & {
  id: string
  name: string
  display: string
  measure: string
  feature: string
  corners?: Datum & { description: string }
  alternate?: Datum & { label: string; located?: boolean }
}
export const wings: Wing[] = [...first, ...more, ...calibrated]
export type Pair = [string, string]
export type ScaleView = {
  pair: Pair
  align: 'left' | 'mid'
  corners: boolean
  cursor: number | null
  anchor: number | null
}

export const presets: [Pair, string][] = [
  [['dawn', 'osiris-rex'], '小行星取样与环绕'],
  [['landsat-1', 'juice'], '同差 60 cm，比例呢？'],
  [['maven', 'mro'], '磁强计与翼尖'],
  [['tianzhou', 'tiangong-2'], '空间交会'],
  [['tianwen-2', 'lucy'], '圆形太阳翼'],
  [['mro', 'bepicolombo'], '两种跨度口径'],
  [['rosetta', 'venus-express'], '欧洲深空任务'],
  [['mars-express', 'venus-express'], '火星与金星快车'],
]

export function wing(id: string) {
  return wings.find((s) => s.id === id)!
}

export function pairWith(pair: Pair, index: number, id: string): Pair {
  const next: Pair = [...pair]
  if (next[1 - index] === id) next[1 - index] = next[index]
  next[index] = id
  return next
}

const coord = (s: string | null, max: number) => {
  if (!s || !/^(?:\d{1,3})(?:\.\d{1,9})?$/.test(s)) return null
  return Number(s) <= max ? Number(s) : null
}

export function readScale(p: URLSearchParams): ScaleView {
  const ids = p.get('pair')?.split(',')
  const pair: Pair =
    ids?.length === 2 && ids[0] !== ids[1] && ids.every(wing)
      ? [ids[0], ids[1]]
      : presets[0][0]
  const view: ScaleView = {
    pair,
    align: p.get('align') === 'left' ? 'left' : 'mid',
    corners:
      p.get('basis') === 'corners' && pair.some((id) => wing(id).corners),
    cursor: null,
    anchor: null,
  }
  const { axis } = layout(view)
  return {
    ...view,
    cursor: coord(p.get('pos'), axis),
    anchor: coord(p.get('pin'), axis),
  }
}

export function scaleHash(view: ScaleView, p = new URLSearchParams()) {
  const { pair, align, corners, cursor, anchor } = view
  const q = new URLSearchParams(p)
  for (const key of ['pair', 'align', 'basis', 'pos', 'pin']) q.delete(key)
  q.set('exhibit', 'scale')
  if (pair.join() !== presets[0][0].join()) q.set('pair', pair.join())
  if (align === 'left') q.set('align', align)
  if (corners) q.set('basis', 'corners')
  if (cursor !== null) q.set('pos', String(cursor))
  if (anchor !== null) q.set('pin', String(anchor))
  return '#/vehicles?' + q.toString().replace(/%2C/gi, ',')
}

export const fixed = (value: number, digits = 3) =>
  Number(value.toFixed(digits))
// Keep full panel coordinates until the difference is evaluated. Rounding
// symmetric endpoints independently shifts the MRO baseline by 1 mm.
export const coordinate = (x: number) => fixed(x, 9)
export function layout(view: ScaleView) {
  const pair = view.pair.map(wing)
  const span = pair.map((w) => (view.corners && w.corners ? w.corners : w).span)
  const major = Math.max(...span) > 20 ? 4 : Math.max(...span) > 10 ? 2 : 1
  const axis = Math.ceil(Math.max(...span) / (2 * major)) * (2 * major)
  const zero = view.align === 'left' ? 0 : axis / 2
  const ticks = Array.from({ length: axis / major + 1 }, (_, i) => i * major)
  const plates = pair.map((record, i) => {
    const height = viewHeights[record.id as keyof typeof viewHeights]
    const width = span[i]
    const start = view.align === 'left' ? 0 : (axis - width) / 2
    const ratio = width / axis
    // A second published length need not describe the same physical points.
    // Use a detached left-aligned ruler unless their coordinates are known.
    const other = record.alternate
    const begin = start + (other?.located ? (width - other.span) / 2 : 0)
    const reference = other
      ? {
          ...other,
          start: begin,
          end: begin + other.span,
          difference: Math.abs(other.span - width),
          fraction: (100 * Math.abs(other.span - width)) / width,
        }
      : null
    return {
      reference,
      record,
      height,
      width,
      start,
      end: start + width,
      ratio,
      ratioH: (ratio * 1.04 * height) / 1600,
      structural: !!(view.corners && record.corners),
    }
  })
  const [small, big] = span[0] < span[1] ? plates : [plates[1], plates[0]]
  const stops = Array.from(
    new Set(
      [
        0,
        axis,
        zero,
        ...plates.flatMap((s) =>
          s.reference
            ? [s.start, s.end, s.reference.start, s.reference.end]
            : [s.start, s.end],
        ),
      ].map((v) => coordinate(v)),
    ),
  ).sort((a, b) => a - b)
  const cursor = view.cursor ?? coordinate(small.end)
  const freeHeight = plates[0].ratioH + plates[1].ratioH
  return {
    plates,
    ticks,
    axis,
    zero,
    cursor,
    stops,
    small,
    big,
    freeHeight,
    hasCorners: pair.some((item) => item.corners),
  }
}

// Positions in the URL always refer to the left edge of the ruler.
// Snap only for direct manipulation. Keyboard steps remain uniform.
export function slide(
  axis: number,
  stops: number[],
  px: number,
  width: number,
) {
  const raw = Math.min(axis, Math.max(0, (axis * px) / width))
  const closest = stops.reduce((a, b) =>
    Math.abs(a - raw) < Math.abs(b - raw) ? a : b,
  )
  return (Math.abs(closest - raw) * width) / axis <= 5 ? closest : fixed(raw, 2)
}

export function stepCursor(
  axis: number,
  x: number,
  key: string,
  shift: boolean,
) {
  if (key === 'Home') return 0
  if (key === 'End') return axis
  const direction =
    key === 'ArrowLeft' || key === 'ArrowDown' || key === 'PageDown'
      ? -1
      : key === 'ArrowRight' || key === 'ArrowUp' || key === 'PageUp'
        ? 1
        : 0
  if (!direction) return null
  const delta = key.startsWith('Page') ? 1 : shift ? 0.01 : 0.1
  return coordinate(Math.min(axis, Math.max(0, x + direction * delta)))
}
