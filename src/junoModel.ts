import * as T from 'three'
import metadata from '../research/juno-geometry-v26.json'
import { OuterProbe, sides, tau } from './outerProbeParts'
import {
  type Pt,
  X,
  Y,
  Z,
  vec,
  neg,
  off,
  unit,
  alloy,
  silver,
  white,
  bronze,
  foil,
  black,
  carbon,
} from './esaProbeParts'
import type { ModelBuilderContext } from './modelTypes'

/** JUNO_SPACECRAFT in metres, origin on the separation ring. The final
 * display mapping is 0.33 (x,z,-y). See docs/JUNO_MODEL_V26.md for which
 * quantities are structural estimates, static alignments and nominal axes. */
const rad = Math.PI / 180
const direction = (key: number): Pt =>
  unit((metadata.direction as Record<string, number[]>)[key])
const location = (key: number): Pt =>
  vec((metadata.metres as Record<string, number[]>)[key]).toArray()
const faceR = 1.75 * Math.cos(Math.PI / 6)
const warm = '#cca053',
  earth = '#865d36',
  dark = '#27303a',
  grey = '#959fa4',
  mirror = '#7ca9c0'
const light = '#d6dad9',
  gold = '#ecc66b',
  cool = '#385a6b'
const solarZ = location(61011)[2],
  plane = location(61040)[2]
const az = (a: number, r: number, t = 0, z = 0): Pt => [
  r * Math.cos(a) - t * Math.sin(a),
  r * Math.sin(a) + t * Math.cos(a),
  z,
]
const display = (v: Pt): Pt => [v[0], v[2], -v[1]]
function interior(m: T.Mesh) {
  m.userData.layer = 'internal'
  if (!Array.isArray(m.material)) m.material.userData.external = false
}

class Juno extends OuterProbe {
  readonly sections: T.Group[] = []
  assembly(id: string, direction: Pt) {
    const g = this.c.group(id, vec(display(direction)))
    this.sections.push(g)
    return g
  }
  finish() {
    for (const g of this.sections) {
      g.rotation.x = -Math.PI / 2
      for (const m of g.children) {
        m.position.multiplyScalar(0.33)
        m.scale.multiplyScalar(0.33)
      }
    }
  }
  slab(
    g: T.Group,
    name: string,
    a: number,
    r: number,
    t: number,
    z: number,
    size: Pt,
    color: string,
    outer = true,
  ) {
    const m = this.box(g, name, az(a, r, t, z), size, color, outer)
    m.rotation.z = a
    return m
  }
  port(g: T.Group, name: string, base: Pt, d: Pt, r: number, length: number, color: string) {
    const pt = (u: number) => off(base, d, u * length)
    this.profile(
      g,
      name + '-shade',
      base,
      d,
      [
        [r * 0.74, 0],
        [r, 0.92 * length],
        [r, length],
        [r * 0.86, length],
        [r * 0.72, 0.39 * length],
      ],
      color,
      16,
    )
    this.axis(g, name + '-pupil', pt(0.41), d, r * 0.75, 0.006, black)
    this.axis(g, name + '-window', pt(0.436), d, r * 0.53, 0.007, mirror)
    this.ring(g, name + '-lip', pt(1), d, r * 0.934, 0.004, bronze)
  }
}

// Two layers of restrained thermal blankets, fixed at the perimeter.
// The crease pattern and local clamps are schematic, not a thermal model.
function insulation(p: Juno, body: T.Group, a: number, i: number) {
  const xyz: number[] = [],
    fasteners: [Pt, Pt][] = [],
    binding: [Pt, Pt][] = []
  const at = (t: number, z: number, dr = 0) => az(a, faceR + 0.006 + dr, t, z)
  for (const side of sides) {
    const t0 = side < 0 ? -0.785 : 0.018
    for (const [base, top] of [
      [0.206, 0.632],
      [0.653, 1.816],
    ]) {
      const nx = 6,
        ny = top > 1 ? 11 : 5
      const vertex = (k: number, l: number): Pt => {
        const t = t0 + (k / nx) * 0.768,
          h = base + ((top - base) * l) / ny
        if (k === 0 || k === nx || l === 0 || l === ny) return at(t, h)
        const u = (k + 1) * (l + 2) + i * 9
        return at(
          t + 0.022 * Math.sin(k * 9 + l * 11),
          h + 0.017 * Math.cos(u),
          0.022 + 0.014 * Math.sin(u * 7) + 0.009 * Math.cos(2 * u),
        )
      }
      for (let k = 0; k < nx; k++)
        for (let l = 0; l < ny; l++) {
          const left = vertex(k, l),
            right = vertex(k + 1, l),
            up = vertex(k, l + 1),
            diag = vertex(k + 1, l + 1)
          xyz.push(...left, ...right, ...diag, ...left, ...diag, ...up)
        }
    }
    for (const t of [0.097, 0.405, 0.679]) {
      for (const z of [0.194, 1.832, 0.641])
        fasteners.push([at(t * side - 0.016, z, 0.01), at(t * side + 0.016, z, 0.01)])
    }
    binding.push([at(0.79 * side, 0.206), at(0.79 * side, 1.816)])
  }
  binding.push([at(0, 0.205), at(0, 1.815)])
  for (const z of [0.196, 0.643, 1.826]) binding.push([at(-0.787, z), at(0.787, z)])
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geo.computeVertexNormals()
  p.mesh(body, 'thermal-panels', geo, [0, 0, 0], '#595961')
  p.spars(body, 'blanket-stitched-edge', binding, 0.0125, silver)
  p.spars(body, 'blanket-grommet', fasteners, 0.015, bronze)
  for (const s of sides) {
    const panel = at(0.508 * s, 1.694, 0.049)
    p.slab(
      body,
      'hinge-attachment',
      a,
      faceR + 0.057,
      0.508 * s,
      1.694,
      [0.045, 0.214, 0.223],
      alloy,
    )
    p.slab(
      body,
      'fold-hinge-base',
      a,
      faceR + 0.098,
      0.508 * s,
      1.746,
      [0.036, 0.133, 0.151],
      earth,
    )
    p.rod(body, 'fold-column', off(panel, Z, 0.061), at(0.525 * s, 1.918, 0.07), 0.042, silver)
    p.slab(
      body,
      'release-socket',
      a,
      faceR + 0.074,
      0.523 * s,
      0.386,
      [0.064, 0.197, 0.147],
      silver,
    )
    p.axis(body, 'release-pin', at(0.523 * s, 0.386, 0.115), az(a, 1), 0.05, 0.043, carbon)
  }
  p.cable(
    body,
    'harness-trunk',
    [
      at(-0.015, 0.308, 0.063),
      at(-0.055, 0.628, 0.047),
      at(-0.07, 1.034, 0.054),
      at(0.014, 1.34, 0.081),
      at(0.148, 1.646, 0.053),
      at(0.197, 1.98, 0.056),
    ],
    0.023,
    warm,
  )
}

