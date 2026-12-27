import * as T from 'three'
import type { ModelBuilderContext, Point3 } from './modelTypes'

/** A rounded soft pack, with webbing compressing its inward face.
 * All bags and cabinets are examples. No decoded equipment labels. */
function pack(height: number, number: number) {
  const shape = new T.BoxGeometry(1.046, height, 0.48, 14, 10, 4)
  const vertices = shape.getAttribute('position')
  const half = new T.Vector3(0.523, height / 2, 0.24)
  const v = new T.Vector3(),
    b = new T.Vector3(),
    d = new T.Vector3()
  const inset = half.clone().subScalar(0.078),
    negative = inset.clone().negate()
  for (let i = 0; i < vertices.count; i++) {
    v.fromBufferAttribute(vertices, i)
    const u = v.x / half.x,
      w = v.y / half.y
    // Densify samples near the stitched edge on both sides.
    v.x = half.x * Math.sin((u * Math.PI) / 2)
    v.y = half.y * Math.sin((w * Math.PI) / 2)
    b.copy(v).clamp(negative, inset)
    d.copy(v).sub(b)
    if (d.lengthSq() > 0) v.copy(b).addScaledVector(d, 0.078 / d.length())
    if (v.z < -0.171) {
      const restraint = Math.exp(-Math.pow((Math.abs(v.x) - 0.23) / 0.071, 2))
      const corner = (1 - u * u) * (1 - w * w)
      const pleat =
        0.007 * Math.cos(9 * w + number) * Math.sin(14 * u + 0.63 * number)
      v.z -= corner * (0.036 + pleat - 0.057 * restraint)
    }
    vertices.setXYZ(i, v.x, v.y, v.z)
  }
  shape.computeVertexNormals()
  return shape
}

type Detail = [number, number, number, number, number, number]
const cobalt = '#375273',
  ink = '#142438',
  metal = '#9eaab3',
  cream = '#e8e9e1',
  bronze = '#cb9b5c'
