import * as T from 'three'
import {
  type Pt,
  X,
  Y,
  Z,
  vec,
  off,
  black,
  alloy,
  bronze,
  carbon,
  foil,
  silver,
  white,
} from '../esaProbeParts'
import { sides, tau } from '../outerProbeParts'
import {
  type MavenProbe,
  type Axes,
  d2r,
  tape,
  copper,
  char,
  hinge,
  hingeZ,
  transform,
  display,
} from './structure'

const angle = 20 * d2r,
  c = Math.cos(angle),
  s = Math.sin(angle)
const boomlet = 0.66
const internal = (m: T.Mesh) => {
  const materials = Array.isArray(m.material) ? m.material : [m.material]
  for (const material of materials) material.userData.external = false
  m.userData.layer = 'internal'
}

/** Each magnetic sensor has two ring cores. Draw orthogonal planes, each
 * with nested feedback windings. The turns, wiring and dimensions are
 * illustrative. Number and arrangement follow Connerney et al. Figs 10–12. */
function magnetometer(p: MavenProbe, sign: number, tip: Pt, axes: Axes) {
  const primary = sign === 1
  const g = p.assembly(primary ? 'mag' : 'mag-my', [-sign * 2, 0, 1.5])
  const core = primary ? p.assembly('mag-core', [-2.42, 0.28, 0.61]) : g
  const at = p.locate(tip, axes)
  const [u, v, n] = axes
  const item = (name: string, x: number, y: number, z: number, d: Pt, color: string) =>
    p.oriented(core, name, at(x, y, z), d, axes, color, false)
  // The edge of the cover represents the nominal 11.43 m overall span
  // on -Y/+Y. The 11.202 m reference-point spacing is fixed independently.
  const long = (5.715 - 5.601 - 0.053 * s) / c
  p.oriented(
    g,
    primary ? 'mag-py-cover' : 'mag-my-cover',
    tip,
    [0.117, long * 2, 0.106],
    axes,
    '#dc9941',
  )
  for (const z of [-0.032, 0, 0.032]) {
    p.oriented(g, 'shield-tape', at(0, 0, z), [0.118, 2 * long - 0.001, 0.007], axes, copper)
  }
  for (const a of sides) {
    p.oriented(
      g,
      'shield-overlap',
      at(0, 0.054 * a, 0.0535),
      [0.118, 0.005, 0.0012],
      axes,
      '#eecc83',
    )
    p.oriented(
      g,
      'bracket-cheek',
      at(0.036 * a, -0.153, -0.009),
      [0.011, 0.139, 0.073],
      axes,
      char,
    )
    for (const t of [-0.112, -0.197]) {
      p.axis(g, 'nonmagnetic-fastener', at(0.043 * a, t, -0.01), u, 0.008, 0.004, silver)
    }
  }
  p.oriented(g, 'bracket-foot', at(0, -0.159, -0.042), [0.101, 0.137, 0.014], axes, carbon)
  p.oriented(g, 'clamp', at(0, -0.103, 0), [0.123, 0.01, 0.1], axes, bronze)
  p.oriented(
    g,
    'calibration-cube',
    at(-0.051, -0.124, 0.021),
    [0.0127, 0.0127, 0.0127],
    axes,
    '#c5eaf1',
  )
  p.cable(
    g,
    'mag-shielded-harness',
    [
      at(0.051, -0.055, -0.021),
      at(0.082, -0.107, -0.045),
      at(0.062, -0.2, -0.042),
      at(0.033, -0.3, -0.017),
      at(0.028, -boomlet, -0.019),
    ],
    0.0055,
    white,
  )
  item('insulated-sensor-foot', 0, 0, -0.044, [0.105, 0.185, 0.008], foil)
  item('mag-preamplifier-board', 0, 0, -0.026, [0.094, 0.17, 0.004], '#20645d')
  for (const x of sides)
    for (const y of sides) {
      p.axis(
        core,
        'isolation-pin',
        at(x * 0.041, y * 0.079, -0.034),
        n,
        0.003,
        0.014,
        silver,
        0.003,
        false,
        8,
      )
      item('readout-component', x * 0.037, y * 0.046, -0.021, [0.009, 0.043, 0.004], black)
      for (let j = 0; j < 5; j++)
        item(
          'readout-contact',
          x * 0.029,
          y * (0.03 + j * 0.008),
          -0.023,
          [0.005, 0.004, 0.003],
          silver,
        )
    }
  // Orthogonal phenolic seats under the two sense elements. Keep the
  // feed-throughs with the sensor board when the cover is removed.
  item('coil-cradle-base', 0, -0.04, -0.017, [0.059, 0.067, 0.014], '#577c70')
  item('coil-cradle-upright', 0, 0.04, -0.021, [0.039, 0.067, 0.007], '#577c70')
  for (const sign of sides) {
    item('coil-support', sign * 0.024, -0.04, -0.005, [0.009, 0.054, 0.011], '#77a396')
    item('coil-support', sign * 0.019, 0.04, -0.011, [0.009, 0.049, 0.014], '#77a396')
    item('mag-board-link', sign * 0.016, 0, -0.021, [0.013, 0.018, 0.006], black)
    const wire: [Pt, Pt][] = []
    for (let i = 0; i < 4; i++) {
      const t = 0.057 + 0.004 * i
      const a = at(sign * 0.034, -t, -0.022),
        b = at(sign * 0.034, -t, -0.012),
        c = at(sign * 0.023, -t, -0.004)
      const d = at(sign * 0.034, t, -0.022),
        e = at(sign * 0.027, t, -0.012),
        f = at(sign * 0.014, t, 0.004)
      wire.push([a, b], [b, c], [d, e], [e, f])
    }
    internal(p.spars(core, 'mag-feedback-leads', wire, 0.00084, copper))
  }
  for (const index of [0, 1]) {
    const centre = at(0, index === 0 ? -0.04 : 0.04, 0.012)
    const normal = index === 0 ? n : u
    const dirA = index === 0 ? u : v,
      dirB = index === 0 ? v : n
    const toroid = p.ring(core, 'ring-core', centre, normal, 0.022, 0.004, alloy)
    internal(toroid)
    const coords: [Pt, Pt][] = [],
      nest: [Pt, Pt][] = []
    // A few short transverse wraps communicate winding direction. They do
    // not specify the drive-turn count or calibrate the instrument.
    for (let j = 0; j < 24; j++) {
      const rad = vec(dirA)
        .multiplyScalar(Math.cos((j * tau) / 24))
        .addScaledVector(vec(dirB), Math.sin((j * tau) / 24))
        .toArray()
      for (const k of sides) {
        coords.push([
          off(off(centre, rad, 0.017), normal, k * 0.0047),
          off(off(centre, rad, 0.027), normal, k * 0.0047),
        ])
        coords.push([
          off(off(centre, rad, 0.022 + 0.005 * k), normal, -0.0047),
          off(off(centre, rad, 0.022 + 0.005 * k), normal, 0.0047),
        ])
      }
    }
    const winding = p.spars(core, 'drive-windings', coords, 0.00115, foil)
    internal(winding)
    for (const k of sides) {
      const x = k < 0 ? dirA : dirB,
        y = k < 0 ? dirB : dirA
      const depth = k < 0 ? 0.009 : 0.014
      for (const l of [-2, -1, 0, 1, 2]) {
        const point = (a: number, b: number) =>
          off(off(off(centre, y, 0.0034 * l), x, 0.029 * a), normal, depth * b)
        nest.push(
          [point(-1, -1), point(1, -1)],
          [point(1, -1), point(1, 1)],
          [point(1, 1), point(-1, 1)],
          [point(-1, 1), point(-1, -1)],
        )
      }
      const sense = p.spars(
        core,
        k < 0 ? 'feedback-A' : 'feedback-B',
        nest.splice(0),
        0.0014,
        k < 0 ? '#be5733' : '#ebb97c',
      )
      internal(sense)
    }
  }
}