function bus(p: Juno) {
  const body = p.assembly('body', [-0.5, 0.4, -1.1])
  for (const z of [0.115, 1.921]) {
    p.axis(body, 'hex-deck', [0, 0, z], Z, 1.75, 0.073, light, 1.75, true, 6)
    p.axis(body, 'edge-closeout', [0, 0, z + 0.022], Z, 1.755, 0.014, alloy, 1.755, true, 6)
  }
  p.axis(body, 'centre-cylinder', [0, 0, 0.99], Z, 0.405, 1.72, earth, 0.405, false, 24)
  p.profile(
    body,
    'launch-ring',
    [0, 0, 0],
    Z,
    [
      [0.592, 0.116],
      [0.61, 0.019],
      [0.654, 0.018],
      [0.654, 0],
      [0.578, 0],
      [0.56, 0.095],
    ],
    alloy,
    48,
  )
  for (let i = 0; i < 6; i++) {
    const a = (i * tau) / 6
    p.slab(
      body,
      'hex-blanket',
      a,
      faceR - 0.02,
      0,
      1.016,
      [0.034, 1.735, 1.734],
      i % 2 ? '#44474a' : '#555553',
    )
    p.slab(body, 'corner-post', a, faceR - 0.033, 0.848, 1.016, [0.064, 0.055, 1.744], silver)
    const scarf = i % 2 === 0
    if (scarf) insulation(p, body, a, i)
    const r = 0.92
    p.slab(body, 'web', a + tau / 12, r, 0, 1, [1.14, 0.014, 1.72], alloy, false)
    p.axis(body, 'ring-bolt', az(a, 0.633, 0, -0.006), Z, 0.012, 0.024, white)
    p.slab(body, 'aft-cover-strip', a, 1.07, 0, 0.073, [0.72, 0.018, 0.02], bronze)
    p.slab(
      body,
      'forward-blanket',
      a,
      1.167,
      0,
      1.964,
      [0.58, 0.983, 0.017],
      i % 2 ? grey : alloy,
    )
    p.slab(
      body,
      'aft-insulation',
      a,
      1.04,
      0,
      0.064,
      [0.844, 1.011, 0.016],
      i % 2 ? grey : dark,
    )
    p.tiles(
      body,
      'aft-foil-segments',
      az(a, 1.043, 0, 0.055),
      0.791,
      0.919,
      4,
      1,
      0.95,
      0.98,
      i % 2 ? '#a48f66' : '#424749',
    ).rotation.z = a
    p.rod(
      body,
      'deck-power-cable',
      az(a, 0.701, 0, 1.989),
      az(a, 1.44, -0.264, 1.99),
      0.016,
      bronze,
    )
  }
  const tanks = p.assembly('tanks', [-0.52, -1.22, -0.17])
  for (let k = 0; k < 6; k++) {
    const a = (k * tau) / 6,
      nOx = k % 3 === 0
    const ctr = az(a, 1.019, 0, 1.043)
    p.ball(
      tanks,
      nOx ? 'oxidizer-sphere' : 'fuel-sphere',
      ctr,
      0.458,
      nOx ? '#987644' : '#859eac',
      false,
    )
    interior(p.ring(tanks, 'tank-weld', ctr, Z, 0.458, 0.009, silver))
    for (const s of sides) {
      p.axis(tanks, 'tank-boss', off(ctr, Z, 0.46 * s), Z, 0.092, 0.064, alloy, 0.092, false)
      p.axis(tanks, 'tank-pole', off(ctr, Z, 0.612 * s), Z, 0.046, 0.253, silver, 0.046, false)
    }
    interior(
      p.cable(
        tanks,
        'tank-feed',
        [off(ctr, Z, -0.49), az(a, 0.945, 0.142, 0.29), az(a, 0.43, 0.12, 0.27)],
        0.016,
        bronze,
      ),
    )
  }
  for (const sign of sides) {
    const ctr: Pt = [0.645 * sign, sign * 0.399, 1.689]
    p.axis(tanks, 'helium-bottle', ctr, X, 0.158, 0.378, carbon, 0.158, false)
    for (const s of sides)
      p.ball(tanks, 'bottle-dome', off(ctr, X, 0.189 * s), 0.158, grey, false)
  }
  const vault = p.assembly('vault', [0, 1.3, 0.72])
  const low = 1.96,
    high = 2.84
  for (const h of [low, high]) {
    p.box(vault, 'vault-plate', [0, 0, h], [1.065, 1.065, 0.01], light)
    p.box(vault, 'vault-edge', [0, 0, h + 0.014], [1.083, 1.083, 0.018], alloy)
  }
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    p.slab(vault, 'vault-wall', a, 0.525, 0, 2.404, [0.01, 1.034, 0.854], i % 2 ? grey : silver)
    const frame = new T.Matrix4().makeBasis(vec(az(a + Math.PI / 2, 1)), vec(Z), vec(az(a, 1)))
    p.tiles(
      vault,
      'vault-closeout',
      az(a, 0.532, 0, 2.493),
      0.918,
      0.461,
      3,
      2,
      0.948,
      0.935,
      i % 2 ? '#b6bdc1' : '#a0a9ae',
    ).quaternion.setFromRotationMatrix(frame)
    const clips: [Pt, Pt][] = []
    for (const z of [2.316, 2.488, 2.671]) {
      for (const t of [-0.389, -0.088, 0.088, 0.389])
        clips.push([az(a, 0.543, t - 0.009, z), az(a, 0.543, t + 0.009, z)])
    }
    p.spars(vault, 'vault-fasteners', clips, 0.011, carbon)
    for (const s of sides)
      p.cable(
        vault,
        'vault-cable',
        [
          az(a, 0.579, 0.24 * s, 2.135),
          az(a, 0.646, 0.29 * s, 2.096),
          az(a, 0.71, 0.32 * s, 2.013),
          az(a, 0.887, 0.35 * s, 1.981),
        ],
        0.022,
        s > 0 ? earth : carbon,
      )
    for (const z of [2.023, 2.786])
      p.slab(vault, 'vault-angle', a, 0.539, 0, z, [0.019, 1.053, 0.026], white)
    for (const s of sides)
      p.slab(vault, 'vault-guide', a, 0.535, 0.491 * s, 2.404, [0.014, 0.03, 0.804], alloy)
    for (let k = 0; k < 3; k++)
      p.slab(
        vault,
        'vault-socket',
        a,
        0.552,
        -0.256 + k * 0.245,
        2.146,
        [0.049, 0.154, 0.095],
        dark,
      )
  }
  // Schematic electronics cards. The RF boxes are located inside the shield.
  for (let k = 0; k < 5; k++) {
    const v = k * 0.192 - 0.384
    p.box(
      vault,
      k === 2 ? 'electronics-vault' : 'avionics-card',
      [v, 0, 2.385],
      [0.164, 0.87, 0.701],
      k % 2 ? carbon : cool,
      false,
    )
    for (const s of sides)
      p.box(
        vault,
        'equipment-connector',
        [v, s * 0.439, 2.601],
        [0.128, 0.014, 0.077],
        warm,
        false,
      )
  }
}

