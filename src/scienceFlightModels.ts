import * as THREE from 'three'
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

function fanPanel(
  c: Context,
  group: Group,
  x: number,
  y: number,
  radius: number,
  name: string,
  seam = false,
) {
  const disk = c.mesh(
    group,
    new THREE.CylinderGeometry(radius, radius, 0.028, 72),
    '#9a927a',
    [x, y, 0],
    true,
  )
  disk.name = name
  const point = (r: number, a: number): Vertex => [x + r * Math.cos(a), y + 0.024, r * Math.sin(a)]
  const cells: Vertex[][][] = [[], [], []]
  const sectors = 36
  for (let s = 0; s < sectors; s++) {
    const a = (2 * Math.PI * s) / sectors,
      b = (2 * Math.PI * (s + 1)) / sectors
    for (let band = 0; band < 6; band++) {
      const inner = radius * (0.105 + band * 0.148),
        outer = inner + radius * 0.139
      cells[((s % 2) + Math.floor(s / 6)) % 3].push([
        point(inner, a + 0.005),
        point(inner, b - 0.005),
        point(outer, b - 0.005),
        point(outer, a + 0.005),
      ])
    }
  }
  cells.forEach((field, i) =>
    surface(c, group, field, ['#283e71', '#3a5385', '#26446f'][i], 'fan-cell-field'),
  )
  c.cylinder(group, radius * 0.1, 0.054, [x, y + 0.016, 0], foil, radius * 0.088, true)
  if (seam)
    c.detailRod(
      group,
      [x, y + 0.032, radius * 0.13],
      [x, y + 0.032, radius * 0.99],
      0.014,
      '#cdb07e',
      true,
    ).name = 'deployment-seam'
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

function osiris(c: Context) {
  const body = part(c, 'body', [-1, -0.8, 0])
  // Display scale 0.70 per metre. Only the annotated lengths are evidence anchors.
  c.mesh(body, new THREE.CylinderGeometry(0.91, 0.82, 1.08, 8), foil, [0, -0.13, 0], true).rotation.y =
    Math.PI / 8
  // Triangulated blankets describe the external finish; folds are illustrative.
  for (let side = 0; side < 8; side++) {
    const a = (side * Math.PI) / 4
    const onFace = (t: number, h: number, offset = 0.006): Point3 => {
      const r = (0.82 + (h + 0.67) * (0.09 / 1.08)) * Math.cos(Math.PI / 8) + offset
      return [Math.sin(a) * r + Math.cos(a) * t, h, Math.cos(a) * r - Math.sin(a) * t]
    }
    const topLeft = onFace(-0.279, 0.36),
      topRight = onFace(0.279, 0.36)
    const lowerRight = onFace(0.245, -0.59),
      lowerLeft = onFace(-0.245, -0.59)
    const wrinkle = onFace(side % 2 ? 0.075 : -0.08, -0.13, 0.038)
    const finish = ['#acaaa1', '#b9b5a6', '#adab9f', '#b7b6ae']
    for (const [j, pair] of [
      [topLeft, topRight],
      [topRight, lowerRight],
      [lowerRight, lowerLeft],
      [lowerLeft, topLeft],
    ].entries()) {
      c.face(body, [...pair, wrinkle], finish[(j + side) % 4], true)
    }
  }
  c.box(body, [1.36, 0.085, 1.34], [0, 0.44, 0], pale, true)
  for (const side of [-1, 1]) {
    c.box(body, [0.035, 0.67, 0.51], [side * 0.832, -0.09, 0], '#6e7676', true)
    c.detailRod(body, [side * 0.6, -0.6, -0.47], [side * 0.67, 0.4, 0.46], 0.026, pale, true)
  }
  const wings = part(c, 'solar', [1.4, -0.3, 0])
  for (const side of [-1, 1]) {
    c.detailRod(wings, [side * 0.76, 0.03, 0], [side * 1.045, 0.03, 0], 0.049, pale, true)
    rectangularPanel(c, wings, side * 1.6, 0.03, 0, 1.14, 1.74, 0, 'articulated-solar-wing')
  }
  const arm = part(c, 'tagsam-arm', [0.25, 0.2, 1.6])
  const shoulder: Point3 = [-0.44, 0.47, 0.53]
  const elbow: Point3 = [-0.42, 0.71, 1.58]
  const direction = new THREE.Vector3(0.17, -0.08, 0.985).normalize()
  const remaining = 3.35 * 0.7 - new THREE.Vector3(...elbow).distanceTo(new THREE.Vector3(...shoulder))
  const wrist = new THREE.Vector3(...elbow).addScaledVector(direction, remaining).toArray() as Point3
  c.detailRod(arm, shoulder, elbow, 0.055, '#c7c9b8', true).name = 'tagsam-upper-boom'
  c.detailRod(arm, elbow, wrist, 0.048, '#ad9667', true).name = 'tagsam-forearm'
  for (const point of [shoulder, elbow, wrist]) c.sphere(arm, 0.074, point, carbon, true)
  const head = part(c, 'tagsam-head', [0.1, -0.45, 1.8])
  const collector = c.mesh(head, new THREE.CylinderGeometry(0.17, 0.195, 0.1, 32), pale, wrist, true)
  collector.rotation.x = Math.PI / 2
  const rim = c.mesh(
    head,
    new THREE.TorusGeometry(0.145, 0.029, 8, 32),
    '#9d8663',
    [wrist[0], wrist[1], wrist[2] + 0.054],
    true,
  )
  rim.name = 'sample-collector-annulus'
  const capsule = part(c, 'src', [0.25, 1.45, -0.4])
  c.cylinder(capsule, 0.284, 0.17, [0.38, 0.57, -0.18], '#a26b44', 0.15, true).name =
    'return-capsule-backshell'
  c.cylinder(capsule, 0.23, 0.11, [0.38, 0.44, -0.18], '#4c4441', 0.284, true).name =
    'return-capsule-heatshield'
  c.cylinder(capsule, 0.155, 0.12, [0.38, 0.54, -0.18], pale).name = 'sample-canister-schematic'
  const optics = part(c, 'ocams', [-1, 0.8, 0.8])
  tube(c, optics, [-0.11, 0.52, 0.22], [0, 0, 1], 0.114, 0.48, 'PolyCam')
  tube(c, optics, [0.12, 0.53, 0.27], [0, 0, 1], 0.072, 0.29, 'MapCam')
  tube(c, optics, [-0.29, 0.52, 0.29], [0, 0, 1], 0.048, 0.21, 'SamCam')
  dish(c, part(c, 'hga', [0, 0.25, -1.5]), [0, -0.02, -0.61], [0, 0.1, -1], 0.69)
}

function dawn(c: Context) {
  const body = part(c, 'body', [0, -0.8, -1.2])
  c.box(body, [0.64, 0.68, 0.51], [0, -0.01, 0], foil, true)
  c.box(body, [0.68, 0.045, 0.54], [0, 0.35, 0], pale, true)
  for (const x of [-0.295, 0.295]) {
    c.box(body, [0.04, 0.43, 0.39], [x, -0.04, 0.006], '#413f45', true)
    c.detailRod(body, [x, -0.32, -0.23], [x, 0.3, 0.23], 0.013, pale, true)
  }
  const wings = part(c, 'solar', [1.55, 0.1, 0])
  const scale = 0.4,
    length = 8.3 * scale,
    tip = (19.7 * scale) / 2
  for (const side of [-1, 1]) {
    c.detailRod(wings, [side * 0.3, 0.03, 0], [side * (tip - length + 0.02), 0.03, 0], 0.035, pale, true)
    for (let i = 0; i < 5; i++) {
      const w = length / 5
      rectangularPanel(
        c,
        wings,
        side * (tip - (i + 0.5) * w),
        0.03,
        0,
        w - (i === 0 ? 0 : 0.009),
        2.3 * scale,
        0,
        'dawn-array-panel',
      )
    }
  }
  dish(c, part(c, 'hga', [0, 0.6, -1.45]), [0, 0.04, -0.247], [0, 0.2, -1], (1.52 * scale) / 2)
  const fc = part(c, 'fc', [0, 1.45, 0.2])
  for (const x of [-0.13, 0.115]) {
    c.box(fc, [0.17, 0.12, 0.19], [x, 0.415, 0.042], '#857b65', true)
    tube(c, fc, [x, 0.46, 0.042], [0, 1, 0], 0.058, 0.105, 'framing-camera')
    c.cylinder(fc, 0.07, 0.009, [x, 0.417, 0.042], '#71767b').name = 'FC-filter-wheel'
    for (let slot = 0; slot < 8; slot++) {
      const a = (slot * Math.PI) / 4
      c.cylinder(
        fc,
        0.013,
        0.004,
        [x + 0.045 * Math.cos(a), 0.424, 0.042 + 0.045 * Math.sin(a)],
        slot === 0 ? pale : aperture,
      ).name = 'FC-filter-position'
    }
    c.box(fc, [0.048, 0.012, 0.048], [x, 0.395, 0.042], '#857391').name = 'FC-detector'
  }
  const vir = part(c, 'vir', [-0.9, 0.55, 0.8])
  c.box(vir, [0.22, 0.13, 0.17], [-0.165, 0.37, 0.19], '#79888a', true)
  tube(c, vir, [-0.19, 0.42, 0.185], [0, 1, 0], 0.044, 0.087, 'VIR-aperture')
  const grand = part(c, 'grand', [0.9, 0.65, 0.6])
  c.box(grand, [0.19, 0.115, 0.18], [0.18, 0.405, -0.11], pale, true).name = 'GRaND-sensor-head'
  const propulsion = part(c, 'ion-thrusters', [0, -1.5, 0.35])
  for (const [x, z] of [
    [-0.17, -0.1],
    [0.17, -0.1],
    [0, 0.15],
  ]) {
    const grid = c.cylinder(propulsion, 0.077, 0.046, [x, -0.37, z], carbon, 0.078, true)
    grid.name = 'ion-grid-face'
    c.cylinder(propulsion, 0.063, 0.008, [x, -0.398, z], '#698296', 0.063, true)
  }
}

function juno(c: Context) {
  const body = part(c, 'body', [-0.4, -0.85, -0.8])
  c.mesh(body, new THREE.CylinderGeometry(0.59, 0.53, 0.73, 6), '#9b9279', [0, 0, 0], true)
  c.mesh(body, new THREE.CylinderGeometry(0.58, 0.58, 0.07, 6), pale, [0, 0.39, 0], true)
  const wings = part(c, 'solar', [-0.8, -0.5, 1])
  const s = 0.33
  for (let wing = 0; wing < 3; wing++) {
    const a = (wing * 2 * Math.PI) / 3
    const count = wing === 0 ? 3 : 4
    const inner = 1.72 * s,
      size = (8 * s - inner) / 3
    const to = (r: number, y: number): Point3 => [Math.cos(a) * r, y, Math.sin(a) * r]
    c.detailRod(wings, to(0.46, 0), to(inner + 0.03, 0), 0.031, pale, true)
    for (let i = 0; i < count; i++) {
      const [x, , z] = to(inner + (i + 0.5) * size, 0)
      rectangularPanel(c, wings, x, 0, z, size - 0.014, 0.76, a, 'juno-solar-segment')
    }
  }
  const mag = part(c, 'mag', [1.5, 0.7, 0])
  for (const z of [-0.064, 0.064]) c.detailRod(mag, [8 * s, 0.04, z], [12 * s, 0.04, z], 0.018, pale, true)
  for (let i = 0; i < 5; i++) {
    const x = 8 * s + (4 * s * i) / 5,
      end = x + (4 * s) / 5
    c.detailRod(mag, [x, 0.04, -0.064], [end, 0.04, 0.064], 0.01, foil, true)
    c.detailRod(mag, [x, 0.04, 0.064], [end, 0.04, -0.064], 0.01, foil, true)
  }
  for (const r of [10, 12]) {
    c.box(mag, [0.1, 0.087, 0.09], [r * s, 0.087, 0], carbon, true).name = 'FGM-' + r + 'm'
    for (const sign of [-1, 1]) c.box(mag, [0.065, 0.067, 0.05], [r * s, 0.063, sign * 0.072], pale, true)
  }
  dish(c, part(c, 'hga', [0, 1.65, 0]), [0, 0.43, 0], [0, 1, 0], 0.43)
  const vault = part(c, 'vault', [-1.15, 0.7, 0.3])
  c.box(vault, [0.36, 0.28, 0.34], [0, 0.25, 0], '#b4b8be').name = 'electronics-vault'
  const camera = part(c, 'junocam', [0.65, 0.3, 1.25])
  c.box(camera, [0.16, 0.14, 0.13], [0.09, 0.16, 0.484], foil, true)
  tube(c, camera, [0.09, 0.17, 0.53], [0, 0, 1], 0.044, 0.087, 'JunoCam-baffle')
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

function lucy(c: Context) {
  const bus = part(c, 'body', [0, -1.1, -0.6])
  c.box(bus, [0.73, 0.66, 0.64], [0, -0.06, -0.03], foil, true)
  c.box(bus, [0.71, 0.036, 0.66], [0, 0.286, -0.03], pale, true)
  for (const x of [-0.37, 0.37]) c.box(bus, [0.014, 0.38, 0.39], [x, -0.075, -0.036], '#6f7777', true)
  const s = 0.42,
    r = (7.3 * s) / 2,
    offset = (15.82 * s) / 2 - r
  for (const sign of [-1, 1]) {
    const wing = part(c, sign < 0 ? 'array-latched' : 'array-seam', [sign * 1.6, 0.15, 0])
    c.detailRod(wing, [sign * 0.28, -0.08, 0], [sign * offset, -0.08, 0], 0.033, pale, true)
    fanPanel(
      c,
      wing,
      sign * offset,
      -0.055,
      r,
      sign < 0 ? 'latched-circular-array' : 'nominal-array-with-seam',
      sign > 0,
    )
  }
  dish(c, part(c, 'hga', [0, -0.25, -1.45]), [0, 0.012, -0.3], [0, 0.34, -1], 1.0 * s)
  const pointing = part(c, 'pointing-platform', [0, 1.3, 0.4])
  c.cylinder(pointing, 0.16, 0.16, [0, 0.36, 0.1], carbon, 0.16, true)
  c.box(pointing, [0.52, 0.066, 0.33], [0, 0.458, 0.1], pale, true)
  const imager = part(c, 'llorri', [-0.8, 0.7, 0.85])
  tube(c, imager, [-0.15, 0.53, 0.016], [0, 0.1, 1], 0.103, 0.385, 'L-LORRI-telescope')
  const ralph = part(c, 'lralph', [0.85, 0.65, 0.82])
  c.box(ralph, [0.21, 0.16, 0.31], [0.093, 0.56, 0.11], foil, true)
  tube(c, ralph, [0.116, 0.56, 0.23], [0, 0.1, 1], 0.056, 0.09, 'L-Ralph-aperture')
  const splitter = c.box(ralph, [0.102, 0.076, 0.009], [0.106, 0.56, 0.141], aperture)
  splitter.rotation.y = -Math.PI / 4
  splitter.name = 'lralph-beamsplitter'
  c.box(ralph, [0.065, 0.055, 0.009], [0.115, 0.56, 0.05], '#8d7192').name = 'LEISA-detector'
  c.box(ralph, [0.009, 0.054, 0.072], [0.02, 0.56, 0.141], '#847d9c').name = 'MVIC-detector'
  const tes = part(c, 'ltes', [0.95, 0.4, -0.25])
  c.box(tes, [0.14, 0.106, 0.18], [0.24, 0.51, -0.036], carbon, true)
  tube(c, tes, [0.24, 0.52, 0.01], [0, 0.1, 1], 0.048, 0.167, 'L-TES-aperture')
}

function insight(c: Context) {
  const body = part(c, 'body', [0, 0.5, -1.25])
  const scale = 0.85
  c.mesh(body, new THREE.CylinderGeometry(0.663, 0.54, 0.21, 8), foil, [0, 0.71, 0], true).rotation.y =
    Math.PI / 8
  c.mesh(body, new THREE.CylinderGeometry(0.663, 0.663, 0.043, 8), pale, [0, 0.835, 0], true).rotation.y =
    Math.PI / 8
  for (const x of [-0.22, 0.17]) {
    c.detailRod(body, [x, 0.85, -0.33], [x, 1.02, -0.33], 0.024, pale, true)
    c.detailRod(body, [x - 0.09, 1.02, -0.33], [x + 0.09, 1.02, -0.33], 0.022, '#a68d64', true)
  }
  for (const sign of [-1, 1]) {
    const q = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(sign, 0.17, 0).normalize(),
    )
    const horn = c.mesh(
      body,
      new THREE.CylinderGeometry(0.069, 0.022, 0.18, 12, 1, true),
      '#b59b70',
      [sign * 0.43, 0.91, -0.078],
      true,
    )
    horn.quaternion.copy(q)
    horn.name = 'RISE-medium-gain-horn'
    c.box(body, [0.12, 0.036, 0.11], [sign * 0.355, 0.866, -0.078], carbon, true)
  }
  const legs = part(c, 'legs', [0, -1.25, -0.2])
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + (i * 2 * Math.PI) / 3
    const at = (r: number, y: number, d = 0): Point3 => [r * Math.cos(a + d), y, r * Math.sin(a + d)]
    const foot = at(0.91, 0.042)
    c.detailRod(legs, at(0.54, 0.72), foot, 0.04, foil, true)
    for (const delta of [-0.34, 0.34])
      c.detailRod(legs, at(0.51, 0.63, delta), at(0.82, 0.23), 0.019, pale, true)
    c.cylinder(legs, 0.139, 0.036, foot, pale, 0.091, true).name = 'lander-footpad'
  }
  const solar = part(c, 'solar', [-1.55, 0.23, 0])
  const radius = (2.2 * scale) / 2,
    offset = (6 * scale) / 2 - radius
  for (const sign of [-1, 1]) {
    c.detailRod(solar, [sign * 0.5, 0.73, 0], [sign * offset, 0.735, 0], 0.042, pale, true)
    fanPanel(c, solar, sign * offset, 0.747, radius, 'insight-solar-disc')
  }
  const arm = part(c, 'ida', [0.15, 1.0, 0.86])
  const joints: Point3[] = [
    [-0.34, 0.86, 0.15],
    [-0.38, 1.1, 0.79],
    [-0.18, 0.78, 1.34],
  ]
  for (let i = 0; i < joints.length - 1; i++)
    c.detailRod(arm, joints[i], joints[i + 1], 0.039, i === 0 ? foil : pale, true)
  for (const q of joints) c.sphere(arm, 0.057, q, carbon, true)
  const scoop = c.mesh(
    arm,
    new THREE.CylinderGeometry(0.078, 0.08, 0.15, 16, 1, true, 0, Math.PI),
    '#bcbab3',
    [-0.17, 0.74, 1.36],
    true,
  )
  scoop.rotation.z = Math.PI / 2
  tube(c, arm, [-0.19, 0.81, 1.22], [0, -0.35, 1], 0.037, 0.1, 'instrument-deployment-camera')
  const seis = part(c, 'seis', [0.7, 0.35, 1.25])
  const sx = 0.3,
    sz = 1.15
  const housing = c.sphere(seis, 0.13, [sx, 0.14, sz], '#b69c66')
  housing.name = 'seismometer-housing'
  for (let i = 0; i < 3; i++) {
    const a = (2 * Math.PI * i) / 3
    c.detailRod(
      seis,
      [sx + 0.092 * Math.cos(a), 0.13, sz + 0.092 * Math.sin(a)],
      [sx + 0.149 * Math.cos(a), 0.02, sz + 0.149 * Math.sin(a)],
      0.012,
      carbon,
    )
  }
  const shield = part(c, 'wts', [0.25, 1.55, 0.35])
  const profile = [
    new THREE.Vector2(0.278, 0),
    new THREE.Vector2(0.265, 0.09),
    new THREE.Vector2(0.242, 0.155),
    new THREE.Vector2(0.177, 0.231),
    new THREE.Vector2(0.08, 0.264),
    new THREE.Vector2(0.015, 0.271),
  ]
  c.mesh(shield, new THREE.LatheGeometry(profile, 48), '#c9c5b7', [sx, 0.017, sz], true).name =
    'wind-and-thermal-shield'
  c.cylinder(shield, 0.278, 0.036, [sx, 0.035, sz], '#977e61', 0.265, true)
  const cable = part(c, 'tether', [-0.65, -0.3, 1.25])
  const path: Point3[] = [
    [0.26, 0.802, 0.48],
    [0.3, 0.34, 0.67],
    [0.2, 0.037, 0.86],
    [0.31, 0.034, 1.09],
    [sx, 0.05, sz],
  ]
  for (let i = 0; i < path.length - 1; i++) c.detailRod(cable, path[i], path[i + 1], 0.012, '#9a6943', true)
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