/** The two panels on each wing share a hinge. Front-side photovoltaic
 * strings are paired with backside wire returns as in mission Fig. 10.
 * The pattern is representative rather than a counted manufacturing map. */
export function wings(p: MavenProbe) {
  const solar = p.assembly('solar', [0, 0.22, -1.19])
  const innerStart = 1.217,
    halfH = 0.87
  const lengthOut = (5.601 - hinge) / c - boomlet
  for (const sign of sides) {
    const side = -sign
    const tip: Pt = display([0, 5.601 * sign, 2.871])
    const out: Pt = [side * c, 0, s],
      normal: Pt = [-side * s, 0, c]
    const axes: Axes = [[0, sign, 0], out, normal]
    const locate = p.locate(tip, axes)
    const hingePoint: Pt = [side * hinge, 0, hingeZ]
    for (const outer of [false, true]) {
      const along: Pt = outer ? out : [side, 0, 0]
      const n: Pt = outer ? normal : Z
      const rotation = outer ? angle * sign : 0
      const length = outer ? lengthOut - 0.014 : hinge - innerStart - 0.014
      const origin = off(hingePoint, along, outer ? 0.014 : -0.014 - length)
      const at = (u: number, y = 0, z = 0): Pt => off(off(off(origin, along, u), Y, y), n, z)
      const panel = (
        name: string,
        u: number,
        y: number,
        z: number,
        size: Pt,
        color: string,
      ) => {
        const m = p.box(solar, name, at(u, y, z), size, color)
        m.rotation.y = rotation
        return m
      }
      panel(
        outer ? 'solar-outer' : 'solar-inner',
        length / 2,
        0,
        0,
        [length, halfH * 2, 0.038],
        outer ? '#485f72' : '#607688',
      )
      for (const k of sides) {
        panel('array-edge-trim', length / 2, k * halfH, 0, [length, 0.014, 0.048], alloy)
        panel(
          'array-panel-beam',
          length / 2,
          k * halfH * 0.59,
          -0.029,
          [length, 0.039, 0.024],
          char,
        )
        panel(
          'array-panel-wingtip',
          k < 0 ? 0.005 : length - 0.005,
          0,
          0,
          [0.01, 2 * halfH, 0.048],
          bronze,
        )
      }
      const w = length - 0.084,
        h = 2 * halfH - 0.078
      for (const k of sides) {
        const centre = length / 2 + k * (w * 0.25 + 0.004)
        p.tiles(
          solar,
          'photovoltaic-string',
          at(centre, 0, 0.0205),
          w * 0.5 - 0.008,
          h,
          8,
          32,
          0.966,
          0.946,
          outer ? '#193250' : '#25436a',
        ).rotation.y = rotation
        p.tiles(
          solar,
          'cell-grid',
          at(centre, 0, 0.0211),
          w * 0.5 - 0.008,
          h,
          16,
          1,
          0.012,
          1,
          '#587698',
        ).rotation.y = rotation
        const backside = p.tiles(
          solar,
          'current-return',
          at(centre, 0, -0.0204),
          w * 0.5 - 0.008,
          h,
          8,
          1,
          0.021,
          1,
          '#d3b883',
        )
        backside.rotation.y = rotation
        panel('backside-bus', centre, k * 0.705, -0.022, [w * 0.5, 0.017, 0.004], silver)
      }
      panel('photovoltaic-gap', length / 2, 0, 0.0204, [0.012, h, 0.003], bronze)
      const tie: [Pt, Pt][] = []
      for (const k of sides) {
        tie.push([at(0.115, k * 0.715, -0.036), at(length - 0.12, -k * 0.715, -0.036)])
        panel('bypass-module', 0.118, k * 0.71, -0.038, [0.15, 0.087, 0.04], carbon)
      }
      p.spars(solar, 'array-back-brace', tie, 0.008, silver)
    }
    for (const y of [-0.74, 0, 0.74]) {
      p.axis(solar, 'cant-hinge', off(hingePoint, Y, y), Y, 0.038, 0.2, alloy)
      p.axis(solar, 'hinge-motor', off(hingePoint, Y, y), Y, 0.052, 0.078, bronze)
      p.axis(solar, 'root-hinge', [side * 1.184, y, hingeZ], Y, 0.051, 0.179, bronze)
      p.box(
        solar,
        'hinge-shoe',
        [side * 1.165, y, hingeZ - 0.051],
        [0.172, 0.105, 0.098],
        alloy,
      )
      p.cable(
        solar,
        'wing-fold-harness',
        [
          off(off(hingePoint, Y, y), X, -0.12),
          off(off(off(hingePoint, Y, y), X, -0.063), Z, -0.098),
          off(off(off(hingePoint, Y, y), X, 0.061), Z, -0.098),
          off(off(hingePoint, Y, y), X, 0.12),
        ],
        0.01,
        black,
      )
    }
    // Tapered extension panel, with the sensor at its geometric reference
    // point. The electric field probes are on separate long Stacer booms.
    const sheet = new T.Shape()
    sheet.moveTo(-0.533, -boomlet)
    sheet.lineTo(0.533, -boomlet)
    sheet.lineTo(0.092, -0.185)
    sheet.lineTo(0.049, -0.138)
    sheet.lineTo(-0.049, -0.138)
    sheet.lineTo(-0.092, -0.185)
    sheet.closePath()
    p.mesh(
      solar,
      'mag-boomlet',
      new T.ExtrudeGeometry(sheet, { depth: 0.023, bevelEnabled: false }),
      locate(0, 0, -0.0115),
      char,
    ).quaternion.copy(transform(axes))
    for (const k of sides)
      p.rod(
        solar,
        'boomlet-trim',
        locate(k * 0.533, -boomlet),
        locate(k * 0.092, -0.185),
        0.006,
        tape,
      )
    magnetometer(p, sign, tip, axes)
  }
}

