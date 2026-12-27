import * as THREE from 'three'
import type { ModelBuilderContext, Point3 } from '../modelTypes'

export const deg = Math.PI / 180
export const foil = '#bbc1c2', pale = '#e0e2df', steel = '#778491', black = '#1a212b'
export const graphite = '#313c48', gold = '#c79651', copper = '#ad7951'
export const radial = (az: number, r: number, y: number): Point3 =>
  [Math.sin(az) * r, y, Math.cos(az) * r]

/** Keep mesh names and dossier IDs independent, including inside a moving wing. */
export function hardware(c: ModelBuilderContext) {
  const part = (name: string, direction: Point3) => c.group(name, new THREE.Vector3(...direction))
  function shape(g: THREE.Group, name: string, geometry: THREE.BufferGeometry,
    color: string, p: Point3, shell = true) {
    const m = c.mesh(g, geometry, color, p, shell)
    m.name = name
    if (g.userData.partId) m.userData.partId = g.userData.partId
    return m
  }
  const block = (g: THREE.Group, name: string, size: Point3, p: Point3, color = steel, shell = true) =>
    shape(g, name, new THREE.BoxGeometry(...size), color, p, shell)
  const tube = (g: THREE.Group, name: string, r: number, h: number, p: Point3, color = steel,
    shell = true, top = r, n = 24, open = false) =>
    shape(g, name, new THREE.CylinderGeometry(top, r, h, n, 1, open), color, p, shell)
  const rod = (g: THREE.Group, name: string, a: Point3, b: Point3, r: number, color = steel, shell = true) => {
    const m = c.detailRod(g, a, b, r, color, shell)
    m.name = name
    if (g.userData.partId) m.userData.partId = g.userData.partId
    return m
  }
  const ring = (g: THREE.Group, name: string, inner: number, outer: number, p: Point3, color: string, shell = true) =>
    shape(g, name, new THREE.RingGeometry(inner, outer, 48).rotateX(-Math.PI / 2), color, p, shell)
  const at = (p: Point3, axis: Point3, h: number): Point3 =>
    [p[0] + h * axis[0], p[1] + h * axis[1], p[2] + h * axis[2]]
  const along = (m: THREE.Mesh, axis: Point3) => {
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...axis).normalize())
    return m
  }
  // A single draw call per set of foil facets, PV cells or fine grid wires.
  function facets(g: THREE.Group, name: string, quads: Point3[][], color: string, shell = true) {
    const vertices: number[] = []
    for (const [a, b, d, e] of quads) vertices.push(...a, ...b, ...d, ...a, ...d, ...e)
    const geom = new THREE.BufferGeometry()
    geom.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    geom.computeVertexNormals()
    return shape(g, name, geom, color, [0, 0, 0], shell)
  }
  return { part, shape, block, tube, rod, ring, at, along, facets }
}
export type Hardware = ReturnType<typeof hardware>