function wings(p: Juno) {
  const g = p.assembly('solar', [-0.36, 1.21, -0.23])
  // The FK diagrams identify the three arms. The hinge coefficients
  // themselves are identical for all three and do not encode the azimuth.
  for (const [wing, a] of [0, -tau / 3, tau / 3].entries()) {
    const count = wing === 0 ? 3 : 4
    const start = 1.8,
      end = wing === 0 ? 8 : 10.8,
      width = 2.65,
      step = (end - start) / count
    const at = (r: number, t: number, dz = 0) => az(a, r, t, solarZ + dz)
    const hinge = az(a + Math.PI / 2, 1)
    p.axis(g, 'solar-hinge', at(1.664, 0), hinge, 0.084, 1.61, light, 0.084, true, 12)
    for (const s of sides) {
      p.rod(
        g,
        'wing-yoke',
        at(1.477, s * 0.52, -0.15),
        at(start + 0.026, s * 1.09, -0.016),
        0.039,
        silver,
      )
      p.cable(
        g,
        'wing-flex',
        [
          at(1.39, s * 0.58, -0.18),
          at(1.64, s * 0.61, -0.116),
          at(start + 0.028, s * 0.64, -0.028),
        ],
        0.022,
        earth,
      )
    }
    for (let n = 0; n < count; n++) {
      const r = start + step * (n + 0.5),
        length = step - 0.054
      p.slab(g, 'juno-solar-segment', a, r, 0, solarZ, [length, width, 0.044], grey)
      // Geometric traces denote strings, not a count of photovoltaic cells.
      p.tiles(
        g,
        'solar-string-field',
        at(r, 0, 0.023),
        length - 0.07,
        width - 0.07,
        22,
        15,
        0.965,
        0.955,
        n % 2 ? '#1a3353' : '#213b59',
      ).rotation.z = a
      p.tiles(
        g,
        'solar-string-link',
        at(r, 0, 0.024),
        length - 0.07,
        width - 0.076,
        11,
        1,
        0.022,
        1,
        '#8293ac',
      ).rotation.z = a
      p.slab(g, 'bus-tie', a, r, 0, solarZ + 0.025, [length - 0.014, 0.019, 0.005], bronze)
      for (const sign of sides) {
        p.slab(
          g,
          'panel-frame',
          a,
          r,
          (sign * (width - 0.029)) / 2,
          solarZ,
          [length, 0.029, 0.067],
          alloy,
        )
        p.slab(
          g,
          'panel-binding',
          a,
          r + (sign * (length - 0.027)) / 2,
          0,
          solarZ,
          [0.026, width - 0.058, 0.063],
          light,
        )
        p.slab(
          g,
          'panel-aft-rail',
          a,
          r,
          sign * 0.679,
          solarZ - 0.041,
          [length - 0.03, 0.031, 0.039],
          alloy,
        )
        p.axis(
          g,
          'array-fold-joint',
          at(r - step / 2, sign * 1.045),
          hinge,
          0.047,
          0.178,
          bronze,
          0.047,
          true,
          10,
        )
      }
    }
  }
}

