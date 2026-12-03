import * as THREE from 'three'
import type { ModelBuilderContext, Point3 } from './modelTypes'
import { rectangularPanel } from './scienceFlightModels'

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

function downlink(
  c: Context,
  group: Group,
  name: string,
  center: Point3,
  direction: Point3,
  radius: number,
) {
  const dish = paraboloid(c, group, name, center, direction, radius, radius * 0.25, ivory)
  const world = (p: Point3): Point3 =>
    new THREE.Vector3(...p).applyQuaternion(dish.quaternion).add(dish.position).toArray() as Point3
  for (let i = 0; i < 3; i++) {
    const a = (tau * i) / 3
    c.detailRod(
      group,
      world([radius * 0.82 * Math.cos(a), radius * 0.17, radius * 0.82 * Math.sin(a)]),
      world([0, radius * 0.49, 0]),
      radius * 0.015,
      silver,
      true,
    )
  }
  c.sphere(group, radius * 0.067, world([0, radius * 0.5, 0]), foil, true)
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

function huygens(c: Context) {
  const front = part(c, 'front-shield', [-0.25, -1.5, 0.12])
  // 1.4 display units per metre on the two published diameters.
  shell(
    c,
    front,
    'entry-front-shield',
    [
      [0, -0.94, 0],
      [0.43, -0.91, 0],
      [1.8, -0.5, 0],
      [1.89, -0.41, 0],
      [1.88, -0.32, 0],
      [1.77, -0.31, 0],
    ],
    [0, 0, 0],
    '#8e5b3a',
  )
  circle(c, front, 1.855, -0.32, 0, 0.026, '#c69e60')
  const back = part(c, 'back-cover', [0.25, 1.5, -0.1])
  shell(
    c,
    back,
    'entry-back-cover',
    [
      [1.88, -0.335, 0],
      [1.84, -0.26, 0],
      [0.96, 0.47, 0],
      [0.73, 0.52, 0],
      [0.2, 0.52, 0],
      [0.2, 0.48, 0],
    ],
    [0, 0, 0],
    '#c7a466',
  )
  disk(c, back, 'rear-cover-parachute-membrane', [0, 0.526, 0], [0, 1, 0], 0.202, '#c3b99d')
  circle(c, back, 0.209, 0.532, 0, 0.012, '#86734c')
  // Narrow triangulated folds catch light as the viewer turns the gold MLI blanket.
  // Their arrangement is illustrative; the two measured component diameters remain fixed.
  const foilSurface: number[] = []
  const foldedPoint = (column: number, band: number): Point3 => {
    const t = band / 8,
      a = (tau * (column % 72)) / 72
    const r = 0.96 + (1.84 - 0.96) * t
    const fold =
      (0.012 + 0.008 * Math.sin(a * 17 + t * 19) + 0.006 * Math.cos(a * 11 - t * 28)) *
      Math.sin(Math.PI * t)
    return [(r + fold) * Math.cos(a), 0.471 - 0.73 * t + fold, (r + fold) * Math.sin(a)]
  }
  for (let band = 0; band < 8; band++)
    for (let col = 0; col < 72; col++) {
      const a = foldedPoint(col, band),
        b = foldedPoint(col + 1, band)
      const d = foldedPoint(col, band + 1),
        e = foldedPoint(col + 1, band + 1)
      foilSurface.push(...a, ...b, ...d, ...b, ...e, ...d)
    }
  const blanketGeometry = new THREE.BufferGeometry()
  blanketGeometry.setAttribute('position', new THREE.Float32BufferAttribute(foilSurface, 3))
  blanketGeometry.computeVertexNormals()
  const blanket = c.mesh(back, blanketGeometry, '#b79956', [0, 0, 0], true)
  blanket.name = 'folded-thermal-blanket'
  const foilMaterial = blanket.material as THREE.MeshStandardMaterial
  foilMaterial.metalness = 0.55
  foilMaterial.roughness = 0.39
  for (let j = 0; j < 12; j++) {
    const a = (tau * j) / 12
    c.detailRod(
      back,
      [0.97 * Math.cos(a), 0.469, 0.97 * Math.sin(a)],
      [1.832 * Math.cos(a), -0.253, 1.832 * Math.sin(a)],
      0.009,
      '#a48752',
      true,
    )
  }
  const module = part(c, 'descent-module', [-1, -0.15, 0])
  shell(
    c,
    module,
    'fore-dome',
    [
      [0, -0.68, 0],
      [0.46, -0.635, 0],
      [0.78, -0.49, 0],
      [0.91, -0.33, 0],
      [0.91, -0.19, 0],
    ],
    [0, 0, 0],
    '#bbbcb2',
    false,
  )
  shell(
    c,
    module,
    'after-cone',
    [
      [0.91, -0.17, 0],
      [0.87, 0.04, 0],
      [0.755, 0.31, 0],
      [0.008, 0.31, 0],
    ],
    [0, 0, 0],
    '#a49275',
    false,
  )
  for (let i = 0; i < 36; i++) {
    const a = (tau * i) / 36
    c.detailRod(
      module,
      [0.905 * Math.cos(a), -0.147, 0.905 * Math.sin(a)],
      [0.765 * Math.cos(a), 0.302, 0.765 * Math.sin(a)],
      0.012,
      '#8f806c',
    )
    const vane = c.box(
      module,
      [0.027, 0.139, 0.092],
      [0.883 * Math.cos(a), -0.302, 0.883 * Math.sin(a)],
      '#a29e88',
      false,
    )
    vane.rotation.set(0, -a, 0.43)
    vane.name = 'descent-spin-vane'
  }
  for (let i = 0; i < 3; i++) {
    const a = (tau * i) / 3 + 0.32
    const anchor = c.mesh(module, new THREE.TorusGeometry(0.046, 0.014, 6, 16), silver, [
      0.66 * Math.cos(a),
      0.24,
      0.66 * Math.sin(a),
    ])
    anchor.rotation.y = -a
    anchor.name = 'descent-bridle-attachment'
  }
  const deck = part(c, 'instrument-deck', [0, 0.9, 0.48])
  c.cylinder(deck, 0.822, 0.043, [0, -0.122, 0], '#b4a47d', 0.822).name = 'experiment-platform'
  circle(c, deck, 0.798, -0.153, 0, 0.018, silver, false)
  for (let i = 0; i < 16; i++) {
    const a = (tau * i) / 16
    c.cylinder(deck, 0.018, 0.014, [0.746 * Math.cos(a), -0.152, 0.746 * Math.sin(a)], dark, 0.018)
  }
  for (let i = 0; i < 5; i++) {
    const a = 1.2 + i * 0.67
    const b = c.box(
      deck,
      [0.24, 0.16, 0.26],
      [0.56 * Math.cos(a), -0.235, 0.56 * Math.sin(a)],
      '#bdbbb1',
    )
    b.rotation.y = -a
    b.name = 'battery-pack'
    const onPack = (u: number, v: number): Point3 => [
      b.position.x + u * Math.cos(a) - v * Math.sin(a),
      -0.319,
      b.position.z + u * Math.sin(a) + v * Math.cos(a),
    ]
    for (const x of [-0.083, -0.028, 0.028, 0.083]) {
      c.detailRod(deck, onPack(x, -0.119), onPack(x, 0.119), 0.008, '#a49b87')
    }
    for (const z of [-0.08, 0.08]) {
      c.detailRod(deck, onPack(-0.119, z), onPack(0.119, z), 0.011, '#72838a')
    }
  }
  const power = c.box(deck, [0.27, 0.14, 0.59], [0.32, -0.224, -0.25], '#5b6e5e')
  power.rotation.y = -0.66
  power.name = 'power-conditioning-and-distribution'
  for (let i = 0; i < 7; i++) {
    const t = i * 0.076 - 0.225
    const strip = c.box(
      deck,
      [0.23, 0.014, 0.014],
      [0.32 - Math.sin(0.66) * t, -0.3, -0.25 + Math.cos(0.66) * t],
      silver,
    )
    strip.rotation.y = -0.66
  }
  const instrument = part(c, 'disr', [1.4, 0.2, 0.4])
  c.box(instrument, [0.2, 0.225, 0.29], [0.77, -0.017, 0.15], '#708377').name = 'DISR-sensor-head'
  for (let i = 0; i < 3; i++)
    disk(
      c,
      instrument,
      'DISR-camera-window',
      [0.874, 0.026 - i * 0.05, 0.09 + i * 0.049],
      [1, 0, 0],
      0.023,
      optic,
      false,
    )
  disk(c, instrument, 'DISR-surface-lamp', [0.878, -0.031, 0.241], [1, 0, 0], 0.037, foil, false)
  const inlets = part(c, 'fore-inlets', [0.5, -1, 0.9])
  for (const [name, x, z] of [
    ['ACP', -0.34, 0.22],
    ['GCMS', 0.17, -0.26],
    ['SSP', 0.3, 0.24],
  ] as const) {
    c.cylinder(inlets, 0.086, 0.33, [x, -0.493, z], dark, 0.093).name = name + '-inlet-body'
    disk(c, inlets, name + '-opening', [x, -0.65, z], [0, -1, 0], 0.07, black, false)
  }
  const relay = part(c, 'relay', [0.7, 0.95, -0.45])
  for (const x of [-0.29, 0.29]) {
    c.cylinder(relay, 0.133, 0.027, [x, 0.306, -0.06], bronze, 0.136).name = 'relay-antenna-base'
    c.cylinder(relay, 0.058, 0.142, [x, 0.385, -0.06], dark, 0.057)
    c.mesh(relay, new THREE.SphereGeometry(0.057, 16, 8, 0, tau, 0, Math.PI / 2), dark, [
      x,
      0.456,
      -0.06,
    ]).scale.set(1, 0.36, 1)
  }
}

function express(c: Context, venus: boolean) {
  // Each model uses one internal scale for the measured bus, booms, dishes and array spans.
  const k = venus ? 0.55 : 0.24
  const pt = (x: number, y: number, z: number): Point3 => [k * x, k * y, k * z]
  const bus = part(c, 'bus', [-1, -0.7, 0.5])
  c.box(bus, pt(1.5, 1.4, 1.8), [0, 0, 0], venus ? foil : '#4f555d', true).name = 'express-bus'
  for (const side of [-1, 1]) {
    c.box(bus, pt(1.39, 0.033, 1.7), pt(0, side * 0.71, 0), venus ? '#dec58c' : '#999c97', true)
    for (const x of [-0.66, 0.66])
      c.detailRod(bus, pt(x, -0.7, side * 0.89), pt(x, 0.7, side * 0.89), k * 0.02, silver, true)
  }
  const wings = part(c, 'solar', [1, -0.3, 0.7])
  const half = venus ? 4 : 6,
    length = venus ? 2.08 : 3.76,
    width = venus ? 1.37 : 1.46
  for (const side of [-1, 1]) {
    c.detailRod(
      wings,
      pt(side * 0.72, 0, 0),
      pt(side * (half - length), 0, 0),
      k * 0.067,
      silver,
      true,
    )
    rectangularPanel(
      c,
      wings,
      k * side * (half - length / 2),
      0,
      0,
      k * length,
      k * width,
      0,
      venus ? 'venus-wing' : 'mars-wing',
    )
    if (venus)
      for (let i = 1; i <= 5; i++) {
        c.box(
          wings,
          pt(0.03, 0.012, width * 0.98),
          pt(side * (half - length + (i * length) / 6), 0.055, 0),
          ivory,
          true,
        ).name = 'heat-rejection-strip'
      }
  }
  const hga = part(c, venus ? 'hga-1' : 'hga', [0, 0.2, 1])
  downlink(c, hga, 'main-dish', pt(0, 0.12, 0.96), [0, 0, 1], k * (venus ? 0.65 : 0.8))
  if (venus) {
    const aux = part(c, 'hga-2', [-1, 0.25, 0])
    downlink(c, aux, 'secondary-dish', pt(-0.78, 0.27, 0.47), [-1, 0, 0], k * 0.15)
    const radiators = part(c, 'radiators', [0.2, 1, -0.4])
    for (let i = 0; i < 3; i++)
      c.box(
        radiators,
        pt(0.28, 0.016, 0.83),
        pt(i * 0.34 - 0.42, 0.73, -0.28),
        i % 2 ? '#c5d1d3' : '#859fa9',
        true,
      ).name = 'thermal-panel'
    const vmc = part(c, 'vmc', [0.6, 0.8, 0.4])
    c.box(vmc, pt(0.28, 0.36, 0.28), pt(0.4, 0.63, 0.29), dark).name = 'VMC-housing'
    for (const x of [-0.06, 0.06])
      for (const z of [-0.06, 0.06])
        disk(
          c,
          vmc,
          'VMC-channel',
          pt(0.4 + x, 0.815, 0.29 + z),
          [0, 1, 0],
          k * 0.042,
          optic,
          false,
        )
    c.box(vmc, pt(0.16, 0.019, 0.16), pt(0.4, 0.53, 0.29), '#ac6c43').name = 'VMC-shared-CCD'
    const v = part(c, 'virtis', [-0.7, 1, 0.4])
    c.box(v, pt(0.44, 0.34, 0.48), pt(-0.3, 0.55, 0.28), bronze).name = 'VIRTIS-optics'
    for (const [x, w] of [
      [-0.41, 0.085],
      [-0.2, 0.055],
    ])
      disk(c, v, 'VIRTIS-channel', pt(x, 0.741, 0.28), [0, 1, 0], k * w, black, false)
  } else {
    const pair = part(c, 'marsis-dipole', [0, 0.15, 1.55])
    for (const sign of [-1, 1]) {
      c.detailRod(
        pair,
        pt(0.77, -0.39, sign * 0.32),
        pt(0.77, -0.39, sign * 20.32),
        0.014,
        '#c49f68',
        true,
      ).name = 'MARSIS-20m-arm'
      c.box(pair, pt(0.22, 0.31, 0.3), pt(0.77, -0.4, sign * 0.28), bronze, true)
    }
    // The monopole points away from the planet, opposite the HRSC viewing axis.
    const mono = part(c, 'marsis-monopole', [0.5, -1.0, -0.4])
    c.detailRod(mono, pt(0.8, -0.47, 0), pt(0.8, -7.47, 0), 0.012, '#b7b2a4', true).name =
      'MARSIS-7m-arm'
    const camera = part(c, 'hrsc', [-0.7, 1, 0.35])
    c.box(camera, pt(0.58, 0.56, 0.82), pt(-0.29, 0.46, -0.15), '#a29b80').name = 'HRSC-camera'
    disk(c, camera, 'HRSC-aperture', pt(-0.29, 0.765, -0.15), [0, 1, 0], k * 0.18, optic, false)
    for (let i = 0; i < 9; i++)
      c.box(
        camera,
        pt(0.34, 0.009, 0.016),
        pt(-0.29, 0.423, -0.35 + i * 0.05),
        i < 5 ? '#718b98' : '#919a6c',
      ).name = 'HRSC-line-detector'
  }
}

function gaia(c: Context) {
  const sun = part(c, 'sunshield', [0, -1.25, 0.2])
  const r = 2.5,
    inner = 0.88
  for (let j = 0; j < 12; j++) {
    const a = (tau * j) / 12,
      b = (tau * (j + 1)) / 12,
      mid = (a + b) / 2
    const at = (a: number, r: number, y: number): Point3 => [r * Math.cos(a), y, r * Math.sin(a)]
    c.face(
      sun,
      [at(a, inner, -0.49), at(b, inner, -0.49), at(b, r, -0.585), at(a, r, -0.585)],
      j % 2 ? '#c7c8b7' : '#e0e0ce',
      true,
    ).name = 'sunshield-frame'
    c.detailRod(sun, at(a, inner, -0.475), at(a, r, -0.57), 0.014, '#a99e81', true)
    c.detailRod(sun, at(mid, r * 0.66, -0.54), at(b, r, -0.564), 0.01, '#b6af97', true)
    if (j % 2 === 0) {
      const face = c.face(
        sun,
        [
          at(mid - 0.1, 1.28, -0.535),
          at(mid + 0.1, 1.28, -0.535),
          at(mid + 0.1, 2.13, -0.598),
          at(mid - 0.1, 2.13, -0.598),
        ],
        '#294671',
        true,
      )
      face.name = 'deployed-photovoltaic-panel'
    }
  }
  const bus = part(c, 'bus', [0.8, -0.6, -0.5])
  c.mesh(bus, new THREE.CylinderGeometry(0.85, 0.65, 0.58, 8), '#4a4940', [0, -0.22, 0], true)
  disk(c, bus, 'phased-array-antenna', [0, -0.54, 0], [0, -1, 0], 0.23, '#7a8791')
  const tent = part(c, 'thermal-tent', [0.6, 0.85, -0.35])
  const angles = [0, THREE.MathUtils.degToRad(106.5)]
  for (let i = 0; i < 72; i++) {
    const a = (tau * i) / 72,
      b = (tau * (i + 1)) / 72,
      m = (a + b) / 2
    const at = (angle: number, r: number, y: number): Point3 => [
      r * Math.cos(angle),
      y,
      r * Math.sin(angle),
    ]
    const gap = angles.some(
      (axis) => Math.abs(Math.atan2(Math.sin(m - axis), Math.cos(m - axis))) < 0.31,
    )
    const swatch = i % 9 < 4 ? '#514e42' : '#47473f'
    for (const [low, high] of gap
      ? [
          [0.07, 0.46],
          [0.99, 1.22],
        ]
      : [[0.07, 1.22]]) {
      c.face(
        tent,
        [at(a, 1.01, low), at(b, 1.01, low), at(b, 1.01, high), at(a, 1.01, high)],
        swatch,
        true,
      )
    }
    c.face(
      tent,
      [at(a, 1.01, 1.22), at(b, 1.01, 1.22), at(b, 0.76, 1.39), at(a, 0.76, 1.39)],
      '#8b887a',
      true,
    )
  }
  c.cylinder(tent, 0.76, 0.022, [0, 1.389, 0], '#8c8f84', 0.76, true)
  const bench = part(c, 'optical-bench', [-0.65, 0.3, -0.7])
  for (let j = 0; j < 6; j++) {
    const a = (tau * j) / 6
    const next = a + tau / 6
    c.detailRod(
      bench,
      [0.69 * Math.cos(a), 0.19, 0.69 * Math.sin(a)],
      [0.69 * Math.cos(next), 0.19, 0.69 * Math.sin(next)],
      0.075,
      '#747e86',
    ).name = 'SiC-hexagonal-bench'
    c.detailRod(
      bench,
      [0.69 * Math.cos(a), 0.18, 0.69 * Math.sin(a)],
      [0.54 * Math.cos(a + 0.35), 0.65, 0.54 * Math.sin(a + 0.35)],
      0.033,
      silver,
    )
  }
  const eyes = part(c, 'telescopes', [0.85, 0.58, 0.5])
  for (const a of angles) {
    const mirror = c.box(
      eyes,
      [0.071, 0.36, 0.7],
      [0.0 + 0.63 * Math.cos(a), 0.72, 0.63 * Math.sin(a)],
      '#7796a9',
    )
    mirror.rotation.y = -a
    mirror.name = 'Gaia-field-axis'
    const support = c.box(
      eyes,
      [0.12, 0.405, 0.75],
      [0.555 * Math.cos(a), 0.72, 0.555 * Math.sin(a)],
      dark,
    )
    support.rotation.y = -a
  }
  const focal = part(c, 'focal-plane', [-1, 0.75, 0.32])
  c.box(focal, [0.065, 0.62, 0.9], [-0.45, 0.6, -0.27], bronze)
  const cc = (row: number, col: number, name: string, tone: string) => {
    const mesh = c.box(
      focal,
      [0.018, 0.061, 0.038],
      [-0.402, 0.39 + row * 0.07, -0.65 + 0.044 * col],
      tone,
    )
    mesh.name = 'CCD-' + name
  }
  for (let row = 0; row < 7; row++) {
    for (let col = 1; col < 14; col++) {
      if (col === 11 && row === 3) continue // The AF9 position in this row is a wavefront sensor.
      cc(
        row,
        col,
        col < 3 ? 'SM' : col < 12 ? 'AF' : col === 12 ? 'BP' : 'RP',
        col < 3 ? '#74a2a3' : col < 12 ? '#7291ac' : col === 12 ? '#738daa' : '#98796d',
      )
    }
    if (row < 4) for (let col = 14; col < 17; col++) cc(row, col, 'RVS', '#846879')
  }
  cc(3, 11, 'WFS', '#b0a37a')
  cc(2, 0, 'WFS', '#b0a37a')
  cc(1, 0, 'BAM', '#b2bad0')
  cc(0, 0, 'BAM', '#b2bad0')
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
  huygens,
  'mars-express': (c) => express(c, false),
  'venus-express': (c) => express(c, true),
  gaia,
  planck,
  herschel,
}
export function buildEuropeanScience(c: Context) {
  const build = builders[c.vehicle.id]
  if (!build) return false
  build(c)
  return true
}
