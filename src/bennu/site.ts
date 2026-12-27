import { Matrix3, Quaternion, Vector3 } from 'three'
import type { OsirisPose } from '../osirisPose'

export type Lens = 'pitch' | 'field'
export type Pixel = { u: number; v: number }
export type Ray = { origin: Vector3; unit: Vector3 }
export type SiteData = typeof import('../../public/data/osiris/site.json')
export type Hit = {
  range: number
  point: Vector3
  plate: number
  column: number
  row: number
}
export function samcam(meta: SiteData, pose: OsirisPose, lens: Lens) {
  const { axes, pixelUm, focalMm, halfAngleDeg, offsetM } = meta.camera
  const sc = new Quaternion(...pose.scToBennu)
  const origin = new Vector3()
    .fromArray(offsetM)
    .applyQuaternion(sc)
    .add(new Vector3(...pose.positionM))
  const basis = new Matrix3().fromArray(axes.flat()).transpose()
  const step =
    lens === 'pitch'
      ? pixelUm / (1000 * focalMm)
      : Math.tan((halfAngleDeg * Math.PI) / 180) / 512
  // Pixel centres in our 1024² PDS display: FITS is bottom-up. IK v07
  // defines increasing FITS axes along −Xsam and +Ysam respectively.
  const unit = (x: number, y: number, z: number) =>
    new Vector3(x, y, z).applyMatrix3(basis).applyQuaternion(sc).normalize()
  return {
    origin,
    step,
    halfAngle: (Math.atan(512 * step) * 180) / Math.PI,
    up: unit(0, 1, 0),
    centre: unit(0, 0, 1),
    project: (p: Vector3): Pixel | null => {
      const d = p.clone().sub(origin)
      const z = d.dot(unit(0, 0, 1))
      if (z <= 0) return null
      return {
        u: 511.5 - d.dot(unit(1, 0, 0)) / (step * z),
        v: 511.5 - d.dot(unit(0, 1, 0)) / (step * z),
      }
    },
    ray: ({ u, v }: Pixel): Ray => ({
      origin,
      unit: unit((511.5 - u) * step, (511.5 - v) * step, 1),
    }),
  }
}
export type Sensor = ReturnType<typeof samcam>
export type Site = ReturnType<typeof makeSite>

