import type { AssemblyBuilder } from './modelTypes'
import * as THREE from 'three'
import type { Vehicle } from './types'

export interface PartGroup {
  id: string
  group: THREE.Group
  base: THREE.Vector3
  direction: THREE.Vector3
}
export interface BuiltModel {
  root: THREE.Group
  parts: PartGroup[]
  meshes: THREE.Mesh[]
  materials: THREE.MeshStandardMaterial[]
}
const SILVER = '#c4d0cf',
  DARK = '#293b40',
  GOLD = '#bfa26a',
  BLUE = '#183e69',
  GREEN = '#d3ef83'
export function cameraFrame(
  bounds: THREE.Box3,
  aspect: number,
  verticalFovDegrees: number,
) {
  const sphere = bounds.getBoundingSphere(new THREE.Sphere())
  const halfVertical = THREE.MathUtils.degToRad(verticalFovDegrees) / 2
  const halfHorizontal = Math.atan(
    Math.tan(halfVertical) * Math.max(0.05, aspect),
  )
  return {
    center: sphere.center,
    distance:
      (Math.max(0.2, sphere.radius) /
        Math.sin(Math.min(halfVertical, halfHorizontal))) *
      1.12,
  }
}
/** Educational geometry, assembled from documented external configuration classes.
 * Dimensions of internal parts are visual placeholders, never engineering CAD. */
