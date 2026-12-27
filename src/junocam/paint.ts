import { bandStride, frameStride, height, width, type Data, type Band } from './archive'
import { side, type Mosaic } from './geometry'
import type { View } from './view'

export const ink = ['#6eb8ff', '#62ebb0', '#ff8b76']
const rgb = [
  [110, 184, 255],
  [98, 235, 176],
  [255, 139, 118],
] as const
function tone(a: Data, raw: boolean, b: Band) {
  const t = new Uint8ClampedArray(256)
  for (let i = 0; i < 256; i++)
    t[i] = 255 * (raw ? i / 145 : Math.sqrt(Math.max(0, a.rdr[b][i]) / 3000))
  return t
}
export function picture(a: Data, m: Mosaic, v: Pick<View, 'i' | 'raw' | 'mark' | 'b'>) {
  const out = new Uint8ClampedArray(side * side * 4)
  const [blue, green, red] = m.pick
  const B = tone(a, v.raw, 0),
    G = tone(a, v.raw, 1),
    R = tone(a, v.raw, 2)
  const low = v.i * frameStride,
    high = low + frameStride
  let selected = 0
  for (let j = 0; j < side * side; j++) {
    const k = 4 * j,
      day = m.lighting[j]
    const x = j % side,
      y = Math.floor(j / side)
    out[k + 3] = 255
    if (day < -1) {
      out[k] = 10
      out[k + 1] = 21
      out[k + 2] = 31
      continue
    }
    const observed = red[j] >= 0 && green[j] >= 0 && blue[j] >= 0
    if (observed) {
      out[k] = R[a.scan[red[j]]]
      out[k + 1] = G[a.scan[green[j]]]
      out[k + 2] = B[a.scan[blue[j]]]
    } else {
      const hatch = (x + y) % 11 === 0 ? 6 : 0
      out[k] = 17 + hatch
      out[k + 1] = 30 + hatch
      out[k + 2] = 41 + hatch
      if (Math.abs(day) < 0.005) {
        out[k] = 66
        out[k + 1] = 85
        out[k + 2] = 89
      }
    }
    for (let b = 0; b < 3; b++) {
      const picked = m.pick[b]
      if (picked[j] < low || picked[j] >= high) continue
      selected++
      if (!v.mark) continue
      const boundary =
        picked[j - side] < low ||
        picked[j - side] >= high ||
        picked[j + side] < low ||
        picked[j + side] >= high
      const alpha = boundary ? 0.94 : b === v.b ? 0.56 : 0.27
      const colour = rgb[b]
      for (let c = 0; c < 3; c++) out[k + c] = out[k + c] * (1 - alpha) + alpha * colour[c]
    }
  }
  return { out, selected }
}
export function stripe(a: Data, i: number, b: Band) {
  const out = new Uint8ClampedArray(bandStride * 4)
  const start = i * frameStride + b * bandStride
  for (let j = 0; j < height * width; j++) {
    const c = (a.scan[start + j] * 255) / 145
    out[4 * j] = c
    out[4 * j + 1] = c
    out[4 * j + 2] = c
    out[4 * j + 3] = 255
  }
  return out
}
export function put(canvas: HTMLCanvasElement | null, bytes: Uint8ClampedArray) {
  if (!canvas) return
  const c = canvas.getContext('2d')
  if (!c) return
  const img = c.createImageData(canvas.width, canvas.height)
  img.data.set(bytes)
  c.putImageData(img, 0, 0)
}
