import { type Catalog, type Point, coordinates } from './brightness'
import { type Terrain, elevationAt } from './terrain'

// Orthographic drawing of the entire THEMIS crop. Distances in the horizontal
// plane are in nominal 100 m map intervals. Never use the display exaggeration
// to measure a slope, solar incidence, or elevation angle.
const floorM = -4520
export type Surface = ReturnType<typeof makeSurface>
export type Projection = ReturnType<typeof projectSurface>
export type MapLayer = 'relief' | 'coverage' | 'a' | 'b'
export const coverage = [40, 164, 179]
export const reliefStops = [
  [68, 77, 96],
  [129, 97, 91],
  [183, 121, 93],
  [221, 161, 119],
  [245, 201, 157],
  [255, 235, 205],
]
export function makeSurface(t: Terrain, c: Catalog) {
  const { width: w, height: h } = c
  const n = w * h
  const z = new Float64Array(n),
    observed = new Uint8Array(n),
    shade = new Float32Array(n)
  for (let j = 0, k = 0; j < h; j++)
    for (let i = 0; i < w; i++, k++) {
      const p = { x: i, y: j }
      z[k] = elevationAt(t, c, p)
      const { lat, lon } = coordinates(c, p),
        g = t.near
      const col = Math.floor((lon - g.west) * g.res) - g.left,
        row = Math.floor((g.north - lat) * g.res) - g.top
      observed[k] = g.counts[col + g.width * row]
    }
  // Constant NW raking light, independent of the dates of the two exposures.
  for (let i = 0; i < n; i++) {
    const r = i % w,
      x0 = Math.min(2, r),
      x1 = Math.min(2, w - 1 - r)
    const j = Math.floor(i / w),
      y0 = Math.min(2, j),
      y1 = Math.min(2, h - 1 - j)
    const a = (z[i + x1] - z[i - x0]) / (x0 + x1),
      b = (z[i + y1 * w] - z[i - y0 * w]) / (y0 + y1)

    shade[i] =
      0.47 +
      0.56 *
        Math.min(
          1,
          Math.max(
            -0.57,
            (0.59 + a * 0.085 + b * 0.047) /
              Math.hypot(1, a * 0.106, b * 0.106),
          ),
        )
  }
  return { z, w, h, observed, shade }
}

export function projectSurface(
  s: Surface,
  angle: number,
  vertical: number,
  width = 1440,
  height = Math.round(width * 0.532),
) {
  const { w, h, z } = s,
    n = w * h
  const x = new Float32Array(n),
    y = new Float32Array(n),
    depth = new Float32Array(n)
  const a = (angle * Math.PI) / 180,
    co = Math.cos(a),
    si = Math.sin(a)
  const elevation = (Math.PI * 23) / 180,
    sp = Math.sin(elevation),
    cp = Math.cos(elevation)
  let xmax = 0,
    top = Infinity,
    bottom = -Infinity
  for (let k = 0; k < n; k++) {
    const u = (k % w) - (w - 1) / 2,
      v = Math.floor(k / w) - (h - 1) / 2
    const f = si * u + co * v,
      up = ((z[k] - floorM) * vertical) / 100
    x[k] = co * u - si * v
    y[k] = sp * f - cp * up
    depth[k] = f * cp + up * sp
    top = Math.min(y[k], top)
    bottom = Math.max(f * sp, bottom)
    xmax = Math.max(xmax, Math.abs(x[k]))
  }
  const scale = Math.min(
    (0.95 * width) / (2 * xmax),
    (0.855 * height) / (bottom - top),
  )
  const base = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    x[i] = x[i] * scale + width * 0.5
    y[i] = (y[i] - (top + bottom) * 0.5) * scale + height * 0.522
    base[i] = y[i] + ((z[i] - floorM) * vertical * scale * cp) / 100
  }
  return { x, y, base, depth, width, height, scale, vertical, si, co, sp, cp }
}

export function surfacePoint(s: Surface, at: number): Point | undefined {
  if (at < 0 || at >= s.z.length) return
  return { x: at % s.w, y: Math.floor(at / s.w) }
}