export function makeSite(meta: SiteData, bytes: ArrayBuffer) {
  const { basisM, axis, column, row, stepM, size: n } = meta.mesh
  if (
    meta.version !== 1 ||
    meta.frame !== 'IAU_BENNU' ||
    n !== 401 ||
    bytes.byteLength !== 2 * n * n ||
    basisM.length !== 3
  )
    throw Error('地形文件与网格版本不匹配')
  const input = new DataView(bytes)
  const heights = new Float64Array(n * n)
  let min = Infinity,
    max = -Infinity
  for (let i = 0; i < heights.length; i++) {
    const h = input.getInt16(i * 2, true) * stepM
    heights[i] = h
    min = Math.min(min, h)
    max = Math.max(max, h)
  }
  const origin = new Vector3().fromArray(basisM[0])
  const matrix = new Matrix3().fromArray([...basisM[1], ...basisM[2], ...axis])
  const inverse = matrix.clone().invert()
  const node = (i: number, j: number, v = new Vector3()) =>
    v
      .set(i, j, heights[j * n + i])
      .applyMatrix3(matrix)
      .add(origin)
  // Transform the ray once. The two triangles in each DSK grid cell are
  // planes z=c+u*x+v*y in this affine basis. March cells in increasing
  // distance, stop at the first positive intersection. No radial sphere.
  function hit(ray: Ray): Hit | null {
    const start = ray.origin.clone().sub(origin).applyMatrix3(inverse)
    const dir = ray.unit.clone().applyMatrix3(inverse)
    let lo = 0,
      hi = Infinity
    const bound = (s: number, d: number, a: number, b: number) => {
      if (Math.abs(d) < 1e-14) return s >= a && s <= b
      const l = (a - s) / d,
        r = (b - s) / d
      lo = Math.max(lo, Math.min(l, r))
      hi = Math.min(hi, Math.max(l, r))
      return lo <= hi
    }
    if (
      !bound(start.x, dir.x, 0, n - 1) ||
      !bound(start.y, dir.y, 0, n - 1) ||
      !bound(start.z, dir.z, min - 1e-8, max + 1e-8) ||
      !Number.isFinite(hi)
    )
      return null
    const cell = (x: number) => Math.max(0, Math.min(n - 2, Math.floor(x)))
    let i = cell(start.x + lo * dir.x),
      j = cell(start.y + lo * dir.y)
    const sx = dir.x < 0 ? -1 : 1,
      sy = dir.y < 0 ? -1 : 1
    const next = (k: number, s: number, d: number) =>
      Math.abs(d) < 1e-14 ? Infinity : (k + (d > 0 ? 1 : 0) - s) / d
    const eps = 1e-8
    for (
      let count = 0;
      count < 2 * n &&
      i >= 0 &&
      i < n - 1 &&
      j >= 0 &&
      j < n - 1 &&
      lo <= hi + eps;
      count++
    ) {
      const tx = next(i, start.x, dir.x),
        ty = next(j, start.y, dir.y),
        end = Math.min(tx, ty, hi)
      const a = i + j * n
      const h00 = heights[a],
        h01 = heights[a + n],
        h10 = heights[a + 1],
        h11 = heights[a + n + 1]
      let nearest = Infinity,
        face = 0
      for (let f = 0; f < 2; f++) {
        const dx = f ? h11 - h01 : h10 - h00,
          dy = f ? h11 - h10 : h01 - h00
        const den = dir.z - dx * dir.x - dy * dir.y
        if (Math.abs(den) < 1e-12) continue
        const t =
          ((f ? h11 - dx - dy : h00) -
            start.z +
            dx * (start.x - i) +
            dy * (start.y - j)) /
          den
        if (t < lo - eps || t > end + eps || t < 0 || t >= nearest) continue
        const x = start.x + t * dir.x - i,
          y = start.y + t * dir.y - j
        if (x < -eps || x > 1 + eps || y < -eps || y > 1 + eps) continue
        if (f ? x + y < 1 - eps : x + y > 1 + eps) continue
        nearest = t
        face = f
      }
      if (Number.isFinite(nearest))
        return {
          range: nearest,
          point: ray.origin.clone().addScaledVector(ray.unit, nearest),
          column: column + i,
          row: row + j,
          plate: 1 + 2 * ((row + j) * 1000 + column + i) + face,
        }
      if (end >= hi) break
      if (tx <= ty) i += sx
      if (ty <= tx) j += sy
      lo = end
    }
    return null
  }
  return {
    node,
    hit,
    size: n,
    axis: new Vector3().fromArray(axis).normalize(),
    meta,
  }
}

export function fieldEdge(camera: Sensor, site: Site, segments = 24) {
  const corners = [
    [-0.5, -0.5],
    [1023.5, -0.5],
    [1023.5, 1023.5],
    [-0.5, 1023.5],
  ]
  return corners.flatMap(([u, v], k) => {
    const [u1, v1] = corners[(k + 1) % 4]
    return Array.from(
      { length: segments },
      (_, i) =>
        site.hit(
          camera.ray({
            u: u + ((u1 - u) * i) / segments,
            v: v + ((v1 - v) * i) / segments,
          }),
        )?.point ?? null,
    )
  })
}

export function lonLat(p: Vector3) {
  const lon = (Math.atan2(p.y, p.x) * 180) / Math.PI
  return {
    longitude: (lon + 360) % 360,
    latitude: (Math.atan2(p.z, Math.hypot(p.x, p.y)) * 180) / Math.PI,
  }
}

/** DSK plate indices start at one. Within each cell, the upper left
 * triangle precedes its lower right neighbour. */
export function plateImage(site: Site, sensor: Sensor, hit: Hit) {
  const { column, row } = site.meta.mesh
  const x = hit.column - column,
    y = hit.row - row
  const corners =
    hit.plate % 2 === 1
      ? [
          [x, y],
          [x, y + 1],
          [x + 1, y],
        ]
      : [
          [x + 1, y],
          [x, y + 1],
          [x + 1, y + 1],
        ]
  const pixels = corners.map(([i, j]) => sensor.project(site.node(i, j)))
  if (pixels.some((p) => !p)) return null
  return pixels as Pixel[]
}
