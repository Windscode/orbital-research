import * as THREE from 'three'
import type { Point3 } from '../modelTypes'

export const OSIRIS_SCALE = 0.7
export type SolarSide = 'py' | 'ny'
export type Gimbal = [innerDeg: number, outerDeg: number]

/** ORX_SPACECRAFT components → display. +Ysc points along the +X wing,
 * +Xsc towards the viewer (+Y), the science deck (+Zsc) towards −Z.
 * This proper rotation is its own inverse. The display origin is the SMRF
 * before buildVehicleModel centres the root, not the spacecraft mass centre.
 */
export const orxVector = ([x, y, z]: Point3): Point3 => [y, x, -z]
export const orxDisplayRotation = () => new THREE.Quaternion(Math.SQRT1_2, Math.SQRT1_2, 0, 0)
export const orxPosition = (scM: Point3): Point3 =>
  orxVector(scM).map(n => n * OSIRIS_SCALE) as Point3

// All distances below are metres in ORX_SPACECRAFT. The SPK v04 does not
// identify an optical nodal point for the cameras, or provide hinge offsets.
// Gimbal centres and the TAGSAM shoulder are explicit display estimates.
export const orxReference = {
  smrfFromCom: [-0.011905, -0.001935, 1.00293],
  PolyCam: [-0.584, 0.838, 0.13],
  MapCam: [-0.476, 1.092, 0.185],
  SamCam: [0, 0.520, 0.097],
  hga: [1.431, 0, -0.343],
  py: [1.065, 1.27, -1.625],
  ny: [1.065, -1.27, -1.625],
  shoulder: [-1.185, 0, 0.035],
} satisfies Record<string, Point3>

// FK v14 solar baseplate frames are fixed to the bus. Each gimbal rotates
// about its own axis, in order. On +Y only, cell coordinates have a further
// fixed half-turn about +Y. +Z of the resulting frame is the active face.
export function orxBaseplate(side: SolarSide) {
  const sign = side === 'py' ? -1 : 1
  const bp = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(sign, 0, 0), new THREE.Vector3(0, 0, sign), new THREE.Vector3(0, -1, 0),
  )
  return new THREE.Quaternion().setFromRotationMatrix(bp)
}

export function orxSolarFrame(side: SolarSide, [inner, outer]: Gimbal) {
  const angle = Math.PI / 180
  const q = orxDisplayRotation().multiply(orxBaseplate(side))
    .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), inner * angle))
    .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), outer * angle))
  if (side === 'py') q.multiply(new THREE.Quaternion(0, 1, 0, 0))
  return q.normalize()
}

export const spreadGimbals: Gimbal = [90, 0]

/** FK v14 shows three nominal arm positions. This model uses the acquisition
 * drawing (+225,+225,+90), not the fully straight deployment (+90,180,+90)
 * or stowed (0,0,0) pose. The first link points along −Xsh, the second +Yel.
 * The two nominal equal links represent the 3.35 m public arm length.
 */
export function sampleArm() {
  const turn = (deg: number) => new THREE.Matrix4().makeRotationZ(deg * Math.PI / 180)
  const sh = new THREE.Matrix4().set(0,1,0,0, 0,0,1,0, 1,0,0,0, 0,0,0,1).multiply(turn(225))
  const el = sh.clone().multiply(new THREE.Matrix4().set(0,1,0,0, 1,0,0,0, 0,0,-1,0, 0,0,0,1))
    .multiply(turn(225))
  const tool = el.clone().multiply(turn(90)).multiply(new THREE.Matrix4().makeRotationY(Math.PI/2))
  const shoulder = new THREE.Vector3(...orxReference.shoulder)
  const elbow = shoulder.clone().addScaledVector(new THREE.Vector3(-1,0,0).applyMatrix4(sh), 3.35/2)
  const wrist = elbow.clone().addScaledVector(new THREE.Vector3(0,1,0).applyMatrix4(el), 3.35/2)
  const direction = new THREE.Vector3(0,0,1).applyMatrix4(tool)
  const base = wrist.clone().addScaledVector(direction, 0.185)
  return { shoulder: shoulder.toArray(), elbow: elbow.toArray(), wrist: wrist.toArray(),
    contactPlane: base.toArray(), direction: direction.toArray() }
}