export function drawSurface(
  s: Surface,
  q: Projection,
  layer: MapLayer,
  thermal?: Uint8ClampedArray,
) {
  const { width, height, depth, x, y, base, scale } = q
  const { z, w, h, observed, shade } = s
  const n = width * height
  const out = new Uint8ClampedArray(n * 4)
  // No triangle uses index 65535. Background and the cut walls cannot be picked.
  const hit = new Uint16Array(n).fill(65535),
    buffer = new Float32Array(n).fill(-Infinity)
  const stops = reliefStops
  function triangle(a: number, b: number, c: number) {
    const xa = x[a],
      ya = y[a],
      xb = x[b],
      yb = y[b],
      xc = x[c],
      yc = y[c]
    const xa0 = a % w,
      xb0 = b % w,
      xc0 = c % w,
      ya0 = (a - xa0) / w,
      yb0 = (b - xb0) / w,
      yc0 = (c - xc0) / w
    const dx = xb - xa,
      dy = yb - ya,
      ex = xc - xa,
      ey = yc - ya
    const det = dx * ey - dy * ex
    if (Math.abs(det) < 1e-6) return
    // The height gradient in screen pixels keeps the isolines legible on cliffs.
    const dz = z[b] - z[a],
      ez = z[c] - z[a]
    const grad =
      Math.hypot(ey * dz - dy * ez, dx * ez - ex * dz) / Math.abs(det)
    const imin = Math.ceil(Math.min(xa, xb, xc)),
      imax = Math.floor(Math.max(xa, xb, xc))
    const jmin = Math.ceil(Math.min(ya, yb, yc)),
      jmax = Math.floor(Math.max(ya, yb, yc))
    for (let j = jmin; j <= jmax; j++) {
      for (let i = imin; i <= imax; i++) {
        const mb = ((i - xa) * ey - (j - ya) * ex) / det,
          mc = ((j - ya) * dx - (i - xa) * dy) / det,
          ma = 1 - mb - mc
        if (ma < -1e-6 || mb < -1e-6 || mc < -1e-6) continue
        const u = j * width + i
        const d = ma * depth[a] + mb * depth[b] + mc * depth[c]
        if (d < buffer[u]) continue
        buffer[u] = d
        const k = (hit[u] =
          Math.round(ma * xa0 + mb * xb0 + mc * xc0) +
          w * Math.round(ma * ya0 + mb * yb0 + mc * yc0))
        const p = u * 4
        out[p + 3] = 255
        if (thermal) {
          const at = k * 4
          if (!thermal[at + 3]) {
            const r = (i + j) % 12 < 2 ? 22 : 0
            out[p] = 27 + r
            out[p + 1] = 40 + r
            out[p + 2] = 55 + r
          } else {
            out[p] = thermal[at]
            out[p + 1] = thermal[at + 1]
            out[p + 2] = thermal[at + 2]
          }
          continue
        }
        const light = ma * shade[a] + mb * shade[b] + mc * shade[c]
        if (layer === 'coverage') {
          if (observed[k]) {
            const f = Math.min(1, 0.55 + observed[k] * 0.085)
            out[p] = coverage[0] * light
            out[p + 1] = (coverage[1] + 55 * f) * light
            out[p + 2] = (coverage[2] + 40 * f) * light
          } else {
            out[p] = 100 * light
            out[p + 1] = 106 * light
            out[p + 2] = 117 * light
          }
          continue
        }
        const value = ma * z[a] + mb * z[b] + mc * z[c]
        const f = Math.max(0, Math.min(4.99999, (value + 4400) / 100)),
          r = Math.floor(f),
          t = f - r
        const interval = Math.abs(value - 50 * Math.round(value / 50))
        const line =
          grad < 0.001
            ? 0
            : Math.min(0.66, Math.max(0, 1.23 - interval / grad)) *
              Math.min(1, 17 / grad)
        for (let channel = 0; channel < 3; channel++) {
          const v =
            (stops[r][channel] * (1 - t) + stops[r + 1][channel] * t) * light
          out[p + channel] = v + line * (244 - v)
        }
      }
    }
  }

  // Vertical cut around the crop. Draw a plain skirt, without mineral layers.
  function wall(a: number, b: number, light: number) {
    if (x[a] > x[b]) {
      const t = a
      a = b
      b = t
    }
    if (x[a] === x[b]) return
    for (let i = Math.ceil(x[a]); i <= x[b]; i++) {
      const v = (i - x[a]) / (x[b] - x[a])
      const top = y[a] + (y[b] - y[a]) * v,
        bot = base[a] + (base[b] - base[a]) * v
      for (let j = Math.ceil(top); j <= bot; j++) {
        const d =
          depth[a] * (1 - v) +
          depth[b] * v -
          ((j - top) * q.sp) / (q.cp * scale)
        if (d < buffer[i + width * j]) continue
        buffer[i + width * j] = d
        const f = light * (1 - (0.4 * (j - top)) / (bot - top))
        const idx = 4 * (i + width * j)
        out[idx] = f * 117
        out[idx + 1] = f * 80
        out[idx + 2] = f * 68
        out[idx + 3] = 255
      }
    }
  }
  const down = q.co >= 0 ? (h - 1) * w : 0,
    right = q.si >= 0 ? w - 1 : 0
  for (let i = 0; i < w - 1; i++) wall(down + i, down + i + 1, 0.88)
  for (let j = 0; j < h - 1; j++) wall(right + j * w, right + (j + 1) * w, 0.62)
  for (let j = 0; j < h - 1; j++)
    for (let i = j * w; i < j * w + w - 1; i++) {
      triangle(i, i + 1, i + w)
      triangle(i + w, i + 1, i + w + 1)
    }
  return { out, hit }
}
