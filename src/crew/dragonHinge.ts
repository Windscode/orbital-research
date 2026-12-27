import type { Object3D } from 'three'
const opening = (105 * Math.PI) / 180
export const hinge = 'Dragon-nose-hinge'
/** An illustrative single-axis motion, bounded to a closed and an open
 * stop. Re-evaluating a fraction is absolute, never cumulative. */
export function setDragonNose(root: Object3D, fraction: number) {
  const node = root.getObjectByName(hinge)
  if (!node || !Number.isFinite(fraction)) return false
  node.rotation.x = -opening * Math.min(1, Math.max(0, fraction))
  node.updateWorldMatrix(true, true)
  return true
}