/** One mesh per material per package keeps the static details inexpensive. */
export function cabinBay(
  c: ModelBuilderContext,
  group: T.Group,
  code: number,
  a: number,
  y: number,
  h: number,
  ship: boolean,
) {
  const sin = Math.sin(a),
    cos = Math.cos(a)
  const place = (x: number, t: number, r: number): Point3 => [
    x * cos + r * sin,
    t + y,
    r * cos - x * sin,
  ]
  const sets = new Map<string, Detail[]>()
  // x is tangential, y follows the aisle and r runs away from the observer.
  const tag = (color: string, ...part: Detail) => {
    if (!sets.has(color)) sets.set(color, [])
    sets.get(color)!.push(part)
  }
  if (ship) {
    const bag = c.mesh(
      group,
      pack(h - 0.089, code),
      [cream, '#adbfcd', '#cebea8', '#d8d8c3', '#abb9c5'][code % 5],
      place(0, 0, 1.17),
    )
    bag.rotation.y = a
    bag.name = 'cargo-bag'
    for (const side of [-1, 1]) {
      const x = side * 0.226
      tag(cobalt, x, 0, 0.899, 0.064, h - 0.034, 0.019)
      tag(ink, x, 0.029, 0.885, 0.091, 0.111, 0.023)
      tag(metal, x, 0.029, 0.87, 0.07, 0.073, 0.011)
      tag(cobalt, x, 0.029, 0.862, 0.064, 0.038, 0.01)
      tag(metal, side * 0.483, 0, 0.978, 0.019, h - 0.179, 0.016)
      for (const index of [-1, 1]) {
        tag(ink, x, index * (h / 2 - 0.029), 0.931, 0.084, 0.062, 0.083)
        tag(metal, x, index * (h / 2 - 0.026), 0.884, 0.093, 0.021, 0.016)
      }
    }
    tag(cream, 0, -0.14, 0.886, 0.222, 0.114, 0.018)
    tag(
      code % 4 === 0 ? bronze : cobalt,
      -0.08,
      -0.14,
      0.874,
      0.04,
      0.096,
      0.008,
    )
    for (let k = 0; k < 3; k++)
      tag(
        metal,
        0.019,
        -0.115 - k * 0.021,
        0.874,
        0.09 + ((code + k) % 3) * 0.015,
        0.009,
        0.0045,
      )
    tag(cobalt, 0, 0.122, 0.869, 0.21, 0.034, 0.019)
    for (const side of [-1, 1])
      tag(cobalt, side * 0.103, 0.122, 0.888, 0.019, 0.034, 0.044)
  } else {
    tag('#919fa8', 0, 0, 1.153, 1.058, h - 0.09, 0.448)
    tag(cream, 0, 0, 0.914, 0.996, h - 0.133, 0.036)
    for (const side of [-1, 1]) {
      const x = side * 0.434
      tag(metal, x, 0, 0.899, 0.067, h - 0.174, 0.047)
      for (const q of [-0.35, 0.35]) tag(ink, x, q, 0.868, 0.024, 0.024, 0.018)
    }
    const inset = code % 3 !== 2
    if (inset) {
      tag(ink, -0.069, 0.092, 0.871, 0.584, 0.44, 0.051)
      tag('#405765', -0.069, 0.092, 0.837, 0.526, 0.377, 0.025)
      tag('#92aeba', -0.069, 0.092, 0.822, 0.444, 0.282, 0.014)
      tag('#222f40', -0.069, 0.092, 0.811, 0.413, 0.25, 0.016)
      for (let j = 0; j < 5; j++)
        tag(metal, -0.298 + j * 0.049, -0.082, 0.829, 0.029, 0.018, 0.047)
      for (let j = 0; j < 3; j++) {
        tag(ink, 0.31, 0.179 - j * 0.132, 0.88, 0.07, 0.08, 0.038)
        tag(
          j === code % 3 ? bronze : cream,
          0.31,
          0.193 - j * 0.132,
          0.85,
          0.046,
          0.027,
          0.047,
        )
      }
    } else {
      for (let j = 0; j < 3; j++) {
        const y = 0.245 - j * 0.197
        tag(metal, 0, y, 0.881, 0.747, 0.184, 0.03)
        tag('#e0e1da', 0, y, 0.855, 0.672, 0.153, 0.03)
        tag(ink, 0, y, 0.835, 0.249, 0.058, 0.01)
        tag(metal, 0, y, 0.813, 0.199, 0.033, 0.028)
        for (const sign of [-1, 1])
          tag(ink, sign * 0.273, y, 0.827, 0.023, 0.023, 0.032)
      }
    }
    for (let j = 0; j < 8; j++)
      tag(ink, -0.33 + j * 0.034, -0.265, 0.889, 0.015, 0.092, 0.017)
    for (let j = 0; j < 3; j++)
      tag(
        code % 3 === j ? bronze : cobalt,
        0.173 + j * 0.062,
        -0.259,
        0.882,
        0.044,
        0.038,
        0.039,
      )
    for (const s of [-1, 1]) {
      tag(metal, s * 0.263, -0.385, 0.845, 0.042, 0.047, 0.127)
      tag(ink, s * 0.263, -0.385, 0.88, 0.084, 0.082, 0.03)
    }
    tag(code % 4 === 1 ? bronze : metal, 0, -0.386, 0.79, 0.55, 0.041, 0.038)
  }
  const cell = new T.BoxGeometry(1, 1, 1)
  const pos = cell.getAttribute('position')
  const corners = Array.from(cell.getIndex()!.array)
  for (const [color, parts] of sets) {
    const pts: number[] = [],
      faces: number[] = []
    for (const [x, l, r, w, height, d] of parts) {
      const offset = pts.length / 3
      for (let i = 0; i < pos.count; i++)
        pts.push(
          pos.getX(i) * w + x,
          pos.getY(i) * height + l,
          pos.getZ(i) * d + r,
        )
      for (const k of corners) faces.push(offset + k)
    }
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
    geometry.setIndex(faces)
    geometry.computeVertexNormals()
    const m = c.mesh(group, geometry, color, [0, y, 0])
    m.rotation.y = a
    m.name = ship ? 'cargo-restraint' : 'instrument-panel'
  }
  cell.dispose()
}
