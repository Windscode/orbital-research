import type { Object3D } from 'three'

/**
 * Absolute stops for a comparison, not telemetry. Jones et al., Fig. 4:
 * root flap about spacecraft X (= display Z), fixed outer cant toward the Sun.
 * The cruise comparison fixes feather at zero so only one variable changes.
 */
export const parkerFlap = { encounter: 82, cruise: 0 } as const
export type ParkerConfiguration = keyof typeof parkerFlap
export const wingHinge = (sign: number) => sign === 1 ? 'PSP-wing-plus' : 'PSP-wing-minus'

export function setParkerConfiguration(root: Object3D, key: ParkerConfiguration) {
  const left = root.getObjectByName(wingHinge(-1))
  const right = root.getObjectByName(wingHinge(1))
  if (!left || !right || !Number.isFinite(parkerFlap[key])) return false
  const angle = parkerFlap[key] * Math.PI / 180
  left.rotation.z = angle
  right.rotation.z = -angle
  left.updateWorldMatrix(true, true)
  right.updateWorldMatrix(true, true)
  return true
}
