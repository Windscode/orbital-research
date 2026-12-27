import { disrBands, disrGround, type DisrBand, type DisrTriplet } from './disr'
import {
  inverseLens,
  surfaceDirection,
  tone,
  type Attitude,
  type Stretch,
  type SurfacePoint,
} from './disrProjection'

export type Magnification = 'close' | 'swath' | 'limb' | 'sample'
export const mapLevels: Record<Magnification, string> = {
  sample: '像元',
  close: '近景',
  swath: '广角',
  limb: '地平线',
}
export const aspect = 1.8
const rad = Math.PI / 180
export const within = ({ u, v }: { u: number; v: number }) =>
  u >= 0 && u < 1 && v >= 0 && v < 1
export function tile(
  p: Attitude,
  requested: Magnification,
  focus: SurfacePoint | null = null,
) {
  const h = p.height
  const horizon = disrGround(h, 90).horizonKm
  const zoom = requested === 'sample' && !focus ? 'close' : requested
  // The central viewing direction points right. The screen's down vector
  // points to the camera's right. Both rotations are about the local vertical.
  const sin = Math.sin(p.az * rad),
    cos = Math.cos(p.az * rad)
  const width =
    zoom === 'limb'
      ? horizon * 1.12
      : zoom === 'swath'
        ? h * 4.45
        : zoom === 'sample'
          ? h * 0.081
          : h * 1.16
  const height = width / aspect
  const x0 =
    zoom === 'sample' && focus
      ? focus.east * sin + focus.north * cos - width / 2
      : -0.057 * width
  const y0 =
    (zoom === 'sample' && focus ? focus.east * cos - focus.north * sin : 0) -
    height / 2
  function screen({ east, north }: SurfacePoint) {
    return {
      u: (east * sin + north * cos - x0) / width,
      v: (east * cos - north * sin - y0) / height,
    }
  }
  function point(u: number, v: number) {
    const x = x0 + u * width,
      y = y0 + v * height
    return { east: x * sin + y * cos, north: x * cos - y * sin }
  }
  const unit = Math.pow(10, Math.floor(Math.log10(width / 4)))
  const scale =
    (width / 4 >= 5 * unit ? 5 : width / 4 >= 2 * unit ? 2 : 1) * unit
  return {
    p,
    width,
    height,
    north: [cos, -sin],
    zoom,
    horizon,
    x0,
    y0,
    scale,
    point,
    screen,
  }
}
export type Tile = ReturnType<typeof tile>
export function fitLevel(
  p: Attitude,
  point: SurfacePoint | null,
  level: Magnification,
): Magnification {
  if (!point) return level === 'sample' ? 'limb' : level
  const levels = ['close', 'swath', 'limb'] as const
  if (level === 'sample') return level
  for (const candidate of levels.slice(levels.indexOf(level))) {
    if (within(tile(p, candidate).screen(point))) return candidate
  }
  return 'limb'
}
export function sampler(t: DisrTriplet, g: Tile, front: DisrBand) {
  const order = [front, ...disrBands.filter((b) => b !== front)]
  const cams = order.map((band) => ({
    band,
    pick: inverseLens(t.frames[band]),
  }))
  return (u: number, v: number) => {
    if (!within({ u, v })) return null
    const ray = surfaceDirection(g.p, g.point(u, v))
    if (!ray) return null
    for (const camera of cams) {
      const hit = camera.pick(ray)
      if (hit) return { band: camera.band, x: hit.x, y: hit.y, dn: hit.dn }
    }
    return null
  }
}
const tints = {
  SLI: [255, 180, 105],
  MRI: [114, 224, 218],
  HRI: [200, 176, 255],
}
export function paintFootprint(
  t: DisrTriplet,
  g: Tile,
  front: DisrBand,
  s: Stretch,
  w = 720,
) {
  const sample = sampler(t, g, front)
  const h = Math.round(w / aspect)
  const rgba = new Uint8ClampedArray(w * h * 4)
  const ids = new Uint8Array(w * h)
  const cells = g.zoom === 'sample' ? new Uint32Array(w * h) : null
  let n = 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++, n++) {
      const q = sample((x + 0.5) / w, (y + 0.5) / h)
      if (!q) continue
      ids[n] = disrBands.indexOf(q.band) + 1
      if (cells) cells[n] = (q.y << 8) + q.x
      const z = tone(t.frames[q.band], q.dn, s)
      const tint = tints[q.band]
      // Very faint colour indicates which detector supplied this cell.
      for (let i = 0; i < 3; i++)
        rgba[n * 4 + i] = z * (0.91 + (0.09 * tint[i]) / 255)
      rgba[n * 4 + 3] = 255
    }
  }
  // Boundaries follow the same inverse sampling as pointer picking.
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x,
        j = ids[i]
      if (!j) continue
      const edge =
        (x > 0 && ids[i - 1] !== j) ||
        (x < w - 1 && ids[i + 1] !== j) ||
        (y > 0 && ids[i - w] !== j) ||
        (y < h - 1 && ids[i + w] !== j)
      if (edge) {
        const tint = tints[disrBands[j - 1]]
        for (let k = 0; k < 3; k++) rgba[4 * i + k] = tint[k]
      } else if (
        cells &&
        ((x && cells[i - 1] !== cells[i]) || (y && cells[i - w] !== cells[i]))
      ) {
        for (let k = 0; k < 3; k++) rgba[4 * i + k] *= 0.68
      }
    }
  return { w, h, rgba }
}