function cut(panel: T.Shape, points: [number, number][], round = 0.08) {
  const hole = new T.Path()
  for (let k = 0; k < points.length; k++) {
    const a = points[k],
      b = points[(k + 1) % points.length],
      d = points[(k + 2) % points.length]
    const at = (v: number[]) => {
      const r = round / Math.hypot(v[0] - b[0], v[1] - b[1])
      return new T.Vector2(b[0] + r * (v[0] - b[0]), b[1] + r * (v[1] - b[1]))
    }
    const entry = at(a),
      exit = at(d)
    if (k === 0) hole.moveTo(entry.x, entry.y)
    else hole.lineTo(entry.x, entry.y)
    hole.quadraticCurveTo(b[0], b[1], exit.x, exit.y)
  }
  hole.closePath()
  panel.holes.push(hole)
}

function magnetometer(p: Juno) {
  const boom = p.assembly('mag', [1.92, 0, 0.04])
  const asc = p.assembly('asc', [0.14, 0.45, -1.13])
  const edge: [number, number][] = [
    [8, -1.012],
    [8.98, -0.837],
    [9.31, -0.926],
    [9.61, -0.792],
    [9.78, -0.68],
    [12.13, -0.335],
    [12.18, -0.258],
    [12.18, 0.258],
    [12.13, 0.335],
    [9.78, 0.68],
    [9.61, 0.792],
    [9.31, 0.926],
    [8.98, 0.837],
    [8, 1.012],
  ]
  const shape = new T.Shape(edge.map(([x, y]) => new T.Vector2(x, y)))
  cut(
    shape,
    [
      [8.108, -0.812],
      [8.92, -0.636],
      [9.002, -0.459],
      [9.002, 0.459],
      [8.92, 0.636],
      [8.108, 0.812],
    ],
    0.12,
  )
  cut(
    shape,
    [
      [10.56, -0.388],
      [11.46, -0.236],
      [11.46, 0.236],
      [10.56, 0.388],
    ],
    0.075,
  )
  const small = (x: number, y: number, rx: number, ry: number) => {
    const hole = new T.Path()
    hole.absellipse(x, y, rx, ry, 0, tau, true, 0)
    shape.holes.push(hole)
  }
  for (const k of sides) {
    small(11 + k, 0, 0.126, 0.126)
    for (const s of sides) small(11 + k * 0.717, s * 0.132, 0.091, 0.107)
  }
  const core = new T.ExtrudeGeometry(shape, {
    depth: 0.066,
    steps: 1,
    bevelEnabled: false,
    curveSegments: 10,
  })
  p.mesh(boom, 'MAG-perforated-carrier', core, [0, 0, solarZ - 0.033], silver)
  p.spars(
    boom,
    'MAG-edge-seam',
    edge.map(([x, y], i) => [
      [x, y, solarZ + 0.034],
      [...edge[(i + 1) % edge.length], solarZ + 0.034],
    ]),
    0.014,
    alloy,
  )
  for (const s of sides) {
    p.axis(boom, 'MAG-root-pin', [7.993, s * 0.891, solarZ], Y, 0.044, 0.206, bronze)
    p.axis(boom, 'MAG-stow-latch', [9.31, s * 0.813, solarZ], Z, 0.068, 0.093, alloy)
    p.axis(boom, 'MAG-hold-down', [9.31, s * 0.813, solarZ + 0.047], Z, 0.033, 0.008, black)
    p.cable(
      boom,
      'MAG-harness',
      [
        [8.017, s * 0.926, solarZ + 0.041],
        [9.218, s * 0.695, solarZ + 0.043],
        [10.01, s * 0.558, solarZ + 0.043],
        [11.459, s * 0.336, solarZ + 0.043],
        [11.777, s * 0.258, solarZ + 0.091],
      ],
      0.017,
      earth,
    )
  }
  for (const k of sides) {
    const isIB = k < 0
    const centre = location(isIB ? 61114 : 61124)
    const x = centre[0]
    p.box(boom, 'FGM-' + x + 'm', centre, [0.155, 0.149, 0.154], dark)
    for (let i = 0; i < 3; i++) {
      const ring = p.box(
        boom,
        'FGM-winding',
        centre,
        [i === 0 ? 0.037 : 0.16, i === 1 ? 0.037 : 0.16, i === 2 ? 0.037 : 0.16],
        i === 0 ? warm : bronze,
      )
      ring.scale.multiplyScalar(1 + 0.036 * i)
    }
    const xb = 11 + k * 0.717
    p.box(
      asc,
      'MAG-optical-bench',
      [x - k * 0.14, 0, solarZ + 0.137],
      [0.484, 0.413, 0.041],
      carbon,
    )
    p.box(
      asc,
      'optical-reference-cube',
      [xb + k * 0.12, 0, solarZ + 0.205],
      [0.068, 0.066, 0.086],
      mirror,
    )
    for (const s of sides) {
      p.box(
        asc,
        'MOB-flexure',
        [x - k * 0.027, s * 0.155, solarZ + 0.075],
        [0.086, 0.036, 0.085],
        alloy,
      )
      const id = isIB ? (s < 0 ? 61111 : 61112) : s < 0 ? 61121 : 61122
      const dir = direction(id),
        tag =
          'CHU-' +
          ({ 61111: 'D', 61112: 'C', 61121: 'B', 61122: 'A' } as Record<number, string>)[id]
      const axis: Pt = [xb, s * 0.132, solarZ]
      p.axis(asc, tag + '-camera', off(axis, dir, -0.128), dir, 0.072, 0.174, dark)
      p.axis(asc, tag + '-inner-baffle', axis, dir, 0.062, 0.14, bronze)
      p.port(asc, tag, off(axis, dir, 0.046), dir, 0.108, 0.251, carbon)
      p.ring(asc, 'CHU-weather-seal', off(axis, dir, 0.092), dir, 0.087, 0.013, silver)
    }
  }
}

