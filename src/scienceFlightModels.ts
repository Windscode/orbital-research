import * as THREE from 'three'
import { dawn } from './asteroids/dawn'
import { osiris } from './asteroids/osiris'
import {lucy} from './lucyModel'
import {insight} from './insightModel'
import {juno} from './junoModel'
import type { ModelBuilderContext, Point3 } from './modelTypes'

type Context = ModelBuilderContext
type Group = THREE.Group
type Vertex = [number, number, number]

const foil = '#bc985b'
const pale = '#d4d6ca'
const carbon = '#333c45'
const aperture = '#497984'

function part(c: Context, id: string, direction: Point3) {
  return c.group(id, new THREE.Vector3(...direction))
}

// Photovoltaic traces are visual texture. Mesh names identify the actual array segments.
function surface(c: Context, group: Group, polygons: Vertex[][], color: string, name: string) {
  const positions: number[] = []
  for (const polygon of polygons) {
    for (let i = 1; i < polygon.length - 1; i++) {
      positions.push(...polygon[0], ...polygon[i], ...polygon[i + 1])
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.computeVertexNormals()
  const mesh = c.mesh(group, geometry, color, [0, 0, 0], true)
  mesh.name = name
  return mesh
}

export function rectangularPanel(
  c: Context,
  group: Group,
  x: number,
  y: number,
  z: number,
  length: number,
  width: number,
  angle: number,
  name: string,
) {
  const cos = Math.cos(angle),
    sin = Math.sin(angle)
  const point = (u: number, v: number): Vertex => [x + u * cos - v * sin, y + 0.02, z + u * sin + v * cos]
  const back = c.box(group, [length, 0.031, width], [x, y, z], '#aa9b75', true)
  back.rotation.y = -angle
  back.name = name
  const areas: Vertex[][][] = [[], [], []]
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 9; col++) {
      const u = length * ((col + 0.07) / 9 - 0.5),
        v = width * ((row + 0.045) / 5 - 0.5)
      const right = u + (length * 0.87) / 9,
        far = v + (width * 0.91) / 5
      areas[(row + Math.floor(col / 3)) % 3].push([
        point(u, v),
        point(u, far),
        point(right, far),
        point(right, v),
      ])
    }
  }
  areas.forEach((cells, i) => surface(c, group, cells, ['#183963', '#294779', '#2f527d'][i], 'pv-cell-field'))
}

function dish(c: Context, group: Group, center: Point3, normal: Point3, radius: number) {
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(...normal).normalize(),
  )
  const local = (v: Point3): Point3 =>
    new THREE.Vector3(...v)
      .applyQuaternion(q)
      .add(new THREE.Vector3(...center))
      .toArray() as Point3
  const profile = Array.from(
    { length: 13 },
    (_, i) => new THREE.Vector2((radius * i) / 12, radius * 0.3 * (i / 12) ** 2),
  )
  const shell = c.mesh(group, new THREE.LatheGeometry(profile, 40), pale, center, true)
  shell.quaternion.copy(q)
  shell.name = 'high-gain-reflector'
  for (let i = 0; i < 3; i++) {
    const a = (2 * Math.PI * i) / 3
    c.detailRod(
      group,
      local([radius * 0.81 * Math.cos(a), radius * 0.21, radius * 0.81 * Math.sin(a)]),
      local([0, radius * 0.55, 0]),
      0.012,
      carbon,
      true,
    )
  }
  c.sphere(group, radius * 0.063, local([0, radius * 0.55, 0]), foil, true)
}

function tube(
  c: Context,
  group: Group,
  start: Point3,
  direction: Point3,
  radius: number,
  length: number,
  name: string,
) {
  const axis = new THREE.Vector3(...direction).normalize()
  const at = (fraction: number) =>
    new THREE.Vector3(...start).addScaledVector(axis, length * fraction).toArray() as Point3
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis)
  const barrel = c.mesh(
    group,
    new THREE.CylinderGeometry(radius, radius * 0.86, length, 24, 1, true),
    carbon,
    at(0.5),
    true,
  )
  barrel.name = name
  barrel.quaternion.copy(q)
  const glass = c.cylinder(group, radius * 0.91, 0.014, at(0.94), aperture, radius * 0.91, true)
  glass.quaternion.copy(q)
  for (const t of [0.14, 0.72]) {
    const band = c.mesh(
      group,
      new THREE.TorusGeometry(radius * (0.87 + 0.13 * t), radius * 0.045, 6, 24),
      pale,
      at(t),
      true,
    )
    band.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis)
  }
}