export function assembleVehicle(
  vehicle: Vehicle,
  builder: AssemblyBuilder,
): BuiltModel {
  const model = vehicle.model!
  const root = new THREE.Group(),
    parts: PartGroup[] = [],
    meshes: THREE.Mesh[] = [],
    materials: THREE.MeshStandardMaterial[] = []
  const available = new Set(model.parts.map((p) => p.id))
  function group(
    id: string,
    direction: THREE.Vector3 = new THREE.Vector3(0, 1, 0),
  ) {
    const g = new THREE.Group()
    g.name = id
    root.add(g)
    parts.push({ id, group: g, base: g.position.clone(), direction })
    return g
  }
  function material(color: string, external = false) {
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: color === GOLD ? 0.48 : color === BLUE ? 0.32 : 0.58,
      metalness: color === GOLD ? 0.72 : color === SILVER ? 0.52 : 0.16,
      side: THREE.DoubleSide,
      clippingPlanes: [],
      emissive: '#000000',
    })
    mat.userData.external = external
    mat.userData.original = new THREE.Color(color)
    materials.push(mat)
    return mat
  }
  function mesh(
    g: THREE.Group,
    geo: THREE.BufferGeometry,
    color: string,
    pos: [number, number, number] = [0, 0, 0],
    external = false,
  ) {
    geo.normalizeNormals()
    const m = new THREE.Mesh(geo, material(color, external))
    m.position.set(...pos)
    m.userData.partId = g.name
    m.userData.layer = external
      ? 'shell'
      : ['tank', 'avionics', 'crew', 'payload'].includes(g.name)
        ? 'internal'
        : 'equipment'
    g.add(m)
    meshes.push(m)
    return m
  }
  function box(
    g: THREE.Group,
    s: [number, number, number],
    p: [number, number, number],
    color = DARK,
    external = false,
  ) {
    return mesh(g, new THREE.BoxGeometry(...s), color, p, external)
  }
  function cylinder(
    g: THREE.Group,
    r: number,
    h: number,
    p: [number, number, number],
    color = SILVER,
    rt = r,
    external = false,
  ) {
    return mesh(
      g,
      new THREE.CylinderGeometry(rt, r, h, 48, 1, false),
      color,
      p,
      external,
    )
  }
  function sphere(
    g: THREE.Group,
    r: number,
    p: [number, number, number],
    color = SILVER,
    external = false,
  ) {
    return mesh(g, new THREE.SphereGeometry(r, 40, 28), color, p, external)
  }
  function rod(
    g: THREE.Group,
    a: THREE.Vector3,
    b: THREE.Vector3,
    r = 0.025,
    color = SILVER,
  ) {
    const v = b.clone().sub(a)
    const m = cylinder(
      g,
      r,
      v.length(),
      a.clone().add(b).multiplyScalar(0.5).toArray() as [
        number,
        number,
        number,
      ],
      color,
    )
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize())
    return m
  }
  function ring(g: THREE.Group, r: number, y: number, color = DARK) {
    const m = mesh(g, new THREE.TorusGeometry(r, 0.023, 8, 48), color, [
      0,
      y,
      0,
    ])
    m.rotation.x = Math.PI / 2
    return m
  }
  function electronics(g: THREE.Group, y = 0, count = 6, r = 0.45) {
    for (let i = 0; i < count; i++) {
      let a = (i * Math.PI * 2) / count
      box(
        g,
        [0.23, 0.18, 0.2],
        [Math.cos(a) * r, y, Math.sin(a) * r],
        i % 2 ? GOLD : GREEN,
      )
    }
  }
  function engine(g: THREE.Group, r: number, y: number, x = 0, z = 0) {
    const points = [
      [0.28, 0],
      [0.22, -0.18],
      [0.2, -0.3],
      [0.25, -0.5],
      [0.38, -0.8],
      [0.6, -1.18],
      [0.8, -1.48],
      [1, -1.7],
    ].map(([a, b]) => new THREE.Vector2(r * a, r * b))
    mesh(g, new THREE.LatheGeometry(points, 32), DARK, [x, y, z])
    cylinder(g, r * 0.3, r * 0.3, [x, y + r * 0.1, z], GOLD)
    const lip = mesh(g, new THREE.TorusGeometry(r, r * 0.025, 6, 32), SILVER, [
      x,
      y - r * 1.7,
      z,
    ])
    lip.rotation.x = Math.PI / 2
  }
  function solar(
    g: THREE.Group,
    x: number,
    y: number,
    w: number,
    h: number,
    axis = 'x',
  ) {
    const panel = box(g, [w, 0.045, h], [x, y, 0], BLUE, true)
    const back = box(g, [w, 0.01, h], [x, y - 0.029, 0], SILVER, true)
    panel.attach(back)
    for (let i = 0; i <= 8; i++)
      panel.attach(
        box(
          g,
          [0.011, 0.052, h],
          [x - w / 2 + (w * i) / 8, y, 0],
          '#547b97',
          true,
        ),
      )
    for (let i = 0; i <= 4; i++)
      panel.attach(
        box(
          g,
          [w, 0.052, 0.009],
          [x, y, -h / 2 + (h * i) / 4],
          '#547b97',
          true,
        ),
      )
    panel.rotation.z = axis === 'y' ? Math.PI / 2 : 0
    return panel
  }
  function antenna(g: THREE.Group, y: number, r = 0.65, x = 0) {
    const profile = []
    for (let i = 0; i <= 16; i++) {
      const t = i / 16
      profile.push(new THREE.Vector2(t * r, r * 0.37 * t * t))
    }
    mesh(g, new THREE.LatheGeometry(profile, 40), SILVER, [x, y, 0], true)
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3
      rod(
        g,
        new THREE.Vector3(
          x + Math.cos(a) * r * 0.87,
          y + r * 0.28,
          Math.sin(a) * r * 0.87,
        ),
        new THREE.Vector3(x, y + r * 0.72, 0),
        r * 0.012,
      )
    }
    sphere(g, r * 0.07, [x, y + r * 0.74, 0], GOLD, true)
  }

  // Low-poly details describe selected exterior features.
  // All dimensions below are display units; facets and insulation are schematic.
  type Point3 = [number, number, number]
  function detailRod(
    g: THREE.Group,
    a: Point3,
    b: Point3,
    r = 0.02,
    color = SILVER,
    external = false,
  ) {
    const start = new THREE.Vector3(...a),
      end = new THREE.Vector3(...b),
      delta = end.clone().sub(start)
    const m = mesh(
      g,
      new THREE.CylinderGeometry(r, r, delta.length(), 10),
      color,
      start.add(end).multiplyScalar(0.5).toArray() as Point3,
      external,
    )
    m.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      delta.normalize(),
    )
    return m
  }
  function face(
    g: THREE.Group,
    points: Point3[],
    color: string,
    external = false,
  ) {
    const positions: number[] = []
    for (let i = 1; i < points.length - 1; i++)
      positions.push(...points[0], ...points[i], ...points[i + 1])
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(positions, 3),
    )
    geometry.computeVertexNormals()
    return mesh(g, geometry, color, [0, 0, 0], external)
  }
  function loft(
    g: THREE.Group,
    rings: Point3[][],
    color: string,
    external = false,
  ) {
    const positions: number[] = []
    const add = (a: Point3, b: Point3, c: Point3) =>
      positions.push(...a, ...b, ...c)
    for (let j = 0; j < rings.length - 1; j++)
      for (let i = 0; i < rings[j].length; i++) {
        const k = (i + 1) % rings[j].length
        add(rings[j][i], rings[j + 1][i], rings[j + 1][k])
        add(rings[j][i], rings[j + 1][k], rings[j][k])
      }
    for (const [ring, reverse] of [
      [rings[0], true],
      [rings[rings.length - 1], false],
    ] as const)
      for (let i = 1; i < ring.length - 1; i++) {
        if (reverse) add(ring[0], ring[i + 1], ring[i])
        else add(ring[0], ring[i], ring[i + 1])
      }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(positions, 3),
    )
    geometry.computeVertexNormals()
    return mesh(g, geometry, color, [0, 0, 0], external)
  }

  const context = {
    vehicle,
    model,
    available,
    group,
    mesh,
    box,
    cylinder,
    sphere,
    rod,
    ring,
    electronics,
    engine,
    solar,
    antenna,
    detailRod,
    face,
    loft,
    SILVER,
    DARK,
    GOLD,
    BLUE,
    GREEN,
  }
  if (builder(context) === false || !meshes.length)
    throw Error('No assembly for ' + vehicle.id)
  // Part groups are selected by dossier ID, including after a separation.
  for (const p of parts) {
    p.group.userData.documented = available.has(p.id)
    p.base.copy(p.group.position)
  }
  const bounds = new THREE.Box3().setFromObject(root),
    center = bounds.getCenter(new THREE.Vector3())
  root.position.sub(center)
  return { root, parts, meshes, materials }
}