function telecom(p: Juno) {
  const g = p.assembly('hga', [0, 0.2, 1.45])
  const hga = direction(61040),
    mount: Pt = [0, 0, plane]
  p.dish(g, 'high-gain-reflector', mount, hga, 1.25, '#ecece4')
  p.axis(g, 'X-Ka-feed-housing', [0, 0, 3.017], Z, 0.182, 0.331, grey)
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) * Math.PI) / 2
    p.rod(g, 'reflector-leg', az(a, 0.59, 0, 2.86), az(a, 0.837, 0, 3.306), 0.026, carbon)
    p.rod(g, 'reflector-tie', az(a, 0.59, 0, 2.86), az(a, 0.349, 0, 3.214), 0.016, bronze)
  }
  const b: Pt = [1.42, -0.55, 3.456]
  p.box(g, 'MGA-forward-LGA-platform', b, [0.387, 0.21, 0.043], alloy)
  for (const s of sides)
    p.rod(g, 'MGA-bracket', off(b, Y, s * 0.089), [0.4, s * 0.31, 2.872], 0.023, bronze)
  p.axis(
    g,
    'medium-gain-horn',
    off(off(b, X, 0.086), Z, 0.106),
    direction(61050),
    0.033,
    0.18,
    foil,
    0.085,
  )
  p.axis(g, 'medium-gain-aperture', off(off(b, X, 0.086), Z, 0.198), Z, 0.081, 0.005, black)
  p.axis(
    g,
    'forward-LGA',
    off(off(b, X, -0.108), Z, 0.092),
    direction(61061),
    0.039,
    0.14,
    white,
  )
  p.box(g, 'aft-LGA-bracket', [-1.212, -0.532, 0.013], [0.233, 0.202, 0.113], earth)
  p.axis(g, 'aft-LGA', [-1.212, -0.532, -0.061], direction(61062), 0.062, 0.076, white)
  p.axis(g, 'toroid-feed', [1.18, -0.81, -0.114], Z, 0.045, 0.411, warm)
  p.axis(g, 'toroidal-LGA', [1.18, -0.81, -0.319], Z, 0.097, 0.043, light)
  p.ring(g, 'toroidal-collar', [1.18, -0.81, -0.302], Z, 0.098, 0.014, grey)
}

