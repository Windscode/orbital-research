import * as THREE from 'three'
import type { BuiltModel } from './modelGeometry'

/** Translation is handled separately. Articulated subgroups refresh just
 * their moving samples in place, retaining the callout and focus bindings. */
export function measureMeshes(model: BuiltModel) {
  model.root.updateMatrixWorld(true)
  const partById = new Map(model.parts.map((part) => [part.id, part]))
  const samples = model.meshes.map((mesh) => {
    const part = partById.get(mesh.userData.partId)!
    const attribute = mesh.geometry.getAttribute('position')
    const coordinates = new Float32Array(attribute.count * 3)
    const bounds = new THREE.Box3()
    return { part, mesh, coordinates, bounds }
  })
  refreshMeasures(samples)
  return samples
}
export type MeshMeasure = ReturnType<typeof measureMeshes>[number]
export function refreshMeasures(samples: MeshMeasure[]) {
  const point = new THREE.Vector3()
  for (const { part, mesh, coordinates, bounds } of samples) {
    bounds.makeEmpty()
    const attribute = mesh.geometry.getAttribute('position')
    for (let i = 0; i < attribute.count; i++) {
      point
        .fromBufferAttribute(attribute, i)
        .applyMatrix4(mesh.matrixWorld)
        .sub(part.group.position)
      point.toArray(coordinates, 3 * i)
      bounds.expandByPoint(point)
    }
  }
}

export function measureVisible(sample: MeshMeasure) {
  for (let obj: THREE.Object3D | null = sample.mesh; obj; obj = obj.parent)
    if (!obj.visible) return false
  return true
}

/** Frame the actual silhouette in the requested basis. The independent left,
 * right, top and bottom depth limits avoid shrinking a diagonal antenna into
 * the size of its farthest empty bounding-box corner. */
export function fitGeometry(
  samples: MeshMeasure[],
  eye: THREE.Vector3,
  aspect: number,
  fov: number,
  padding = 1.12,
) {
  const forward = eye.clone().normalize()
  const upHint =
    Math.abs(forward.y) > 0.999
      ? new THREE.Vector3(0, 0, -1)
      : new THREE.Vector3(0, 1, 0)
  const right = upHint.clone().cross(forward).normalize(),
    up = forward.clone().cross(right)
  const tanY = Math.tan(THREE.MathUtils.degToRad(fov) * 0.5) / padding
  const ratio = Math.max(0.05, aspect),
    tanX = tanY * ratio
  let left = Infinity,
    rightEdge = -Infinity,
    bottom = Infinity,
    top = -Infinity,
    back = Infinity,
    front = -Infinity
  let leftLimit = -Infinity,
    rightLimit = -Infinity,
    bottomLimit = -Infinity,
    topLimit = -Infinity
  for (const { part, coordinates: p } of samples) {
    const t = part.group.position
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i] + t.x,
        y = p[i + 1] + t.y,
        z = p[i + 2] + t.z
      const r = right.x * x + right.y * y + right.z * z,
        h = up.x * x + up.y * y + up.z * z,
        d = forward.x * x + forward.y * y + forward.z * z
      left = Math.min(r, left)
      rightEdge = Math.max(r, rightEdge)
      bottom = Math.min(h, bottom)
      top = Math.max(h, top)
      back = Math.min(d, back)
      front = Math.max(d, front)
      leftLimit = Math.max(leftLimit, d - r / tanX)
      rightLimit = Math.max(rightLimit, d + r / tanX)
      bottomLimit = Math.max(bottomLimit, d - h / tanY)
      topLimit = Math.max(topLimit, d + h / tanY)
    }
  }
  if (!Number.isFinite(left))
    throw new Error('Cannot frame a model without vertices')
  const cx = (left + rightEdge) * 0.5,
    cy = (bottom + top) * 0.5,
    cz = (back + front) * 0.5
  const center = right
    .multiplyScalar(cx)
    .addScaledVector(up, cy)
    .addScaledVector(forward, cz)
  const halfHeight =
    0.5 * padding * Math.max(0.04, top - bottom, (rightEdge - left) / ratio)
  const distance =
    Math.max(
      front + 0.06,
      leftLimit + cx / tanX,
      rightLimit - cx / tanX,
      bottomLimit + cy / tanY,
      topLimit - cy / tanY,
    ) - cz
  return {
    center,
    halfHeight,
    halfWidth: halfHeight * ratio,
    distance,
    depth: front - back,
    up: upHint,
  }
}
