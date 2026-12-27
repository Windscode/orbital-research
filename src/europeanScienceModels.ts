import * as THREE from 'three'
import { buildGaia } from './gaiaModel'
import type { ModelBuilderContext, Point3 } from './modelTypes'
import { buildMarsExpress } from './marsExpressModel'
import { buildVenusExpress } from './venusExpressModel'
import { buildHuygens } from './huygensModel'

type Context = ModelBuilderContext
type Group = THREE.Group
const foil = '#c4a16a'
const bronze = '#987045'
const ivory = '#dce0d7'
const silver = '#acb9be'
const dark = '#303b48'
const black = '#1e262c'
const optic = '#74a9bd'
const tau = 2 * Math.PI

function part(c: Context, id: string, dir: Point3) {
  return c.group(id, new THREE.Vector3(...dir))
}

function circle(
  c: Context,
  group: Group,
  radius: number,
  y: number,
  z: number,
  wire: number,
  color: string,
  external = true,
) {
  const mesh = c.mesh(
    group,
    new THREE.TorusGeometry(radius, wire, 7, 56),
    color,
    [0, y, z],
    external,
  )
  mesh.rotation.x = Math.PI / 2
  return mesh
}

// Cross sections are swept about the instrument axis. A real central mirror hole can remain open.
function shell(
  c: Context,
  group: Group,
  name: string,
  profile: Point3[],
  pos: Point3,
  color: string,
  outside = true,
) {
  const lathe = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    64,
  )
  const obj = c.mesh(group, lathe, color, pos, outside)
  obj.name = name
  return obj
}

function paraboloid(
  c: Context,
  group: Group,
  name: string,
  pos: Point3,
  normal: Point3,
  radius: number,
  depth: number,
  color: string,
  centralHole = 0,
) {
  const profile: Point3[] = Array.from({ length: 15 }, (_, i) => {
    const r = centralHole + ((radius - centralHole) * i) / 14
    return [r, depth * (r / radius) ** 2, 0]
  })
  const obj = shell(c, group, name, profile, pos, color)
  obj.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(...normal).normalize(),
  )
  return obj
}

function disk(
  c: Context,
  group: Group,
  name: string,
  p: Point3,
  normal: Point3,
  radius: number,
  color: string,
  external = true,
) {
  const lens = c.cylinder(group, radius, 0.024, p, color, radius, external)
  lens.name = name
  lens.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(...normal).normalize(),
  )
  return lens
}

function planck(c: Context) {
  const bus = part(c, 'bus', [-0.65, -1, 0.2])
  c.mesh(bus, new THREE.CylinderGeometry(1.02, 1.05, 0.53, 8), bronze, [0, -0.57, 0], true)
  c.cylinder(bus, 1.44, 0.055, [0, -0.87, 0], '#283f5e', 1.44, true).name = 'solar-panel'
  for (let j = 0; j < 12; j++) {
    const a = (tau * j) / 12
    c.detailRod(
      bus,
      [0.23 * Math.cos(a), -0.903, 0.23 * Math.sin(a)],
      [1.42 * Math.cos(a), -0.903, 1.42 * Math.sin(a)],
      0.009,
      silver,
      true,
    )
  }
  for (let j = 0; j < 3; j++) {
    const group = part(c, 'vg' + (j + 1), [0.14 * (j - 1), 0.64 + j * 0.4, 0.15 * (1 - j)])
    const radius = 1.37 - j * 0.08,
      y = -0.19 + j * 0.25
    const sheet = shell(
      c,
      group,
      'V-groove-shield',
      [
        [0.19, 0, 0],
        [radius, 0.065 + j * 0.037, 0],
        [radius, 0.085 + j * 0.037, 0],
        [0.19, 0.02, 0],
      ],
      [0, y, 0],
      j === 2 ? '#566369' : silver,
      true,
    )
    sheet.rotation.z = 0.055 + j * 0.038
  }
  const baffle = part(c, 'baffle', [-0.8, 0.75, -0.5])
  const at = (a: number, rad: number, h: number): Point3 => [
    rad * Math.cos(a),
    h,
    rad * Math.sin(a),
  ]
  // The cut-away lip is low at the instrument's clear viewing side.
  for (let i = 0; i < 64; i++) {
    const a = (tau * i) / 64,
      b = (tau * (i + 1)) / 64
    const h = (t: number) => 1.25 - 0.78 * Math.sin(t)
    c.face(
      baffle,
      [at(a, 1.18, 0.31), at(b, 1.18, 0.31), at(b, 1.29, h(b)), at(a, 1.29, h(a))],
      i % 8 < 4 ? '#293237' : '#333c40',
      true,
    )
    c.detailRod(baffle, at(a, 1.29, h(a)), at(b, 1.29, h(b)), 0.012, '#647478', true)
  }
  const optics = part(c, 'reflectors', [0.7, 0.9, 0.1])
  const primary = paraboloid(
    c,
    optics,
    'offset-primary',
    [-0.12, 1.13, -0.26],
    [0.09, 0.46, 0.884],
    0.68,
    0.11,
    '#a4a4a3',
  )
  primary.scale.x = 1.9 / 1.5
  const secondary = paraboloid(
    c,
    optics,
    'offset-secondary',
    [0.02, 0.64, 0.49],
    [-0.05, 0.68, -0.73],
    0.68 / 1.5,
    0.056,
    ivory,
  )
  secondary.scale.x = 1.1
  for (const side of [-1, 1])
    c.detailRod(optics, [side * 0.6, 0.34, -0.2], [side * 0.47, 1.13, -0.32], 0.036, bronze)
  const focal = part(c, 'focal-plane', [0.3, 0.6, 1.2])
  c.cylinder(focal, 0.29, 0.18, [-0.03, 0.58, -0.02], bronze, 0.28)
  c.cylinder(focal, 0.13, 0.12, [-0.03, 0.71, -0.02], '#536477', 0.12).name = 'HFI-inner-stage'
  for (let i = 0; i < 11; i++) {
    const a = (tau * i) / 11,
      x = -0.03 + 0.218 * Math.cos(a),
      z = -0.02 + 0.218 * Math.sin(a)
    c.cylinder(focal, 0.037, 0.13, [x, 0.74, z], foil, 0.053).name = 'LFI-feed-horn'
    disk(c, focal, 'waveguide-mouth', [x, 0.811, z], [0, 1, 0], 0.039, black, false)
  }
}