function propulsion(p: Juno) {
  const g = p.assembly('propulsion', [0, 0.3, -1.35])
  const bell: [number, number][] = [
    [0.078, 0],
    [0.051, 0.069],
    [0.093, 0.166],
    [0.157, 0.271],
    [0.198, 0.362],
    [0.189, 0.362],
    [0.142, 0.266],
    [0.084, 0.165],
    [0.048, 0.077],
  ]
  p.profile(g, 'LEROS-1b', [0, 0, 0.016], neg(Z), bell, dark, 32)
  p.axis(g, 'LEROS-throat', [0, 0, -0.068], Z, 0.048, 0.013, black)
  p.ring(g, 'LEROS-exit-rim', [0, 0, -0.346], Z, 0.195, 0.006, bronze)
  // Opened in this static inspection view. No hinge angle is reconstructed.
  p.profile(
    g,
    'micrometeoroid-skirt',
    [0, 0, 0.014],
    neg(Z),
    [
      [0.314, 0],
      [0.299, 0.361],
      [0.314, 0.377],
      [0.322, 0.377],
      [0.334, 0],
    ],
    silver,
  )
  for (const s of sides) {
    p.axis(g, 'cover-pivot', [s * 0.321, 0, -0.348], Y, 0.032, 0.201, white)
    p.rod(g, 'cover-stay', [s * 0.338, 0, 0.058], [s * 0.335, 0, -0.352], 0.017, carbon)
    const shape = new T.CircleGeometry(0.3, 16, -Math.PI / 2, Math.PI)
    p.mesh(g, 'engine-cover-leaf', shape, [s * 0.321, 0, -0.382], alloy).rotation.y =
      s > 0 ? 0.84 : Math.PI - 0.84
  }
  for (const level of [0, 1]) {
    const z = level ? -0.084 : 2.101
    for (const s of sides) {
      const b: Pt = [0, 1.786 * s, z]
      p.box(g, 'REM-base', b, [0.353, 0.309, 0.227], dark)
      p.box(g, 'REM-thermal-cover', off(b, Y, -s * 0.111), [0.388, 0.235, 0.255], silver)
      p.box(g, 'REM-corner', off(b, Z, level ? 0.157 : -0.157), [0.177, 0.225, 0.109], warm)
      for (const i of s > 0 ? [1, 4, 5] : [2, 3, 6]) {
        const id = 61080 + level * 10 + i,
          d = direction(id)
        const base = off(b, d, i < 5 ? 0.146 : 0.104)
        const profile: [number, number][] = [
          [0.028, 0],
          [0.027, 0.038],
          [0.064, 0.143],
          [0.057, 0.143],
          [0.023, 0.041],
        ]
        p.profile(g, 'REM-nozzle-' + id, base, d, profile, alloy, 12)
        p.axis(g, 'REM-nozzle-bore', off(base, d, 0.045), d, 0.026, 0.008, black)
        p.ring(g, 'REM-bell-seam', off(base, d, 0.139), d, 0.064, 0.005, bronze)
      }
    }
  }
}

function waves(p: Juno) {
  const g = p.assembly('waves', [0.8, 0.5, -1.32])
  const root: Pt = [1.404, 0, 0.006]
  p.box(g, 'dipole-preamp', root, [0.204, 0.205, 0.134], bronze)
  for (const s of sides) {
    const base: Pt = [root[0] + 0.078, s * 0.045, root[2] - 0.115]
    const axis: Pt = [Math.SQRT1_2 / 2, s * Math.sin(Math.PI / 3), -Math.SQRT1_2 / 2]
    p.axis(g, 'dipole-pivot', base, X, 0.055, 0.076, alloy)
    const at = (u: number) => off(base, axis, u * 2.728)
    for (let i = 0; i < 3; i++) {
      // Equal lengths, step-down diameters. Widen both elements equally so
      // that antialiasing does not erase their outer sections at whole-view.
      const r = [0.017, 0.01275, 0.0085][i]
      p.axis(
        g,
        'Waves-element-' + (i + 1),
        at((i + 0.5) / 3),
        axis,
        r,
        2.728 / 3,
        light,
        r,
        true,
        8,
      )
      p.axis(g, 'Waves-ferrule', at(i / 3 + 0.006), axis, r * 1.43, 0.034, bronze)
    }
    p.ball(g, 'Waves-tip', at(1), 0.013, white)
  }
  const coil: Pt = [0.69, -1.212, -0.084]
  p.axis(g, 'Waves-MSC-core', coil, direction(61810), 0.019, 0.15, alloy, 0.019, false)
  p.axis(g, 'Waves-MSC-bobbin', coil, Z, 0.041, 0.185, earth)
  for (const s of sides)
    p.ring(g, 'Waves-MSC-end', off(coil, Z, s * 0.082), Z, 0.041, 0.007, bronze)
  p.box(g, 'MSC-electronics', off(coil, X, -0.121), [0.12, 0.164, 0.184], dark)
}

