import {
  camera,
  add,
  sub,
  scale,
  unit,
  dot,
  norm,
  lanes,
  angle,
  type Frame,
  type Geometry,
  type Matrix,
  type Rect,
  type V3,
  type XY,
} from './imaging'
export type Crop = { rect: Rect; dn: Float32Array }
export type Selection = {
  ids: number[]
  threshold: number
  flux: boolean
  dx: number
  dy: number
}
export type FitInput = { frame: Frame; primary: Crop; secondary: Crop }
export function decodeWindows(g: Geometry, bytes: ArrayBuffer): FitInput[] {
  const cursor = lanes(bytes)
  function read(rect: Rect) {
    const [x, y, w, h] = rect
    if (x < 0 || y < 0 || w <= 1 || h <= 1 || x + w > 1024 || y + h > 1024)
      throw RangeError('Invalid analysis window')
    const dn = cursor.read(new Float32Array(w * h))
    return { rect, dn }
  }
  const areas = g.frames.flatMap((frame) =>
    frame.windows
      ? [
          {
            frame,
            primary: read(frame.windows[0]),
            secondary: read(frame.windows[1]),
          },
        ]
      : [],
  )
  cursor.done()
  return areas
}

export function centroid(crop: Crop, threshold: number, flux: boolean) {
  const {
    dn,
    rect: [x0, y0, w],
  } = crop
  let n = 0,
    x = 0,
    y = 0,
    sum = 0
  for (let i = 0; i < dn.length; i++) {
    const d = dn[i]
    if (!(d >= threshold)) continue // NaN encodes masked cells
    const weight = flux ? d : 1
    n++
    x += (i % w) * weight
    y += Math.floor(i / w) * weight
    sum += weight
  }
  if (n === 0) throw RangeError('Empty Lucy mask')
  const center: XY = [x0 + x / sum, y0 + y / sum]
  return { n, center }
}
export function directions(
  g: Geometry,
  areas: FitInput[],
  threshold: number,
  flux: boolean,
) {
  return areas.map(({ frame: f, primary: a, secondary: b }) => {
    const { sight, pixel } = camera(f, g.sip)
    const primary = centroid(a, threshold, flux)
    const secondary = centroid(b, threshold, flux)
    const u = sight(primary.center)
    return { frame: f, primary, secondary, u, sight, pixel }
  })
}
type Rays = ReturnType<typeof directions>
// Symmetric 3x3 eigensystem of the sum of orthogonal projectors. Discard
// an exactly degenerate intersection rather than silently inventing range.
function diagonalize(m: Matrix) {
  const a = m.map((row) => row.slice()) as Matrix
  const vec: Matrix = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ]
  for (let n = 0; n < 24; n++) {
    let j = 0,
      k = 1
    if (Math.abs(a[0][2]) > Math.abs(a[0][1])) k = 2
    if (Math.abs(a[1][2]) > Math.abs(a[j][k])) {
      j = 1
      k = 2
    }
    if (Math.abs(a[j][k]) < 1e-15) break
    const phi = 0.5 * Math.atan2(2 * a[j][k], a[k][k] - a[j][j])
    const c = Math.cos(phi),
      s = Math.sin(phi)
    for (const row of [...a, ...vec]) {
      const u = row[j],
        v = row[k]
      row[j] = c * u - s * v
      row[k] = s * u + c * v
    }
    for (let i = 0; i < 3; i++) {
      const u = a[j][i],
        v = a[k][i]
      a[j][i] = c * u - s * v
      a[k][i] = s * u + c * v
    }
  }
  return a
    .map((row, i) => ({
      value: row[i],
      axis: [vec[0][i], vec[1][i], vec[2][i]] as V3,
    }))
    .sort((a, b) => a.value - b.value)
}
export const orthogonal = (v: V3, p: V3) => sub(p, scale(v, dot(p, v)))
export function triangulate(rays: Rays, ids: number[], dx = 0, dy = 0) {
  const active = rays.filter((r) => ids.includes(r.frame.id))
  if (active.length < 2)
    throw RangeError('At least two independent directions are required')
  const last = active[active.length - 1].frame.id
  const observations = rays.map(
    ({ frame, primary, secondary, u, sight, pixel }) => {
      const id = frame.id
      const target: XY = [
        secondary.center[0] + (last === id ? dx : 0),
        secondary.center[1] + (last === id ? dy : 0),
      ]
      const v = sight(target)
      const origin = scale(u, frame.rangeKm)
      return {
        frame,
        id,
        pixel,
        primary,
        secondary,
        target,
        origin,
        v,
        used: ids.includes(id),
        transverseKm: angle(u, v) * frame.rangeKm,
      }
    },
  )
  const matrix: Matrix = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ]
  let rhs: V3 = [0, 0, 0]
  for (const { v, origin, used } of observations) {
    if (!used) continue
    rhs = sub(rhs, orthogonal(v, origin))
    for (let j = 0; j < 3; j++)
      for (let k = 0; k < 3; k++)
        matrix[j][k] += (j === k ? 1 : 0) - v[j] * v[k]
  }
  // Each projection is symmetric and idempotent. Singular values of
  // the stacked system equal square roots of these three eigenvalues.
  const eig = diagonalize(matrix)
  if (eig[0].value < 1e-11) throw RangeError('Insufficient parallax')
  const condition = Math.sqrt(eig[2].value / eig[0].value)
  let z: V3 = [0, 0, 0]
  for (const { value, axis } of eig)
    z = add(z, scale(axis, dot(rhs, axis) / value))
  const rows = observations.map((o) => {
    const position = add(o.origin, z)
    const residualM = 1000 * norm(orthogonal(o.v, position))
    const predicted = o.pixel(position)
    const delta: XY = [predicted[0] - o.target[0], predicted[1] - o.target[1]]
    return { ...o, predicted, residualM, delta }
  })
  const rmsM = Math.sqrt(
    rows.reduce((n, row) => n + (row.used ? row.residualM ** 2 : 0), 0) /
      active.length,
  )
  return { rows, condition, coordinates: z, length: norm(z), rmsM, last }
}
export type Solution = ReturnType<typeof triangulate>
export function fitCsv(s: Solution, options: Selection) {
  return (
    [
      'id,utc,range_km,phase_deg,threshold_dn,weight,used,primary_x,primary_y,primary_count,selam_x,selam_y,selam_count,perturbation_x_px,perturbation_y_px,projected_km,predicted_x,predicted_y,ray_residual_m,j2000_x_km,j2000_y_km,j2000_z_km,length_km,rms_m,condition',
      ...s.rows.map((r) =>
        [
          r.frame.id,
          r.frame.utc,
          r.frame.rangeKm,
          r.frame.phase,
          options.threshold,
          options.flux ? 'DN' : 'area',
          +r.used,
          ...r.primary.center,
          r.primary.n,
          ...r.secondary.center,
          r.secondary.n,
          r.id === s.last ? options.dx : 0,
          r.id === s.last ? options.dy : 0,
          r.transverseKm,
          ...r.predicted,
          r.residualM,
          ...s.coordinates,
          s.length,
          s.rmsM,
          s.condition,
        ].join(','),
      ),
    ].join('\n') + '\n'
  )
}
