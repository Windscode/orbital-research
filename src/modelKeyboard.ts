import * as THREE from 'three'

export type CameraKey =
  | 'ArrowLeft'
  | 'ArrowRight'
  | 'ArrowUp'
  | 'ArrowDown'
  | '+'
  | '-'
  | 'Home'

export function cameraKey(event: KeyboardEvent): CameraKey | undefined {
  // In particular, leave browser zoom, history and search shortcuts alone.
  if (
    event.defaultPrevented || event.isComposing ||
    event.ctrlKey || event.metaKey || event.altKey
  ) return
  switch (event.key) {
    case 'ArrowLeft':
    case 'ArrowRight':
    case 'ArrowUp':
    case 'ArrowDown':
    case 'Home':
    case '+':
    case '-':
      return event.key
    case '=':
      return '+'
  }
}

type CameraLimits = {
  target: THREE.Vector3
  minDistance: number
  maxDistance: number
  minZoom: number
  maxZoom: number
}

/** Orbit the active framing centre, which may be far from the model origin.
 * Presets looking along ±Y use -Z as up. Compute longitude and latitude in
 * that frame too, so the first horizontal step actually leaves a top view. */
export function stepCamera(
  camera: THREE.PerspectiveCamera | THREE.OrthographicCamera,
  controls: CameraLimits,
  key: Exclude<CameraKey, 'Home'>,
  fine = false,
) {
  const offset = camera.position.clone().sub(controls.target)
  if (key === '+' || key === '-') {
    // A distance change has no effect on orthographic image scale.
    const factor = key === '+' ? 1.15 : 1 / 1.15
    if ('isOrthographicCamera' in camera && camera.isOrthographicCamera) {
      camera.zoom = THREE.MathUtils.clamp(
        camera.zoom * factor,
        controls.minZoom,
        controls.maxZoom,
      )
      camera.updateProjectionMatrix()
      return
    }
    offset.setLength(THREE.MathUtils.clamp(
      offset.length() / factor,
      controls.minDistance,
      controls.maxDistance,
    ))
  } else {
    const step = THREE.MathUtils.degToRad(fine ? 1 : 6)
    const toY = new THREE.Quaternion().setFromUnitVectors(
      camera.up.clone().normalize(),
      new THREE.Vector3(0, 1, 0),
    )
    const orbit = new THREE.Spherical().setFromVector3(offset.applyQuaternion(toY))
    if (key === 'ArrowLeft') orbit.theta -= step
    if (key === 'ArrowRight') orbit.theta += step
    if (key === 'ArrowUp') orbit.phi -= step
    if (key === 'ArrowDown') orbit.phi += step
    orbit.makeSafe()
    offset.setFromSpherical(orbit).applyQuaternion(toY.invert())
  }
  camera.position.copy(controls.target).add(offset)
}
