import readings from '../../research/observation-readings-v28.json'

// Unit projected disc. Clip to a concentric disc or annulus, then normalise
// by the whole-disc integral. No time or atmosphere in this comparison.
export function transmission(fraction: number, p: number) {
  const f = Math.max(0, Math.min(1, fraction)),
    power = 1 + p / 2
  return { center: 1 - (1 - f) ** power, limb: f ** power }
}
export const bands = readings.bands
export const masks = readings.quality
export function retention(mask: number) {
  const { fire, dump, possible, counts } = masks
  return [0, fire, dump, possible].map((bit) => {
    let total = 0,
      kept = 0
    for (const [word, n] of counts) {
      if (bit && !(word & bit)) continue
      total += n
      if (!(word & mask)) kept += n
    }
    return { total, kept, ratio: kept / total }
  })
}
export const epochs = ['0930', '1001', '1003']
export type XY = [number, number]
export type MotionView = 'native' | 'aligned' | 'detail'
export function motion(index: number, view: MotionView) {
  const [[x, y], [endX, endY], [mx, my]] = readings.motion[index]
  const dx = endX - x,
    dy = endY - y
  const align = view !== 'native'
  const a: XY = [0, 0],
    b: XY = [mx, my],
    c: XY = align ? a : [x, y],
    d: XY = align ? [dx, dy] : [endX, endY]
  const focus = view === 'detail' ? [b, d] : [a, b, c, d]
  const extent = (i: number) => {
    const values = focus.map((t) => t[i])
    const lo = Math.min(...values),
      hi = Math.max(...values)
    return { mid: (hi + lo) / 2, range: hi - lo }
  }
  const east = extent(0),
    north = extent(1)
  const scale = Math.min(286 / east.range, 122 / north.range)
  // Equatorial tangent plane, north up, east left. Same scale on both axes.
  const project = ([u, v]: XY): XY => [
    172 - (u - east.mid) * scale,
    84 - (v - north.mid) * scale,
  ]
  const unit = 45 / scale,
    base = 10 ** Math.floor(Math.log10(unit))
  const tick = [5, 2, 1].find((n) => n * base <= unit)! * base
  return {
    points: [a, b, c, d].map(project),
    scale,
    tick,
    parallax: Math.hypot(x, y),
    lengthDifference: Math.abs(Math.hypot(mx, my) - Math.hypot(dx, dy)),
    delta: Math.hypot(mx - dx, my - dy),
  }
}
export function biasedRanges(offsetMm: number) {
  const shift = offsetMm / 1000
  return readings.ranges.map(([a, b]) => ({
    hts: a + shift,
    sgf: b + shift,
    difference: a - b,
  }))
}