function microwave(p: Juno) {
  const g = p.assembly('mwr', [0.71, -1.26, 0.07])
  // Antenna characteristics, Janssen et al. The offsets within each mounting face are
  // schematic. A5 and A6 rise above the deck on their own support.
  const plates = [
    [0.6, 1.6, 1.6, 0.131, 0, 1.015],
    [1.25, 0.768, 0.768, 0.098, 0.09, 0.617],
    [2.6, 0.771, 0.673, 0.089, 0.212, 1.409],
    [5.2, 0.386, 0.34, 0.057, -0.43, 1.341],
    [10, 0.201, 0.179, 0.044, -0.32, 2.158],
  ]
  for (let n = 0; n < plates.length; n++) {
    const [freq, w, h, d, t, z] = plates[n]
    const i = n + 1,
      a = (n === 0 ? 60 : -60) * rad
    const front = faceR + d + 0.014
    p.slab(g, 'MWR-A' + i, a, front - d / 2, t, z, [d, w, h], n < 2 ? light : '#aba495')
    const basis = new T.Matrix4().makeBasis(
      vec(az(a + Math.PI / 2, 1)),
      vec(Z),
      vec(direction(61601 + n)),
    )
    const count = i < 3 ? 5 : 8
    const ratio = i < 3 ? 0.815 : 0.61
    const color = i < 3 ? '#355679' : i === 3 ? '#be743f' : '#b79751'
    p.slab(
      g,
      'MWR-carrier-' + freq,
      a,
      front + 0.001,
      t,
      z,
      [0.002, w * 0.964, h * 0.964],
      i < 3 ? '#bda670' : dark,
    )
    const tiles = p.tiles(
      g,
      i < 3 ? 'patch-A' + i : 'slot-A' + i,
      az(a, front + 0.004, t, z),
      w * 0.943,
      h * 0.949,
      count,
      count,
      ratio,
      i < 3 ? ratio : 0.35,
      color,
    )
    tiles.quaternion.setFromRotationMatrix(basis)
    if (i === 1 || i === 2) {
      for (const sign of sides) {
        p.slab(
          g,
          'patch-retainer',
          a,
          front + 0.006,
          t + sign * w * 0.485,
          z,
          [0.016, 0.024, h],
          silver,
        )
        p.slab(
          g,
          'patch-retainer',
          a,
          front + 0.006,
          t,
          z + sign * h * 0.485,
          [0.016, w, 0.024],
          silver,
        )
      }
    }
  }
  const a = -60 * rad
  p.slab(g, 'MWR-A3-A4-bracket', a, faceR + 0.008, 0, 1.434, [0.041, 1.361, 0.769], alloy)
  p.slab(g, 'MWR-forward-bracket', a, faceR - 0.144, -0.096, 2.044, [0.321, 0.774, 0.16], alloy)
  const axis = direction(61606),
    base = az(a, faceR - 0.298, 0.099, 2.205)
  p.axis(g, 'MWR-A6', off(base, axis, 0.17), axis, 0.033, 0.34, bronze, 0.0765)
  p.axis(g, 'A6-throat', off(base, axis, 0.341), axis, 0.068, 0.006, black)
  for (let k = 0; k < 4; k++)
    p.ring(g, 'A6-corrugation', off(base, axis, 0.345), axis, 0.071 - k * 0.011, 0.003, foil)
}

function imager(p: Juno) {
  const g = p.assembly('junocam', [-1.64, -0.37, 0.01])
  const axis = direction(61500)
  const centre: Pt = [-1.679, -0.277, 1.017]
  const at = (u: number) => off(centre, axis, u)
  p.box(g, 'JunoCam-housing', at(-0.087), [0.171, 0.215, 0.221], warm)
  p.box(g, 'JunoCam-mount', at(-0.177), [0.014, 0.242, 0.254], silver)
  p.box(g, 'JunoCam-fascia', at(0.004), [0.014, 0.224, 0.222], alloy)
  const walls: [number, number][] = [
    [0.053, 0.009],
    [0.064, 0.099],
    [0.082, 0.151],
    [0.082, 0.168],
    [0.073, 0.168],
    [0.055, 0.101],
    [0.042, 0.021],
  ]
  p.profile(g, 'JunoCam-baffle', centre, axis, walls, carbon, 24)
  p.axis(g, 'JunoCam-lens', at(0.027), axis, 0.042, 0.008, mirror)
  p.ring(g, 'JunoCam-entrance', at(0.033), axis, 0.039, 0.004, gold)
  p.ring(g, 'JunoCam-lip', at(0.167), axis, 0.076, 0.005, grey)
  for (const u of [0.057, 0.081, 0.105])
    p.ring(g, 'JunoCam-baffle-ring', at(u), axis, 0.06 + (u - 0.074) * 0.126, 0.003, earth)
  for (const s of sides)
    p.axis(g, 'JunoCam-fastener', off(at(0.017), Y, s * 0.092), axis, 0.009, 0.017, bronze)

  // Enlarged diagram inside the housing. Positive detector X and Y are
  // both reversed when tracing through the pupil to the focal plane.
  const c = p.assembly('junocam-ccd', [-0.92, -0.89, 0.197])
  const scale = 12 * 0.0000074
  const col = neg(metadata.cameraX),
    row = neg(metadata.cameraY)
  const q = new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(vec(col), vec(row), vec(axis)),
  )
  const chip = (
    name: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    thick: number,
    color: string,
  ) => {
    const m = p.box(c, name, off(off(at(z), col, x), row, y), [w, h, thick], color, false)
    m.quaternion.copy(q)
  }
  chip('JunoCam-readout', 0, 0, -0.119, 0.187, 0.165, 0.014, carbon)
  chip('sensor-package', 0, 0, -0.106, 0.165, 0.13, 0.012, grey)
  const x = (23 + 803.5 - 814.21) * scale
  chip('detector', x, 0, -0.096, 1608 * scale, 1200 * scale, 0.009, dark)
  const names = ['CH4', 'blue', 'green', 'red']
  const colors = ['#a589b1', '#528ed1', '#68b588', '#d87a62']
  for (const [i, cy] of [315.48, 158.48, 3.48, -151.52].entries()) {
    const y = (63.5 - cy) * scale
    chip('filter-' + names[i], x, y, -0.089, 1608 * scale, 128 * scale, 0.005, colors[i])
    for (const s of sides)
      chip('filter-end', x + s * 0.073, y, -0.089, 0.0027, 128 * scale, 0.005, earth)
  }
  for (const s of sides) {
    const pins = p.tiles(
      c,
      'CCD-interconnect',
      off(at(-0.11), row, s * 0.072),
      0.155,
      0.011,
      26,
      1,
      0.6,
      0.88,
      foil,
      false,
    )
    pins.quaternion.copy(q)
  }
}

