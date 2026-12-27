import {
  bands,
  clamp,
  linear,
  offset,
  type Band,
  type Camera,
  type Data,
  type Pose,
  type Strip,
  type Timing,
  type Vec,
} from './archive'

export const norm = (a: Vec) => Math.hypot(...a)
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const scale = (a: Vec, f: number): Vec => [a[0] * f, a[1] * f, a[2] * f]
const unit = (a: Vec) => scale(a, 1 / norm(a))
const body = (m: number[], v: Vec): Vec => [
  m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
  m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
  m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
]
const deg = 180 / Math.PI
export function ray(c: Camera, b: Band, x: number, y: number): Vec {
  const u = x - c.cx,
    v = y - c.cy[b]
  let dx = u,
    dy = v
  for (let k = 0; k < 5; k++) {
    const r = dx * dx + dy * dy,
      d = 1 + c.k1 * r + c.k2 * r * r
    dx = u / d
    dy = v / d
  }
  return unit([dx, dy, c.focalMm / c.pixelMm])
}
export function project(c: Camera, b: Band, d: Vec) {
  if (d[2] <= 0) return null
  const f = c.focalMm / c.pixelMm / d[2],
    u = d[0] * f,
    v = d[1] * f,
    r = u * u + v * v,
    k = 1 + c.k1 * r + c.k2 * r * r
  return { x: u * k + c.cx, y: v * k + c.cy[b] }
}
// The visible intersection of a ray and the reference sphere, relative to its centre.
function intersect(radius: number, centre: Vec, v: Vec): Vec | null {
  const s = dot(centre, v)
  const disc = s * s - dot(centre, centre) + radius * radius
  if (s <= 0 || disc < 0) return null
  const t = s - Math.sqrt(disc)
  return [v[0] * t - centre[0], v[1] * t - centre[1], v[2] * t - centre[2]]
}
export function ground(a: Data, p: Pose, b: Band, x: number, y: number) {
  const q = intersect(a.times.radius, p.centre, ray(a.camera, b, x, y))
  return q ? body(p.toBody, q) : null
}
export function reference(a: Data) {
  // Fixed display plane. Exposure #9, corrected timing, lens repointed at the centre.
  const p = a.times.poses.ik[8]
  const c = body(p.toBody, p.centre),
    z = unit(c)
  const x = unit(body(p.toBody, [p.centre[2], 0, -p.centre[0]]))
  const y = cross(z, x)
  const r = a.times.radius,
    k = r / Math.sqrt(dot(c, c) - r * r)
  return { c, x, y, z, r, k }
}
type Ref = ReturnType<typeof reference>
export const side = 448
const radius = side * 0.462
const screen = (i: number) => (i + 0.5 - side * 0.5) / radius
export function surface(ref: Ref, u: number, v: number) {
  const x = screen(u),
    y = screen(v)
  if (x * x + y * y > 1) return null
  const d: Vec = [0, 0, 0]
  for (let j = 0; j < 3; j++) d[j] = ref.z[j] + ref.k * (ref.x[j] * x + ref.y[j] * y)
  return intersect(ref.r, ref.c, unit(d))
}
export function display(ref: Ref, q: Vec) {
  if (dot(q, ref.c) + ref.r * ref.r >= 0) return null
  const factor = radius / (ref.k * (norm(ref.c) + dot(q, ref.z)))
  return {
    u: Math.round(side / 2 - 0.5 + factor * dot(q, ref.x)),
    v: Math.round(side / 2 - 0.5 + factor * dot(q, ref.y)),
  }
}
export function coordinates(ref: Ref, u: number, v: number) {
  const q = surface(ref, u, v)
  if (!q) return null
  return { lat: deg * Math.asin(clamp(q[2] / ref.r, -1, 1)), lon: deg * Math.atan2(q[1], q[0]) }
}
export function crossing(s: Strip, level: number, expanded = false) {
  const codes = Array.from(s.codes, (x) => (expanded ? linear(x) : x))
  const low = codes.slice(0, 15).reduce((x, y) => x + y, 0) / 15
  const high = codes.slice(-15).sort((x, y) => x - y)[7]
  const threshold = low + level * 0.01 * (high - low)
  const k = codes.findIndex((x, i) => x <= threshold && codes[i + 1] > threshold)
  if (k < 0) throw Error('No threshold crossing')
  const x = s.seed - 32 + k + (threshold - codes[k]) / (codes[k + 1] - codes[k])
  return { low, high, threshold, x }
}
export function deviation(a: Data, p: Pose, b: Band, x: number, y: number) {
  const d = ray(a.camera, b, x, y)
  const separation = Math.atan2(norm(cross(d, p.centre)), dot(d, p.centre))
  return (
    (separation - Math.asin(a.times.radius / norm(p.centre))) *
    (a.camera.focalMm / a.camera.pixelMm)
  )
}
export function metrics(a: Data, mode: Timing, level = 50, expanded = false) {
  const poses = a.times.poses[mode]
  const bins = poses.map(() => ({ n: 0, sum: 0, sum2: 0 }))
  let total = 0
  const residuals = a.strips.map((s) => {
    const d = deviation(a, poses[s.i], s.b, crossing(s, level, expanded).x, s.y)
    const r = bins[s.i]
    r.n++
    r.sum += d
    r.sum2 += d * d
    total += d * d
    return d
  })
  return {
    residuals,
    rms: Math.sqrt(total / residuals.length),
    frames: bins.map((r) =>
      r.n ? { n: r.n, mean: r.sum / r.n, rms: Math.sqrt(r.sum2 / r.n) } : null,
    ),
  }
}
// Visible footprints in the fixed reference plane. Front-face test uses
// the surface normal q and the camera-to-surface vector (q + centre).
export type Mosaic = { ref: Ref; pick: Int32Array[]; lighting: Float32Array; coverage: number }
export function mosaic(a: Data, mode: Timing): Mosaic {
  const ref = reference(a),
    poses = a.times.poses[mode],
    cam = a.camera
  const pick = bands.map(() => new Int32Array(side * side).fill(-1))
  const lighting = new Float32Array(side * side).fill(-2)
  const best = new Float64Array(3)
  const f = cam.focalMm / cam.pixelMm
  const sun = poses[8].sun
  let coverage = 0
  for (let v = 0; v < side; v++) {
    for (let u = 0; u < side; u++) {
      const q = surface(ref, u, v)
      if (!q) continue
      const j = v * side + u
      lighting[j] = dot(q, sun) / ref.r
      best.fill(1e9)
      const [x, y, z] = q
      for (let i = 0; i < poses.length; i++) {
        const m = poses[i].toBody,
          p = poses[i].centre
        const nx = m[0] * x + m[3] * y + m[6] * z,
          ny = m[1] * x + m[4] * y + m[7] * z,
          nz = m[2] * x + m[5] * y + m[8] * z
        const dx = nx + p[0],
          dy = ny + p[1],
          dz = nz + p[2]
        if (dz <= 0 || nx * dx + ny * dy + nz * dz >= 0) continue
        const px = (dx * f) / dz,
          py = (dy * f) / dz
        if (Math.abs(py) > 320 || Math.abs(px) > 930) continue
        const r = px * px + py * py,
          k = 1 + cam.k1 * r + cam.k2 * r * r
        const col = px * k + cam.cx
        if (col < 23 || col > 1630) continue
        for (let b = 0; b < 3; b++) {
          const row = py * k + cam.cy[b],
            d = Math.abs(row - 63.5)
          if (row < 0 || row > 127 || d >= best[b]) continue
          best[b] = d
          pick[b][j] = offset(i, b as Band, col, row)
        }
      }
      if (pick[0][j] >= 0 && pick[1][j] >= 0 && pick[2][j] >= 0) coverage++
    }
  }
  return { ref, pick, lighting, coverage }
}
export function bandField(a: Data, b: Band) {
  const first = ray(a.camera, b, a.camera.cx, 0),
    last = ray(a.camera, b, a.camera.cx, 127)
  return [Math.atan2(first[1], first[2]) * deg, Math.atan2(last[1], last[2]) * deg]
}
export const distance = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
export function lightTimeCheck(a: Data) {
  const pose = a.times.poses.ik
  const controls = a.sincpt.controls.map((s) => {
    const q = ground(a, pose[s.i], s.b, s.x, s.y)
    if (!q) throw Error('Control point missing')
    return distance(q, s.q)
  })
  const deltas = a.strips
    .flatMap((s, j) => {
      const x = crossing(s, 50).x
      const q = ground(a, pose[s.i], s.b, x, s.y)
      const exact = a.sincpt.points[j]
      return q && exact ? [distance(q, exact)] : []
    })
    .sort((a, b) => a - b)
  const mid = Math.floor(deltas.length / 2)
  return {
    controls,
    n: deltas.length,
    median: (deltas[mid] + deltas[deltas.length - 1 - mid]) / 2,
    max: deltas[deltas.length - 1],
  }
}
