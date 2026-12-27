import * as THREE from 'three'
import {
  orxDisplayRotation, orxPosition, orxReference, orxSolarFrame, sampleArm, spreadGimbals,
  type Gimbal, type SolarSide,
} from './asteroids/osirisFrames'
import type { Point3 } from './modelTypes'

export interface OsirisFrame {
  sourceIndex: number
  utc: string
  utcMs: number
  geometryUtc: string
  filename: string
  label: string
  sourceUrl: string
  registryUrl: string
  productId: string
  sourceSha256: string
  labelSha256: string
  exposureMs: number
  effectiveExposureMs: number
}

// Sample column order matches public/repro/osiris_tag.py. Times are integer
// milliseconds from 20:00 UTC. Position and velocity are geometric, in the
// rotating IAU_BENNU frame. All four quaternion components use THREE order.
type Sample = [
  dtMs: number, pyIG: number, pyOG: number, nyIG: number, nyOG: number,
  xM: number, yM: number, zM: number, vxMps: number, vyMps: number, vzMps: number,
  qx: number, qy: number, qz: number, qw: number, globalM: number, localM: number | null,
]
type Vector4 = [number, number, number, number]

export interface OsirisTimeline {
  version: 1
  startMs: number
  endMs: number
  joinMs: number
  joinUtc: string
  joinOffsetM: number
  joinRadialOffsetM: number
  origin: '2101955'
  target: '-64'
  frame: 'IAU_BENNU'
  aberration: 'NONE'
  columns: string[]
  samples: Sample[]
  frames: OsirisFrame[]
  kernels: {file: string; url: string; sha256: string}[]
  validationCount: number
  peakInterpolationError: Record<'wingDeg'|'positionM'|'velocityMps'|'attitudeDeg'|'globalM'|'localM', number>
}

export interface OsirisPose {
  utcMs: number
  py: Gimbal
  ny: Gimbal
  positionM: Point3
  velocityMps: Point3
  scToBennu: Vector4
  centerDistanceM: number
  speedMps: number
  radialRateMps: number
  surfaceRadiusM: number
  radialHeightM: number
  globalRadiusM: number
  localRadiusM: number | null
  mesh: 'local' | 'global'
  interpolated: boolean
}

/** Pure lookup. Does not fetch, mutate samples, extrapolate, or interpolate
 * across the OD294 solution switch. If either local ray misses its plate
 * mesh, use the global mesh rather than treating a missing radius as zero.
 */
export function osirisPoseAt(timeline: OsirisTimeline, utcMs: number): OsirisPose | null {
  if (!Number.isFinite(utcMs) || utcMs < timeline.startMs || utcMs > timeline.endMs) return null
  const t = utcMs - timeline.startMs
  const rows = timeline.samples
  if (timeline.version !== 1 || !rows?.length || t < rows[0][0] || t > rows[rows.length-1][0]) return null
  let lo = 0, hi = rows.length - 1
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2)
    if (rows[mid][0] < t) lo = mid + 1
    else hi = mid
  }
  let b = rows[lo]
  const a = t === b[0] ? b : rows[lo-1]
  if (a[0] < timeline.joinMs - timeline.startMs && b[0] >= timeline.joinMs - timeline.startMs) b = a
  const f = a === b ? 0 : (t - a[0]) / (b[0] - a[0])
  const at = (i: number) => a[i]! + f * (b[i]! - a[i]!)
  const q = new THREE.Quaternion(a[11], a[12], a[13], a[14]).normalize()
  if (f > 0) q.slerp(new THREE.Quaternion(b[11], b[12], b[13], b[14]).normalize(), f)
  const positionM: Point3 = [at(5), at(6), at(7)]
  const velocityMps: Point3 = [at(8), at(9), at(10)]
  const centerDistanceM = Math.hypot(...positionM)
  const radialRateMps = positionM.reduce((sum, x, i) => sum + x * velocityMps[i], 0) / centerDistanceM
  const globalRadiusM = at(15)
  const localRadiusM = a[16] === null || b[16] === null ? null : at(16)
  const surfaceRadiusM = localRadiusM ?? globalRadiusM
  return {
    utcMs, py: [at(1), at(2)], ny: [at(3), at(4)], positionM, velocityMps,
    scToBennu: q.toArray(), centerDistanceM, speedMps: Math.hypot(...velocityMps), radialRateMps,
    surfaceRadiusM, globalRadiusM, localRadiusM, radialHeightM: centerDistanceM - surfaceRadiusM,
    mesh: localRadiusM === null ? 'global' : 'local', interpolated: f > 0,
  }
}

/** Display-axis components → IAU_BENNU. Rotate a wrapper around the model,
 * distinct from the two wing gimbals. This function returns no translation.
 */
export function osirisToBennu(pose: OsirisPose) {
  return new THREE.Quaternion(...pose.scToBennu).multiply(orxDisplayRotation()).normalize()
}

export function osirisWing(side: SolarSide, pose: OsirisPose | null) {
  const orientation = orxSolarFrame(side, pose?.[side] ?? spreadGimbals)
  return {
    pivot: new THREE.Vector3(...orxPosition(orxReference[side])),
    orientation,
    normal: new THREE.Vector3(0, 0, 1).applyQuaternion(orientation),
  }
}

/** Display-unit point anchors, relative to the uncentred model's local origin.
 * Pass a returned vector to root.localToWorld() to include the scene transform.
 * The last four points are nominal arm geometry, not contact telemetry.
 */
export function osirisAnchors() {
  const arm = sampleArm()
  const point = (p: Point3) => new THREE.Vector3(...orxPosition(p))
  return {
    com: point(orxReference.smrfFromCom).negate(),
    py: point(orxReference.py), ny: point(orxReference.ny),
    hga: point(orxReference.hga), samCam: point(orxReference.SamCam),
    polyCam: point(orxReference.PolyCam), mapCam: point(orxReference.MapCam),
    shoulder: point(arm.shoulder), elbow: point(arm.elbow), wrist: point(arm.wrist),
    contactPlane: point(arm.contactPlane),
  }
}

/** Idempotent for both the live model and its exported GLB. Only these four
 * joints change. A null pose restores the deployed comparison configuration.
 */
export function applyOsirisPose(root: THREE.Object3D, pose: OsirisPose | null): void {
  for (const side of ['py', 'ny'] as const) {
    const inner = root.getObjectByName('orx-' + side + '-inner')
    const outer = root.getObjectByName('orx-' + side + '-outer')
    if (!inner || !outer) continue
    const [ig, og] = pose?.[side] ?? spreadGimbals
    inner.rotation.set(0, THREE.MathUtils.degToRad(ig), 0)
    outer.rotation.set(THREE.MathUtils.degToRad(og), 0, 0)
  }
  root.updateWorldMatrix(true, true)
}
