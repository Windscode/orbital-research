import camera from '../../research/rpwi-view-v29.json'
import { cross, dot, positions, sub, type Triple } from './field'

const right = camera.right as Triple
const up = cross(camera.eye as Triple, right)
const [width, height] = camera.frame
const pixels = width / camera.width
export function onPlate([x, y, z]: Triple) {
  const p = sub([y, -x, z], camera.center as Triple)
  return [
    width / 2 + dot(p, right) * pixels,
    height / 2 - dot(p, up) * pixels,
  ] as const
}
export const marks = positions.map(onPlate)
export const viewBox = '0 0 ' + width + ' ' + height
