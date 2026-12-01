import * as THREE from 'three'
import type { ModelBuilderContext, Point3 } from './modelTypes'

/** Normalized silhouette; adjacent nominal fields are 24 degrees apart.
 * Camera numbering runs across the strip in a local display frame, without an attitude solution. */
export function buildTess(c: ModelBuilderContext) {
  if (c.vehicle.id !== 'tess') return false
  const bus = c.group('body', new THREE.Vector3(0, -1.3, 0))
  c.mesh(
    bus,
    new THREE.CylinderGeometry(0.71, 0.67, 1.08, 8),
    c.SILVER,
    [0, -0.25, 0],
    true,
  )
  c.mesh(
    bus,
    new THREE.CylinderGeometry(0.74, 0.72, 0.12, 8),
    c.GOLD,
    [0, 0.34, 0],
    true,
  )
  const wings = c.group('solar', new THREE.Vector3(0, 0, 1.4))
  for (const sign of [-1, 1]) {
    c.detailRod(
      wings,
      [sign * 0.57, -0.16, 0],
      [sign * 1.02, -0.16, 0],
      0.045,
      c.SILVER,
      true,
    )
    c.solar(wings, sign * 1.55, -0.16, 1.18, 0.88)
  }
  for (let i = 0; i < 4; i++) {
    const angle = THREE.MathUtils.degToRad((i - 1.5) * 24)
    const direction = new THREE.Vector3(Math.sin(angle), Math.cos(angle), 0)
    const camera = c.group(
      'camera-' + (i + 1),
      direction.clone().multiplyScalar(1.45),
    )
    const location = (h: number): Point3 => [
      (i - 1.5) * 0.32 + direction.x * h,
      0.38 + direction.y * h,
      0,
    ]
    const barrel = c.mesh(
      camera,
      new THREE.CylinderGeometry(0.171, 0.132, 0.54, 32, 1, true),
      '#373e47',
      location(0.31),
      true,
    )
    barrel.rotation.z = -angle
    barrel.name = 'optical-baffle'
    const lens = c.cylinder(
      camera,
      0.135,
      0.025,
      location(0.44),
      '#477a86',
      0.135,
      true,
    )
    lens.rotation.z = -angle
    const deck = c.box(camera, [0.285, 0.06, 0.285], location(0.025), '#81684e')
    deck.rotation.z = -angle
    for (const side of [-1, 1])
      for (const across of [-1, 1]) {
        const p = location(0.067)
        p[0] += side * 0.066 * Math.cos(angle)
        p[1] -= side * 0.066 * Math.sin(angle)
        p[2] += across * 0.066
        const chip = c.box(camera, [0.121, 0.015, 0.121], p, '#7772ac')
        chip.rotation.z = -angle
        chip.name = 'focal-plane-ccd'
      }
  }
  return true
}