function spacecraftInstruments(p: Juno) {
  const o = p.assembly('optics', [-1.34, 0.91, 0.481])
  const base: Pt = [-1.711, 0.554, 1.347]
  p.box(o, 'JIRAM-optical-unit', base, [0.403, 0.398, 0.396], alloy)
  p.box(o, 'JIRAM-cooler', off(base, Z, -0.297), [0.283, 0.25, 0.2], carbon)
  p.port(o, 'JIRAM-I', off(base, X, -0.188), direction(61410), 0.112, 0.239, dark)
  p.axis(
    o,
    'JIRAM-spectrometer',
    off(base, Z, -0.098),
    direction(61420),
    0.048,
    0.212,
    bronze,
    0.048,
    false,
  )
  const u: Pt = [-1.676, 0.241, 0.771]
  p.box(o, 'UVS-frame', u, [0.323, 0.399, 0.279], dark)
  p.port(o, 'UVS-base', off(u, X, -0.159), direction(61700), 0.103, 0.195, alloy)
  const tracker = p.assembly('trackers', [-0.1, 1.28, 0.68])
  for (const s of sides) {
    const b = az(60 * rad, 1.321, s * 0.158, 2.153)
    p.slab(tracker, 'SRU-case', 60 * rad, 1.321, s * 0.158, 2.151, [0.293, 0.297, 0.267], warm)
    p.port(
      tracker,
      'SRU-' + (s > 0 ? 1 : 2),
      off(b, az(60 * rad, 1), 0.123),
      direction(s > 0 ? 61071 : 61072),
      0.108,
      0.288,
      dark,
    )
    const mid: Pt = [-1.548, 0.212 * s, 1.742]
    p.box(tracker, 'spin-Sun-sensor', mid, [0.071, 0.084, 0.115], warm)
    p.axis(
      tracker,
      'SSS-window',
      off(mid, X, -0.037),
      direction(s > 0 ? 61073 : 61074),
      0.022,
      0.009,
      black,
    )
  }
  const e = p.assembly('particles', [-0.35, 0.21, 1.46])
  for (const [i, a] of [60 * rad, Math.PI, -60 * rad].entries()) {
    const loc = az(a, 1.319, i === 0 ? -0.522 : 0.54, 2.111)
    p.axis(e, 'JADE-E-base', loc, Z, 0.139, 0.227, dark, 0.139, true, 12)
    p.axis(e, 'JADE-E-cap', off(loc, Z, 0.129), Z, 0.143, 0.054, light, 0.105)
    p.axis(
      e,
      'JADE-E-aperture',
      off(loc, direction(61201 + i), 0.14),
      direction(61201 + i),
      0.021,
      0.034,
      black,
    )
    p.ring(e, 'JADE-toroid', off(loc, Z, 0.073), Z, 0.141, 0.011, foil)
  }
  const ib: Pt = [-1.172, 0.316, 2.122]
  p.box(e, 'JADE-I-analyzer', ib, [0.246, 0.264, 0.278], alloy)
  p.axis(
    e,
    'JADE-I-aperture',
    off(ib, direction(61204), 0.17),
    direction(61204),
    0.071,
    0.051,
    dark,
  )
  for (const [i, b] of (
    [
      [0.387, 1.613, 2.102],
      [-1.62, -0.618, 0.596],
      [0.387, -1.613, 2.102],
    ] as Pt[]
  ).entries()) {
    const d = direction(61301 + i)
    p.box(e, 'JEDI-module', b, [0.204, 0.23, 0.182], alloy)
    p.axis(e, 'JEDI-detector', off(b, d, 0.129), d, 0.088, 0.061, carbon)
    p.ring(e, 'JEDI-aperture', off(b, d, 0.159), d, 0.082, 0.008, warm)
  }
}

export function juno(c: ModelBuilderContext) {
  const p = new Juno(c)
  bus(p)
  wings(p)
  magnetometer(p)
  telecom(p)
  propulsion(p)
  waves(p)
  microwave(p)
  imager(p)
  spacecraftInstruments(p)
  p.finish()
}
