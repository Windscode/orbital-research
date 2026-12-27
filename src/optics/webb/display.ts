import {
  at,
  chipWidth,
  halfChip,
  fraction,
  type ImageResult,
  type PhaseData,
  type SegmentFit,
} from './wave'
import { clip, type State, type displays, nameOf } from './session'
export type Color = [number, number, number]
type Stop = [number, ...Color]
const fire: Stop[] = [
  [0, 5, 9, 17],
  [0.12, 15, 24, 52],
  [0.3, 42, 63, 104],
  [0.48, 125, 77, 104],
  [0.64, 216, 100, 69],
  [0.82, 255, 192, 94],
  [1, 255, 254, 225],
]
const snow: Stop[] = [
  [0, 36, 68, 129],
  [0.21, 60, 126, 173],
  [0.4, 138, 201, 208],
  [0.5, 233, 236, 219],
  [0.63, 248, 192, 134],
  [0.82, 217, 105, 58],
  [1, 142, 45, 47],
]
function colors(stops: Stop[]) {
  const result: Color[] = []
  for (let i = 0; i <= 4096; i++) {
    const t = i / 4096
    const hi = Math.max(
        1,
        stops.findIndex((s) => s[0] >= t),
      ),
      a = stops[hi - 1],
      b = stops[hi]
    const v = (t - a[0]) / (b[0] - a[0])
    result.push(
      [1, 2, 3].map((k) => Math.round(a[k] + v * (b[k] - a[k]))) as Color,
    )
  }
  return result
}
const map = colors(fire),
  diverging = colors(snow)
export const psfColor = (v: number, depth: number) =>
  map[Math.round(4096 * clip(1 + Math.log10(Math.max(v, 1e-14)) / depth, 0, 1))]
export const waveColor = (v: number, extent: number) =>
  diverging[Math.round(2048 + 2048 * clip(v / extent, -1, 1))]
export function phaseAt(
  data: PhaseData,
  fits: SegmentFit[],
  mode: keyof typeof displays,
  i: number,
) {
  if (!data.labels[i]) return NaN
  if (mode === 'before' || mode === 'after') return data[mode][i]
  const d = data.after[i] - data.before[i]
  return mode === 'residual' ? d - fits[data.labels[i] - 1].value(i) : d
}
export function screenXY(i: number) {
  return [(i % 256) + 0.5, 255.5 - (i >> 8)] as const
}
export function waveCell(u: number, v: number) {
  return (
    clip(Math.floor(256 * u), 0, 255) +
    256 * (255 - clip(Math.floor(256 * v), 0, 255))
  )
}
export const extent = (mode: keyof typeof displays) =>
  mode === 'residual' ? 45 : 250
export function drawMap(
  c: HTMLCanvasElement,
  data: PhaseData,
  fits: SegmentFit[],
  view: keyof typeof displays,
) {
  const ctx = c.getContext('2d')
  if (!ctx) return
  const img = ctx.createImageData(256, 256)
  const scale = extent(view)
  for (let i = 0; i < 65536; i++) {
    if (!data.labels[i]) continue
    const k = 4 * ((255 - (i >> 8)) * 256 + (i % 256))
    const p = waveColor(phaseAt(data, fits, view, i), scale)
    img.data[k] = p[0]
    img.data[k + 1] = p[1]
    img.data[k + 2] = p[2]
    img.data[k + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
}
export const radiusInCells = (image: ImageResult, span: State['span']) =>
  span === 'wide'
    ? 90
    : span === 'core'
      ? 19
      : Math.min(halfChip, Math.round(0.65 / image.step))
export function drawStar(c: HTMLCanvasElement, image: ImageResult, s: State) {
  const ctx = c.getContext('2d')
  if (!ctx) return
  const r = radiusInCells(image, s.span)
  const size = 2 * r + 1
  c.width = c.height = size
  const surface = ctx.createImageData(size, size)
  for (let row = 0; row < size; row++)
    for (let col = 0; col < size; col++) {
      const k = 4 * (row * size + col)
      const val =
        image.chip[(halfChip + r - row) * chipWidth + halfChip + col - r]
      const rgb = psfColor(val, s.depth)
      surface.data[k] = rgb[0]
      surface.data[k + 1] = rgb[1]
      surface.data[k + 2] = rgb[2]
      surface.data[k + 3] = 255
    }
  ctx.putImageData(surface, 0, 0)
}
export function profileCsv(pre: ImageResult, post: ImageResult, s: State) {
  const rows = [
    'wavelength_nm,model,segment,piston_nm,offset_sample,offset_arcsec,pre_x,post_x,pre_y,post_y,pre_encircled,post_encircled',
  ]
  for (let x = -halfChip; x <= halfChip; x++) {
    const a = x * pre.step
    rows.push(
      [
        s.wave,
        s.mode,
        nameOf(s.id),
        s.mode === 'piston' ? s.piston : 0,
        x,
        a,
        at(pre, x, 0),
        at(post, x, 0),
        at(pre, 0, x),
        at(post, 0, x),
        x < 0 ? '' : fraction(pre, a),
        x < 0 ? '' : fraction(post, a),
      ].join(','),
    )
  }
  return rows.join('\n') + '\n'
}

/** Every distinct ring of grid centres within a chosen field. A ray crossing
 * a sample centre changes the fraction in one step, with no interpolation. */
export function growth(image: ImageResult, maxMas = 400) {
  const R = maxMas / (1000 * image.step)
  if (!Number.isFinite(R) || R < 0 || R > halfChip)
    throw RangeError('Invalid radial range')
  const weights = new Float64Array(Math.floor(R * R) + 1),
    n = Math.floor(R)
  for (let j = -n; j <= n; j++)
    for (let i = -n; i <= n; i++) {
      const k = i * i + j * j
      if (k < weights.length) weights[k] += at(image, i, j)
    }
  let total = 0
  const out: [number, number][] = []
  for (let k = 0; k < weights.length; k++) {
    if (!weights[k] && k !== 0) continue
    total += weights[k]
    out.push([Math.sqrt(k) * image.step * 1000, total / image.total])
  }
  return out
}
export function outline(fit: SegmentFit, labels: Uint8Array) {
  const id = fit.id
  let d = ''
  for (const i of fit.indices) {
    const x = i % 256,
      y = 255 - (i >> 8)
    if (!x || labels[i - 1] !== id) d += 'M' + x + ' ' + y + 'v1'
    if (x === 255 || labels[i + 1] !== id) d += 'M' + (x + 1) + ' ' + y + 'v1'
    if (!y || labels[i + 256] !== id) d += 'M' + x + ' ' + y + 'h1'
    if (y === 255 || labels[i - 256] !== id) d += 'M' + x + ' ' + (y + 1) + 'h1'
  }
  return d
}