function kepler(c: Context) {
  const bus = part(c, 'body', [0.6, -1.45, -0.25])
  c.mesh(bus, new THREE.CylinderGeometry(0.93, 0.81, 0.54, 8), foil, [0, -1.61, 0], true)
  c.mesh(bus, new THREE.CylinderGeometry(0.99, 0.99, 0.08, 8), pale, [0, -1.32, 0], true)
  dish(c, bus, [0.69, -1.65, 0.33], [0.64, -0.18, 0.75], 0.26)
  const hood = part(c, 'baffle', [-1.25, 0.4, 0])
  const rim = (a: number): Point3 => [0.81 * Math.cos(a), 1.39 + 0.5 * Math.cos(a), 0.81 * Math.sin(a)]
  const facets: Vertex[][] = [],
    n = 64
  for (let i = 0; i < n; i++) {
    const a = (i * 2 * Math.PI) / n,
      b = ((i + 1) * 2 * Math.PI) / n
    facets.push([
      [0.81 * Math.cos(a), -1.26, 0.81 * Math.sin(a)],
      [0.81 * Math.cos(b), -1.26, 0.81 * Math.sin(b)],
      rim(b),
      rim(a),
    ])
  }
  surface(c, hood, facets, '#afada0', 'bevelled-sunshade')
  // The inner dark liner follows the documented sloping sunshade lip.
  const inside = facets.map((poly) => poly.map(([x, y, z]): Vertex => [x * 0.994, y - 0.004, z * 0.994]))
  surface(c, hood, inside, '#343b41', 'sunshade-inner-liner')
  const fixed = part(c, 'solar', [0.1, 0.25, 1.5])
  for (let panel = 0; panel < 4; panel++) {
    const a = (panel - 1.5) * 0.62 + 0.63,
      normal = new THREE.Vector3(Math.sin(a), 0, Math.cos(a))
    const tangent = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a))
    const location = normal.clone().multiplyScalar(0.85)
    const board = c.box(fixed, [0.55, 2.03, 0.035], [location.x, -0.19, location.z], '#a29176', true)
    board.rotation.y = a
    board.name = 'fixed-noncoplanar-solar-panel'
    const point = (u: number, v: number): Vertex =>
      normal
        .clone()
        .multiplyScalar(0.872)
        .addScaledVector(tangent, u)
        .setY(v - 0.19)
        .toArray() as Vertex
    const tiles: Vertex[][] = []
    for (let row = 0; row < 12; row++)
      for (let col = 0; col < 4; col++) {
        const u = -0.264 + col * 0.134,
          v = -0.99 + row * 0.165
        tiles.push([point(u, v), point(u + 0.125, v), point(u + 0.125, v + 0.153), point(u, v + 0.153)])
      }
    surface(c, fixed, tiles, panel % 2 ? '#284d75' : '#354775', 'barrel-solar-cells')
  }
  const corrector = part(c, 'corrector', [0, 1.65, 0])
  const mouth = c.mesh(corrector, new THREE.RingGeometry(0.38, 0.62, 64), carbon, [0, 0.7, 0], true)
  mouth.rotation.x = -Math.PI / 2
  mouth.name = 'schmidt-aperture-stop'
  const ring = c.mesh(corrector, new THREE.TorusGeometry(0.38, 0.013, 7, 48), aperture, [0, 0.705, 0], true)
  ring.rotation.x = Math.PI / 2
  const mirror = part(c, 'primary', [0, -1.1, 0.7])
  const profile = Array.from(
    { length: 16 },
    (_, i) => new THREE.Vector2((0.56 * i) / 15, 0.064 * (i / 15) ** 2),
  )
  c.mesh(mirror, new THREE.LatheGeometry(profile, 56), '#b7c6d0', [0, -1.07, 0]).name =
    'kepler-primary-mirror'
  const focal = part(c, 'focal-plane', [1.35, 0.55, 0])
  c.cylinder(focal, 0.348, 0.026, [0, 0.155, 0], carbon, 0.348)
  for (let row = -2; row <= 2; row++)
    for (let col = -2; col <= 2; col++) {
      const px = col * 0.092,
        pz = row * 0.092
      if (Math.abs(col) === 2 && Math.abs(row) === 2) {
        c.box(focal, [0.055, 0.012, 0.055], [px, 0.135, pz], '#9c844f').name = 'fine-guidance-ccd'
        continue
      }
      const rotated = Math.abs(row) > Math.abs(col)
      for (const shift of [-0.023, 0.023]) {
        const chip = c.box(
          focal,
          rotated ? [0.085, 0.015, 0.039] : [0.039, 0.015, 0.085],
          [px + (rotated ? 0 : shift), 0.134, pz + (rotated ? shift : 0)],
          '#7f709b',
        )
        chip.name = 'science-ccd'
      }
    }
  for (const a of [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3])
    c.detailRod(
      focal,
      [0.68 * Math.cos(a), 0.19, 0.68 * Math.sin(a)],
      [0.28 * Math.cos(a), 0.158, 0.28 * Math.sin(a)],
      0.012,
      pale,
    )
}

const missions: Record<string, (c: Context) => void> = {
  'osiris-rex': osiris,
  dawn,
  juno,
  kepler,
  lucy,
  insight,
}

export function buildScienceFlight(c: Context) {
  const builder = missions[c.vehicle.id]
  if (!builder) return false
  builder(c)
  return true
}
