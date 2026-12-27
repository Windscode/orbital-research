import { Vector3 } from 'three'
import type { Detail } from '../modelDetail'
import type { P } from '../modelAssembly'

// Open a cylindrical aperture through a curved shell without painting
// a circle over it. Clip against the half-spaces of an inscribed prism.
// The cross-section on the far side of the vehicle must be left alone.
export function openBore(
  skin: Detail,
  center: P,
  axis: P,
  radius: number,
  depth = 0.26,
) {
  const origin = new Vector3(...center),
    normal = new Vector3(...axis).normalize()
  const u = new Vector3(1, 0, 0)
  if (Math.abs(u.dot(normal)) > 0.8) u.set(0, 0, 1)
  u.cross(normal).normalize()
  const planes = Array.from({ length: 32 }, (_, i) =>
    u.clone().applyAxisAngle(normal, (2 * Math.PI * i) / 32),
  )
  const { positions: p, normals: n, indices } = skin
  const point = (idx: number) => new Vector3().fromArray(p, idx * 3)
  skin.indices = []
  function split(i: number, j: number, t: number) {
    if (t < 1e-6) return i
    if (t > 1 - 1e-6) return j
    const idx = p.length / 3
    p.push(...point(i).lerp(point(j), t).toArray())
    n.push(
      ...new Vector3()
        .fromArray(n, i * 3)
        .lerp(new Vector3().fromArray(n, j * 3), t)
        .normalize()
        .toArray(),
    )
    return idx
  }
  function append(piece: number[]) {
    if (piece.length < 3) return
    const base = point(piece[0])
    for (let i = 2; i < piece.length; i++) {
      const area = point(piece[i - 1])
        .sub(base)
        .cross(point(piece[i]).sub(base))
        .length()
      if (area > 1e-10) skin.indices.push(piece[0], piece[i - 1], piece[i])
    }
  }
  for (let k = 0; k < indices.length; k += 3) {
    let poly = indices.slice(k, k + 3)
    const pts = poly.map((i) => point(i).sub(origin))
    if (
      pts.every((v) => v.dot(normal) < -depth) ||
      pts.every((v) => v.dot(normal) > depth) ||
      planes.some((plane) => pts.every((v) => plane.dot(v) > radius))
    ) {
      skin.indices.push(...poly)
      continue
    }
    for (const plane of planes) {
      const inside: number[] = [],
        outside: number[] = []
      const d = poly.map((i) => plane.dot(point(i).sub(origin)) - radius)
      for (let i = 0; i < poly.length; i++) {
        const next = (i + 1) % poly.length
        if (d[i] > 0 !== d[next] > 0) {
          const idx = split(poly[i], poly[next], d[i] / (d[i] - d[next]))
          inside.push(idx)
          outside.push(idx)
        }
        ;(d[next] > 0 ? outside : inside).push(poly[next])
      }
      append(outside)
      poly = inside
      if (poly.length < 3) break
    }
  }
}
