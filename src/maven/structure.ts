import * as T from 'three'
import { type Pt, vec, X, Y, Z } from '../esaProbeParts'
import { OuterProbe } from '../outerProbeParts'

// Metres at the launch-vehicle interface ring (-202000). Columns of each
// local-to-design rotation become basis axes in the right-handed viewer.
// Display (x,y,z) = (-Ysc, Xsc, Zsc). No normalized length scale is applied.
export const display = ([x, y, z]: Pt): Pt => [-y, x, z]
export const d2r = Math.PI / 180
export const char = '#242933'
export const kapton = '#302e36'
export const tape = '#d7a358'
export const copper = '#b56339'
export const hga: Pt = display([0, 0, 2.541])
export const appPivot: Pt = display([2.5887, 0.2034, 2.0655])
export const hinge = 3.17
export const hingeZ = 2.871 - (5.601 - hinge) * Math.tan(20 * d2r)
export const boxHalf = 1.145
export const deckOffset = 0.423
export const deckZ = deckOffset + 1.52 + 2 * 0.038

export type Axes = [Pt, Pt, Pt]
export const basis = (x: Pt, y: Pt, z: Pt): Axes => [x, y, z]
export const transform = (axes: Axes) =>
  new T.Quaternion()
    .setFromRotationMatrix(
      new T.Matrix4().makeBasis(...(axes.map(vec) as [T.Vector3, T.Vector3, T.Vector3])),
    )
    .normalize()

export class MavenProbe extends OuterProbe {
  assembly(id: string, direction: Pt) {
    return this.c.group(id, vec(direction))
  }
  oriented(
    g: T.Group,
    name: string,
    center: Pt,
    size: Pt,
    axes: Axes,
    color: string,
    outer = true,
  ) {
    const m = this.box(g, name, center, size, color, outer)
    m.quaternion.copy(transform(axes))
    return m
  }
  // An oriented local coordinate system for each independent part. Mesh
  // parents stay at the top level so selection and isolation keep working.
  locate(center: Pt, axes: Axes = [X, Y, Z]) {
    const q = transform(axes)
    return (x = 0, y = 0, z = 0): Pt =>
      new T.Vector3(x, y, z).applyQuaternion(q).add(vec(center)).toArray()
  }
}