function herschel(c: Context) {
  const bus = part(c, 'bus', [0.65, -1, 0.1])
  c.mesh(bus, new THREE.CylinderGeometry(0.9, 0.92, 0.5, 8), bronze, [0, -1.48, 0], true)
  const tank = part(c, 'cryostat', [0.9, -0.4, 0.45])
  shell(
    c,
    tank,
    'vacuum-vessel',
    [
      [0.48, -1.23, 0],
      [0.73, -1.07, 0],
      [0.74, -0.13, 0],
      [0.64, 0.07, 0],
      [0.32, 0.12, 0],
    ],
    [0, 0, 0],
    '#bac0ae',
    true,
  )
  for (const y of [-0.98, -0.16]) circle(c, tank, 0.738, y, 0, 0.022, ivory)
  const helium = part(c, 'helium-tank', [-0.9, -0.45, 0.4])
  const liquid = c.sphere(helium, 0.58, [0, -0.58, 0], '#778f9c')
  liquid.scale.y = 0.91
  liquid.name = 'helium-reservoir-schematic'
  const primary = part(c, 'primary', [0, 0.65, 0.5])
  const radius = 1.05
  // The 12 SiC petals were brazed together before coating. Rear seams only.
  paraboloid(c, primary, 'Herschel-M1', [0, 0.31, 0], [0, 1, 0], radius, 0.242, '#aabcc0', 0.066)
  for (let i = 0; i < 12; i++) {
    const a = (tau * i) / 12
    const backPoint = (r: number): Point3 => [
      r * Math.cos(a),
      0.269 + 0.242 * (r / radius) ** 2,
      r * Math.sin(a),
    ]
    for (const [i, r] of [0.18, 0.46, 0.74].entries()) {
      c.detailRod(primary, backPoint(r), backPoint(r + 0.28), 0.016, '#737f7d', true).name =
        i === 0 ? 'M1-rear-petal-rib' : 'M1-rear-petal-rib-segment'
    }
  }
  const second = part(c, 'secondary', [0, 1.15, 0])
  for (let j = 0; j < 3; j++) {
    const a = (tau * j) / 3 + 0.22
    c.detailRod(
      second,
      [0.96 * Math.cos(a), 0.53, 0.96 * Math.sin(a)],
      [0.081 * Math.cos(a), 1.53, 0.081 * Math.sin(a)],
      0.034,
      '#727b81',
      true,
    ).name = 'secondary-tripod-leg'
  }
  disk(c, second, 'Herschel-M2', [0, 1.52, 0], [0, -1, 0], 0.0924, optic)
  const shade = part(c, 'sunshade', [0, 0.3, -1.25])
  const levels = [
    [-1.72, 0.72, -0.89],
    [-1.29, 0.96, -1.02],
    [0.15, 1.06, -1.06],
    [0.83, 1.13, -0.98],
    [1.48, 0.81, -0.91],
    [1.79, 0.35, -0.86],
  ] as const
  for (let j = 0; j < levels.length - 1; j++) {
    const [y, w, z] = levels[j],
      [yb, wb, zb] = levels[j + 1]
    c.face(
      shade,
      [
        [-w, y, z],
        [w, y, z],
        [wb, yb, zb],
        [-wb, yb, zb],
      ],
      '#c2af7c',
      true,
    ).name = 'fixed-sunshield'
    for (let k = 0; k < 5; k++) {
      const u = k / 5,
        v = (k + 1) / 5
      c.face(
        shade,
        [
          [-w + 2 * w * u + 0.008, y + 0.012, z - 0.016],
          [-w + 2 * w * v - 0.008, y + 0.012, z - 0.016],
          [-wb + 2 * wb * v - 0.008, yb - 0.012, zb - 0.016],
          [-wb + 2 * wb * u + 0.008, yb - 0.012, zb - 0.016],
        ],
        k % 2 ? '#304d6b' : '#233950',
        true,
      )
    }
  }
  const fpu = part(c, 'instruments', [-0.9, 0.25, 0.6])
  c.cylinder(fpu, 0.51, 0.05, [0, -0.03, 0], silver, 0.51)
  for (const [i, name] of ['PACS', 'SPIRE', 'HIFI'].entries()) {
    const a = (tau * i) / 3
    c.box(
      fpu,
      [0.24, 0.16, 0.2],
      [0.27 * Math.cos(a), 0.07, 0.27 * Math.sin(a)],
      i % 2 ? '#aa9679' : '#78909b',
    ).name = name + '-focal-unit'
  }
}

const builders: Record<string, (c: Context) => void> = {
  huygens: buildHuygens,
  'mars-express': buildMarsExpress,
  'venus-express': buildVenusExpress,
  gaia: buildGaia,
  planck,
  herschel,
}
export function buildEuropeanScience(c: Context) {
  const build = builders[c.vehicle.id]
  if (!build) return false
  build(c)
  return true
}
