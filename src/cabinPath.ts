import * as T from 'three'

export interface CabinPose {
  depth: number
  yaw: number
  pitch: number
}

export const cabins = {
  tianzhou: { fore: 3.93, shoulder: -1.32, part: 'rack' },
  'tiangong-2': { fore: 3.76, shoulder: -0.76, part: 'crew' },
}
export function cabinFor(id: string) {
  return id === 'tianzhou' || id === 'tiangong-2' ? cabins[id] : undefined
}
export const cabinStart: CabinPose = { depth: 0, yaw: 0, pitch: 0 }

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
