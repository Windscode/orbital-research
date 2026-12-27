import * as T from 'three'

export interface CabinPose {
  depth: number
  yaw: number
  pitch: number
}

export const cabins = {
  soyuz: { fore: 0.41, shoulder: -0.45, part: 'cabin' },
  tianzhou: { fore: 3.93, shoulder: -1.32, part: 'rack' },
  'tiangong-2': { fore: 3.76, shoulder: -0.76, part: 'crew' },
}
export function cabinFor(id: string) {
  return id === 'soyuz' || id === 'tianzhou' || id === 'tiangong-2'
    ? cabins[id]
    : undefined
}
export const cabinStart: CabinPose = { depth: 0, yaw: 0, pitch: 0 }

export type SeatTarget = '仪表板' | '右舷窗' | '舱口' | '左舷窗' | '潜望镜'
export const seatTargets: SeatTarget[] = [
  '仪表板',
  '右舷窗',
  '舱口',
  '左舷窗',
  '潜望镜',
]

// Eye points and visual landmarks are in illustrative descent-module metres.
// All three observers point at the same feature, even on an oblique view.
export function seatEye(depth: number) {
  const side = 1 - depth / 50
  return new T.Vector3(0.459 * side, -0.01, side === 0 ? -0.587 : -0.476)
}
const landmarks: Record<SeatTarget, [number, number, number]> = {
  仪表板: [0, 0.335, 0.186],
  潜望镜: [0, 0.023, 0.076],
  舱口: [0, 0.849, 0],
  右舷窗: [-0.912, 0.172, 0.1445],
  左舷窗: [0.912, 0.172, 0.1445],
}

export function lookAtSeatTarget(depth: number, name: SeatTarget): CabinPose {
  const { x, y, z } = new T.Vector3(...landmarks[name]).sub(seatEye(depth))
  return {
    depth,
    yaw: T.MathUtils.radToDeg(Math.atan2(-x, z)),
    pitch: T.MathUtils.radToDeg(Math.atan2(y, Math.hypot(x, z))),
  }
}
export function aimedTarget(p: CabinPose) {
  return seatTargets.find((name) => {
    const target = lookAtSeatTarget(p.depth, name)
    return (
      Math.abs(target.yaw - p.yaw) < 0.04 &&
      Math.abs(target.pitch - p.pitch) < 0.04
    )
  })
}
export function changeSeat(p: CabinPose, depth: number) {
  const name = aimedTarget(p)
  return name ? lookAtSeatTarget(depth, name) : { ...p, depth }
}
export const seatStart: CabinPose = lookAtSeatTarget(50, '仪表板')

export function cabinAddress(p: CabinPose) {
  return [p.depth, p.yaw, p.pitch]
    .map((n) => Math.round(n * 100) / 100)
    .join(',')
}
export function readCabin(
  vehicle: string,
  part: string | undefined,
  parameter?: string,
) {
  if (
    !parameter ||
    !part ||
    part !== cabinFor(vehicle)?.part ||
    !/^\d{1,3}(,-?\d{1,3}(?:\.\d{1,2})?){2}$/.test(parameter)
  )
    return
  const [depth, yaw, pitch] = parameter.split(',').map(Number)
  if (
    depth > 100 ||
    Math.abs(yaw) > 180 ||
    Math.abs(pitch) > 72 ||
    (vehicle === 'soyuz' && depth % 50 !== 0)
  )
    return
  return { depth, yaw, pitch }
}

export function turnCabin(p: CabinPose, yaw: number, pitch: number): CabinPose {
  return {
    ...p,
    yaw: ((((yaw + 180) % 360) + 360) % 360) - 180,
    pitch: Math.max(-72, Math.min(72, pitch)),
  }
}

/** +Y faces the docking assembly. The camera stays inside the free
 * aisle and never changes the GLB geometry or the exterior orbit camera. */
export function cabinCamera(
  camera: T.PerspectiveCamera,
  vehicle: string,
  pose: CabinPose,
  root: T.Object3D,
  aspect: number,
) {
  const station = cabinFor(vehicle)
  if (!station) return
  if (vehicle === 'soyuz') {
    // Three discrete illustrative eye points, not a traversable path through
    // the crew. Looking towards +Z (VSK) the observer's right is -X.
    const scale = 0.775
    camera.position
      .copy(seatEye(pose.depth))
      .multiplyScalar(scale)
      .applyMatrix4(root.matrixWorld)
    const yaw = T.MathUtils.degToRad(pose.yaw),
      pitch = T.MathUtils.degToRad(pose.pitch)
    const direction = new T.Vector3(
      -Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(yaw) * Math.cos(pitch),
    )
    direction.transformDirection(root.matrixWorld)
    camera.up.set(0, 1, 0).transformDirection(root.matrixWorld)
    camera.lookAt(camera.position.clone().add(direction))
    camera.aspect = aspect
    camera.fov = T.MathUtils.clamp(88 / Math.sqrt(aspect), 55, 99)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    return
  }
  const entrance = station.fore - 0.24,
    end = station.shoulder + 0.92
  const y = T.MathUtils.lerp(
    entrance,
    end,
    T.MathUtils.clamp(pose.depth / 100, 0, 1),
  )
  const yaw = T.MathUtils.degToRad(pose.yaw),
    pitch = T.MathUtils.degToRad(pose.pitch)
  const direction = new T.Vector3(
    Math.sin(yaw) * Math.cos(pitch),
    -Math.cos(yaw) * Math.cos(pitch),
    -Math.sin(pitch),
  )
  camera.position.set(0, y, 0).applyMatrix4(root.matrixWorld)
  camera.up.set(0, 0, -1)
  camera.lookAt(camera.position.clone().add(direction))
  camera.aspect = aspect
  camera.fov = T.MathUtils.clamp(95 / Math.sqrt(aspect), 59, 102)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}
