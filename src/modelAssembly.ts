import * as THREE from 'three'
import type { ModelBuilderContext, Point3 } from './modelTypes'

export type P = Point3
export type Context = ModelBuilderContext
export const X: P = [1, 0, 0], Y: P = [0, 1, 0], Z: P = [0, 0, 1]
export const vec = (p: P) => new THREE.Vector3(...p)
export const step = (p: P, v: P, dist: number): P => vec(p).addScaledVector(vec(v), dist).toArray()

/** Keep component dimensions in SI metres. Positions and vertex data are
 * converted once, before placement in the display frame or a moving joint. */
export class Assembly {
  constructor(readonly c: Context, readonly scale: number, readonly id: string, readonly root: THREE.Group) {}

  joint(name: string, at: P = [0, 0, 0]) {
    const child = new THREE.Group()
    child.name = name
    child.position.copy(vec(at).multiplyScalar(this.scale))
    this.root.add(child)
    return new Assembly(this.c, this.scale, this.id, child)
  }

  mesh(name: string, geometry: THREE.BufferGeometry, pos: P, color: string, shell = true) {
    const m = this.c.mesh(this.root, geometry, color, vec(pos).multiplyScalar(this.scale).toArray(), shell)
    m.userData.partId = this.id
    m.name = name
    return m
  }

  box(name: string, size: P, pos: P, color: string, shell = true) {
    return this.mesh(name, new THREE.BoxGeometry(...vec(size).multiplyScalar(this.scale).toArray()), pos, color, shell)
  }

  tube(name: string, radius: number, length: number, pos: P, axis: P, color: string,
    top = radius, shell = true, sides = 24) {
    const s = this.scale
    const m = this.mesh(name, new THREE.CylinderGeometry(top*s, radius*s, length*s, sides), pos, color, shell)
    m.quaternion.setFromUnitVectors(vec(Y), vec(axis).normalize())
    return m
  }

  strut(name: string, a: P, b: P, radius: number, color: string, shell = true, sides = 10) {
    const v = vec(b).sub(vec(a))
    return this.tube(name, radius, v.length(), vec(a).lerp(vec(b), 0.5).toArray(),
      v.toArray(), color, radius, shell, sides)
  }

  sphere(name: string, radius: number, at: P, color: string, shell = false) {
    return this.mesh(name, new THREE.SphereGeometry(radius * this.scale, 24, 14), at, color, shell)
  }

  lathe(name: string, profile: [number, number][], at: P, axis: P, color: string,
    shell = true, sides = 40) {
    const g = new THREE.LatheGeometry(profile.map(([r, h]) =>
      new THREE.Vector2(r * this.scale, h * this.scale)), sides)
    const m = this.mesh(name, g, at, color, shell)
    m.quaternion.setFromUnitVectors(vec(Y), vec(axis).normalize())
    return m
  }

  ring(name: string, inner: number, outer: number, pos: P, axis: P, color: string, shell = true) {
    const m = this.mesh(name,
      new THREE.RingGeometry(inner*this.scale, outer*this.scale, 48), pos, color, shell)
    m.quaternion.setFromUnitVectors(vec(Z), vec(axis).normalize())
    return m
  }

  patches(name: string, polygons: P[][], color: string, shell = true) {
    const points: number[] = []
    for (const poly of polygons) for (let i = 2; i < poly.length; i++) {
      for (const p of [poly[0], poly[i-1], poly[i]]) points.push(...p.map(x => x*this.scale))
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
    geometry.computeVertexNormals()
    return this.mesh(name, geometry, [0,0,0], color, shell)
  }
}