/** Andersson et al. Fig. 5 gives the 7094 mm deployment travel and the
 * physical tip stack. The mounting position is inferred from the measured
 * centre spacing. The angle of each ray is set by the spacecraft FK. */
export function probes(p: MavenProbe) {
  const g = p.assembly('lpw', [0.04, -0.81, -1.38])
  const detail = p.assembly('lpw-tip', [-1.3, -1.37, -1.68])
  const travel = 7.094,
    tip = 0.198,
    preamp = 0.14293,
    whip = 0.40828,
    active = 0.4
  const distance = travel + tip + preamp + whip - active / 2
  for (const sign of sides) {
    const f = display([
      -Math.cos(18 * d2r) * 0.5,
      sign * Math.cos(18 * d2r) * Math.cos(30 * d2r),
      -Math.sin(18 * d2r),
    ])
    const base: Pt = [-sign * 6.34 - f[0] * distance, -1.144, 0.47]
    const at = (d: number) => off(base, f, d)
    const sensor = sign > 0 ? detail : g
    const nozzle = at(0.221)
    p.box(g, 'stacer-mount', [-sign * 0.195, -1.149, 0.482], [0.32, 0.124, 0.21], char)
    p.axis(g, 'deployment-cylinder', nozzle, f, 0.066, 0.39, alloy, 0.059)
    for (const d of [0.092, 0.37, 0.43])
      p.axis(g, 'deployment-collar', at(d), f, 0.074, 0.026, tape)
    const a = vec(f).cross(vec(Z)).normalize(),
      b = vec(f).cross(a)
    for (let k = 0; k < 4; k++) {
      const radial = a
        .clone()
        .multiplyScalar(Math.cos((k * tau) / 4))
        .addScaledVector(b, Math.sin((k * tau) / 4))
        .toArray()
      p.rod(
        g,
        'stacer-tie',
        off(at(0.075), radial, 0.069),
        off(at(0.437), radial, 0.067),
        0.0065,
        silver,
      )
    }
    p.axis(g, 'stacer', at(travel / 2), f, 0.0165, travel, '#c1c7bd', 0.009, true, 10)
    for (let k = 0; k < 8; k++) {
      const d = 0.87 + 0.8 * k
      p.axis(g, 'stacer-lap', at(d), f, 0.0175 - (0.0075 * d) / travel, 0.015, bronze)
    }
    const pedestal = travel + tip
    p.axis(sensor, 'conductive-tip', at(travel + tip / 2), f, 0.0095, tip, tape, 0.0095)
    p.axis(sensor, 'lpw-preamp', at(pedestal + preamp / 2), f, 0.018, preamp, carbon, 0.018)
    for (const k of [0, 0.13, 0.79, 1])
      p.axis(
        sensor,
        'isolator',
        at(pedestal + preamp * k),
        f,
        0.021,
        0.005,
        k === 1 ? silver : bronze,
      )
    p.axis(
      sensor,
      'whip-root',
      at(pedestal + preamp + (whip - active) / 2),
      f,
      0.006,
      whip - active,
      white,
    )
    p.axis(sensor, 'lpw-sensing-rod', at(distance), f, 0.003175, active, '#cfb97b')
  }
}
