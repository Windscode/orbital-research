import * as T from 'three'
import anchors from '../../research/mro-assembly-v26.json'
import type { Attitude } from './roll'

/** GLTF V26: remove only the atlas framing and the explicit display flip.
 * The SPK uses the separation plane origin (-74000), displaced from the
 * centre of gravity (-74) in bus coordinates. The offset is constant here.
 * Put along-track on +X, orbit Y on world +Z and Mars centre below (-Y). */
export function flightMesh(model: T.Object3D) {
  const orbital = new T.Group(),
    bus = new T.Group()
  orbital.name = 'Transverse, orbit Y, down'
  orbital.rotation.x = Math.PI / 2
  orbital.add(bus)
  bus.add(model)
  model.position.fromArray(anchors.originFromCog)
  for (const g of model.children) g.quaternion.identity()
  const joints = [anchors.px, anchors.mx, anchors.hga].map((row) => {
    const group = model.getObjectByName(row.frame)
    if (
      !group ||
      group.position.distanceTo(new T.Vector3().fromArray(row.pivot)) > 0.0001
    )
      throw new Error(row.frame + ' 缺少锚点')
    return group
  })
  const radar = model.getObjectByName('sharad')
  if (!radar) throw new Error('SHARAD 模型结构缺失')
  const arms: T.Mesh[] = []
  radar.traverse((m) => {
    if ((m as T.Mesh).isMesh && /^sharad-arm(?:_?\d+)?$/.test(m.name))
      arms.push(m as T.Mesh)
  })
  if (arms.length !== 2) throw new Error('未能定位雷达双臂')
  const tips = arms.map((arm) => {
    const v = new T.Vector3(0, 1, 0).applyQuaternion(arm.quaternion)
    return arm.position
      .clone()
      .addScaledVector(v, arm.position.dot(v) > 0 ? 2.5 : -2.5)
  })
  return {
    orbital,
    bus,
    joints,
    radar,
    tips,
    update([body, ...driven]: Attitude) {
      bus.quaternion.fromArray(body)
      joints.forEach((joint, i) => joint.quaternion.fromArray(driven[i]))
      orbital.updateMatrixWorld(true)
    },
  }
}

export { batchFlight } from '../scene/batchFlight'

/** The default views keep the full swept volume inside the camera. The
 * oblique projection is a little higher than the centre of gravity. */
export function setViewport(
  camera: T.OrthographicCamera,
  aspect: number,
  ahead: boolean,
) {
  const span = ahead
    ? Math.max(10.3, 10.6 / aspect)
    : Math.max(8.94, 15.2 / aspect)
  const shift = ahead ? 0 : 0.27
  camera.left = (-span * aspect) / 2
  camera.right = -camera.left
  camera.top = span / 2 + shift
  camera.bottom = -span / 2 + shift
}
export const direction = (ahead: boolean): [number, number, number] =>
  ahead ? [30, 0, 0] : [12, 10, 30]
