import { Box3, type Mesh, type Object3D, Vector3 } from 'three'

// Sections are viewed from below, towards +Y. Right = +X, up = +Z.
// The GLB uses eight display units and a translation to frame the model.
// Remove just that translation. Keep every child transform, including rotation.
interface Surface {
  xyz: Float64Array
  index: ArrayLike<number> | null
  group: string
  low: number
  high: number
}
export interface GeometryIndex {
  id: string
  height: number
  half: number
  models: Surface[]
  labels: Record<string, string>
}
function station(v: number) {
  // Restore vertices drawn exactly on a centimetre plane after Float32 export.
  const cm = Math.round(v * 100) / 100
  return Math.abs(v - cm) < 0.00001 ? cm : v
}
export function geometryIndex(
  root: Object3D,
  id: string,
  height: number,
): GeometryIndex {
  root.updateWorldMatrix(true, true)
  const center = new Vector3().setFromMatrixPosition(root.matrixWorld)
  const v = new Vector3(),
    bounds = new Box3()
  const models: Surface[] = []
  const metadata = root.userData.modelMetadata
  if (
    root.userData.vehicleId !== id ||
    metadata?.height !== height ||
    metadata.kind !== 'rocket'
  )
    throw Error('模型构型不符')
  const labels = Object.fromEntries(
    metadata.parts.map((p: { id: string; name: string }) => [p.id, p.name]),
  )
  root.traverse((object) => {
    const mesh = object as Mesh
    if (!mesh.isMesh) return
    const g = mesh.geometry,
      group = mesh.userData.partId
    if (!labels[group]) throw Error('部件编号不符')
    const points = g.getAttribute('position')
    const xyz = new Float64Array(points.count * 3)
    let low = Infinity,
      high = -Infinity
    for (let i = 0; i < points.count; i++) {
      v.fromBufferAttribute(points, i)
        .applyMatrix4(object.matrixWorld)
        .sub(center)
        .multiplyScalar(height / 8)
      v.y = station(v.y + height / 2)
      xyz[i * 3] = v.x
      xyz[i * 3 + 1] = v.y
      xyz[i * 3 + 2] = v.z
      bounds.expandByPoint(v)
      low = Math.min(low, v.y)
      high = Math.max(high, v.y)
    }
    models.push({ group, xyz, index: g.getIndex()?.array || null, low, high })
  })
  if (!models.length || bounds.min.y !== 0 || bounds.max.y !== height)
    throw Error('模型高度与档案不符')
  const half = Math.max(
    bounds.max.x,
    bounds.max.z,
    -bounds.min.x,
    -bounds.min.z,
  )
  return { models, id, height, half, labels }
}

export type LineGroup = { id: string; name: string; segments: number[] }
export function slice(model: GeometryIndex, level: number) {
  const paths = new Map<string, LineGroup>()
  let low = Infinity,
    high = -Infinity,
    bottom = Infinity,
    top = -Infinity,
    segments = 0
  for (const { group, xyz, index, low: minY, high: maxY } of model.models) {
    if (level < minY || level >= maxY) continue
    const points = index?.length ?? xyz.length / 3
    const lines = paths.get(group) ?? {
      id: group,
      name: model.labels[group],
      segments: [] as number[],
    }
    function line(a: number, b: number, c: number) {
      // a is the vertex on one side of a half-open horizontal plane.
      // Shared edges are owned by the face extending above the plane.
      const ta = (level - xyz[a + 1]) / (xyz[b + 1] - xyz[a + 1])
      const tb = (level - xyz[a + 1]) / (xyz[c + 1] - xyz[a + 1])
      const x1 = xyz[a] + ta * (xyz[b] - xyz[a]),
        z1 = xyz[a + 2] + ta * (xyz[b + 2] - xyz[a + 2])
      const x2 = xyz[a] + tb * (xyz[c] - xyz[a]),
        z2 = xyz[a + 2] + tb * (xyz[c + 2] - xyz[a + 2])
      if (Math.abs(x1 - x2) + Math.abs(z1 - z2) < 1e-8) return
      low = Math.min(low, x1, x2)
      high = Math.max(high, x1, x2)
      bottom = Math.min(bottom, z1, z2)
      top = Math.max(top, z1, z2)
      segments++
      lines.segments.push(x1, z1, x2, z2)
    }
    for (let i = 0; i < points; i += 3) {
      const a = 3 * (index ? index[i] : i),
        b = 3 * (index ? index[i + 1] : i + 1),
        c = 3 * (index ? index[i + 2] : i + 2)
      const A = xyz[a + 1] <= level,
        B = xyz[b + 1] <= level,
        C = xyz[c + 1] <= level
      if (A === B && A === C) continue
      if (B === C) line(a, b, c)
      else if (A === C) line(b, a, c)
      else line(c, a, b)
    }
    if (lines.segments.length) paths.set(group, lines)
  }
  return {
    groups: [...paths.values()],
    segments,
    width: segments ? high - low : null,
    depth: segments ? top - bottom : null,
    left: segments ? low : null,
    right: segments ? high : null,
  }
}
export type Section = ReturnType<typeof slice>
export function sectionSize(a: GeometryIndex, b: GeometryIndex) {
  const metres = 2 * Math.max(a.half, b.half)
  const step = metres <= 6 ? 1 : metres < 17 ? 2 : 5
  const axis = step * Math.ceil((metres * 0.52) / step)
  return {
    axis,
    step,
    ticks: Array.from(
      { length: (2 * axis) / step + 1 },
      (_, i) => -axis + i * step,
    ),
  }
}

export function sectionCsv(launcher: string, level: number, data: Section) {
  const lines = ['id,level_m,part,x1_m,z1_m,x2_m,z2_m']
  for (const { id, segments: s } of data.groups) {
    for (let i = 0; i < s.length; i += 4) {
      lines.push(
        [
          launcher,
          level,
          id,
          ...s.slice(i, i + 4).map((x) => x.toFixed(6)),
        ].join(','),
      )
    }
  }
  return lines.join('\r\n') + '\r\n'
}
