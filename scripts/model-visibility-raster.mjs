import { Matrix4 } from 'three'

// CPU depth test for the workshop's double-sided meshes. The first buffer
// ignores occluders. The second contains every depth-writing triangle. Sample
// pixel centres, without antialiasing, light, guides or a colour threshold.
// Its footprint measures geometry in this view, not apparent brightness.
export function measureFootprint(shown, camera, width, height, owns, mask = null) {
  const n = width * height
  const solo = new Float64Array(n).fill(Infinity)
  const depth = new Float64Array(n).fill(Infinity)
  const surface = new Int32Array(n)
  const transform = new Matrix4()
  const vp = new Matrix4().multiplyMatrices(
    camera.projectionMatrix,
    camera.matrixWorldInverse,
  )
  let selected, opaque, index

  function triangle(a, b, c) {
    const ax = a[0], ay = a[1], az = a[2]
    const ux = b[0] - ax, uy = b[1] - ay, uz = b[2] - az
    const vx = c[0] - ax, vy = c[1] - ay, vz = c[2] - az
    const det = ux * vy - uy * vx
    if (Math.abs(det) < 1e-12) return
    const left = Math.max(0, Math.ceil(Math.min(ax, b[0], c[0]) - 0.5))
    const right = Math.min(width - 1, Math.floor(Math.max(ax, b[0], c[0]) - 0.5))
    if (right < left) return
    const top = Math.max(0, Math.ceil(Math.min(ay, b[1], c[1]) - 0.5))
    const bottom = Math.min(height - 1, Math.floor(Math.max(ay, b[1], c[1]) - 0.5))
    const ds = vy / det, dt = -uy / det
    for (let y = top; y <= bottom; y++) {
      let s = ((left + 0.5 - ax) * vy - (y + 0.5 - ay) * vx) / det
      let t = (ux * (y + 0.5 - ay) - uy * (left + 0.5 - ax)) / det
      for (let x = left; x <= right; x++, s += ds, t += dt) {
        if (s < 0 || t < 0 || s + t > 1) continue
        // Projected z/w is affine in screen-space barycentric coordinates.
        const z = az + s * uz + t * vz, k = y * width + x
        if (z > 1) continue
        if (selected && z < solo[k]) solo[k] = z
        if (opaque && z < depth[k]) {
          depth[k] = z
          surface[k] = index + 1
        }
      }
    }
  }

  function screen(p) {
    return [
      (1 + p[0] / p[3]) * width / 2,
      (1 - p[1] / p[3]) * height / 2,
      p[2] / p[3],
    ]
  }
  function clipAgainstNear(a, b, c) {
    const poly = []
    for (const [p, q] of [[a, b], [b, c], [c, a]]) {
      const d = p[2] + p[3], e = q[2] + q[3]
      if (d >= 0) poly.push(screen(p))
      if ((d < 0) !== (e < 0)) {
        const t = d / (d - e)
        poly.push(screen(p.map((v, j) => v + (q[j] - v) * t)))
      }
    }
    for (let i = 2; i < poly.length; i++) triangle(poly[0], poly[i - 1], poly[i])
  }

  for (index = 0; index < shown.length; index++) {
    const mesh = shown[index].mesh
    selected = owns(mesh)
    opaque = mesh.material.depthWrite
    if (!selected && !opaque) continue
    // Section-plane intersections are tested separately by real hit rays.
    if (mesh.material.clippingPlanes?.length) throw Error('Section requires ray test')
    const m = transform.multiplyMatrices(vp, mesh.matrixWorld).elements
    const attr = mesh.geometry.getAttribute('position')
    const ids = mesh.geometry.index?.array
    const projected = [], clip = []
    for (let i = 0; i < attr.count; i++) {
      const x = attr.getX(i), y = attr.getY(i), z = attr.getZ(i)
      const p = [
        m[0] * x + m[4] * y + m[8] * z + m[12],
        m[1] * x + m[5] * y + m[9] * z + m[13],
        m[2] * x + m[6] * y + m[10] * z + m[14],
        m[3] * x + m[7] * y + m[11] * z + m[15],
      ]
      clip.push(p)
      projected.push(p[2] >= -p[3] ? screen(p) : null)
    }
    for (let i = 0; i + 2 < (ids?.length ?? attr.count); i += 3) {
      const a = ids?.[i] ?? i, b = ids?.[i + 1] ?? i + 1, c = ids?.[i + 2] ?? i + 2
      const u = projected[a], v = projected[b], w = projected[c]
      if (u && v && w) triangle(u, v, w)
      else if (u || v || w) clipAgainstNear(clip[a], clip[b], clip[c])
    }
  }

  let projectedPixels = 0, visiblePixels = 0
  const surfaces = new Map()
  for (let i = 0; i < n; i++) {
    if (surface[i]) {
      const mesh = shown[surface[i] - 1].mesh
      surfaces.set(mesh, (surfaces.get(mesh) ?? 0) + 1)
    }
    if (mask) mask[i] = Number.isFinite(solo[i]) ? 1 : 0
    if (!Number.isFinite(solo[i])) continue
    projectedPixels++
    if (solo[i] <= depth[i] + 1e-10) visiblePixels++
  }
  return { projectedPixels, visiblePixels, surfaces }
}
