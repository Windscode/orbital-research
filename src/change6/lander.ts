import * as T from 'three'
import type { ModelBuilderContext } from '../modelTypes'
import { OuterProbe, radial, sides, tau } from '../outerProbeParts'
import {
  X,
  Y,
  Z,
  vec,
  off,
  mid,
  unit,
  neg,
  type Pt,
  white,
  alloy,
  silver,
  foil,
  carbon,
  bronze,
  black,
} from '../esaProbeParts'
import { drawNils } from './nils'
import { sciencePackage } from './payload'
import { samplers } from './samplers'

// All geometry is in metres. The approximate envelope follows the two independent
// DORN and INRRI integration views. Plane y=0 joins the feet. +Z = −Ysc, +Y = +Xsc.
const cream = '#d5d3c5',
  amber = '#be8739',
  charcoal = '#41454a',
  scuff = '#ada799'
const origin: Pt = [0, 0, 0]
const disk = (r: number, y: number, a: number) => off([0, y, 0], radial(a), r)
const perimeter = (r: number, c: number, y: number): Pt[] => [
  [r, y, c],
  [c, y, r],
  [-c, y, r],
  [-r, y, c],
  [-r, y, -c],
  [-c, y, -r],
  [c, y, -r],
  [r, y, -c],
]
const advance = (a: Pt, b: Pt) => vec(b).sub(vec(a)).normalize().toArray()

function deck(
  p: OuterProbe,
  g: T.Group,
  name: string,
  y: number,
  r: number,
  c: number,
  h: number,
  color: string,
) {
  const m = p.c.loft(g, [perimeter(r, c, y - h / 2), perimeter(r, c, y + h / 2)], color, true)
  m.name = name
  return m
}

/** A fixed seam pattern with subtle triangular facets, with no photo textures.
 * Creasing is decorative. Locations of individual fasteners are approximate. */
function blanket(
  p: OuterProbe,
  g: T.Group,
  name: string,
  bottom: number,
  top: number,
  r: number,
  c: number,
  shade: string,
  amplitude: number,
) {
  const geo = new T.BufferGeometry(),
    xyz: number[] = []
  const base = perimeter(r, c, bottom),
    ny = 7
  const trims: [Pt, Pt][] = [],
    stays: [Pt, Pt][] = []
  for (let i = 0; i < base.length; i++) {
    const a = base[i],
      b = base[(i + 1) % 8]
    const normal = vec(Y)
      .cross(vec(b).sub(vec(a)))
      .normalize()
      .toArray()
    const along = advance(a, b)
    const nx = Math.ceil(vec(a).distanceTo(vec(b)) * 9)
    let last: Pt[] = []
    for (let row = 0; row <= ny; row++) {
      const strip: Pt[] = []
      for (let j = 0; j <= nx; j++) {
        const edge = row === 0 || row === ny || j === 0 || j === nx
        const wave = (k: number) => Math.sin(i * 23 + k * 7 + 17 * j + 13 * row)
        const pt = mid(a, b, j / nx)
        pt[1] += ((top - bottom) * row) / ny
        const control = edge
          ? pt
          : off(
              off(off(pt, Y, 0.012 * wave(3)), along, 0.018 * wave(2)),
              normal,
              amplitude * (0.5 + 0.5 * wave(1)),
            )
        if (row && j)
          xyz.push(
            ...last[j - 1],
            ...strip[j - 1],
            ...control,
            ...last[j - 1],
            ...control,
            ...last[j],
          )
        strip.push(control)
      }
      last = strip
    }
    trims.push([a, b], [last[0], last[nx]])
    stays.push([a, last[0]])
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geo.computeVertexNormals()
  p.mesh(g, name, geo, origin, shade)
  p.spars(g, name + '-welt', trims, 0.012, white)
  p.spars(g, name + '-tape', stays, 0.011, scuff)
}

function engine(
  p: OuterProbe,
  g: T.Group,
  prefix: string,
  exit: number,
  length: number,
  r: number,
) {
  const at = (k: number): Pt => [0, exit + k * length, 0]
  const contour: [number, number][] = [
    [1, 0],
    [0.79, 0.28],
    [0.48, 0.55],
    [0.24, 0.71],
    [0.22, 0.77],
    [0.33, 0.86],
    [0.33, 0.99],
  ]
  p.profile(
    g,
    prefix + '-nozzle',
    at(0),
    Y,
    contour.map(([w, t]) => [r * w, t * length]),
    charcoal,
  )
  p.axis(g, prefix + '-throat', at(0.76), Y, r * 0.22, length * 0.04, black)
  for (const [w, t] of [contour[0], contour[1], contour[3], contour[5]])
    p.ring(g, prefix + '-reinforcement', at(t), Y, r * w, r * 0.032, t === 0 ? bronze : alloy)
  p.axis(g, prefix + '-manifold', at(0.965), Y, r * 0.45, length * 0.12, bronze)
  for (let i = 0; i < 4; i++) {
    const a = radial((i * tau) / 4 + tau / 8)
    p.cable(
      g,
      prefix + '-feed',
      [off(at(0.995), a, r * 0.91), off(at(0.9), a, r * 0.87), off(at(0.84), a, r * 0.36)],
      r * 0.037,
      amber,
    )
  }
}

function chassis(p: OuterProbe) {
  const g = p.c.group('body', vec([-0.92, 0.11, -0.3]))
  const lift = p.c.group('propulsion', vec([0, -1.25, 0]))
  deck(p, g, 'lander-belly', 0.924, 1.065, 0.746, 0.058, alloy)
  deck(p, g, 'lander-ceiling', 1.833, 1.071, 0.752, 0.054, silver)
  deck(p, g, 'lander-top-insulation', 1.863, 1.045, 0.736, 0.009, cream)
  blanket(p, g, 'lander-blankets', 0.956, 1.806, 1.051, 0.735, white, 0.009)
  const frame: [Pt, Pt][] = [],
    joints: [Pt, Pt][] = []
  for (let i = 0; i < 4; i++) {
    const a = (i * tau) / 4,
      side = radial(a),
      t = radial(a + tau / 4),
      corner = radial(a + tau / 8)
    const at = (d: number, y: number, w = 0) => off(disk(d, y, a), t, w)
    const e = (d: number, y: number) => off([0, y, 0], corner, d)
    // The upper stage is carried on a discrete cradle rather than the engine.
    const knee = e(0.677, 2.251)
    p.axis(g, 'cradle-separation-pad', knee, Y, 0.068, 0.074, bronze)
    p.axis(g, 'cradle-fastener', off(knee, Y, 0.024), Y, 0.043, 0.036, silver)
    p.rod(g, 'cradle-strut', e(0.982, 1.86), knee, 0.032, alloy)
    for (const s of sides) {
      const foot = at(0.865, 1.869, s * 0.06)
      p.rod(
        g,
        'cradle-diagonal',
        foot,
        off([0, knee[1], 0], radial(a + (s * tau) / 8), 0.677),
        0.026,
        silver,
      )
      p.axis(g, 'cradle-shoe', foot, Y, 0.056, 0.036, alloy)
    }
    frame.push([knee, disk(0.677, 2.251, a + (3 * tau) / 8)])
    // External flasks behind blankets. The service volumes are illustrative.
    const flask = e(1.268, 1.38)
    p.axis(g, 'side-insulation', flask, Y, 0.127, 0.599, foil)
    for (const s of sides) {
      const cap = off(flask, Y, s * 0.299)
      p.ball(g, 'side-dome', cap, 0.126, foil).scale.y = 0.79
      p.ring(g, 'side-strap', off(flask, Y, s * 0.176), Y, 0.128, 0.009, amber)
      const put = at(1.064, 1.379, s * 0.711)
      p.tangent(g, 'panel-joint', put, a, [0.031, 0.82, 0.05], silver)
      joints.push([at(1.067, 0.971, s * 0.652), at(1.067, 1.775, s * 0.652)])
      const socket = at(0.946, 0.875, s * 0.67)
      p.axis(g, 'attitude-cluster', socket, Y, 0.077, 0.092, bronze)
      p.thruster(g, off(socket, Y, -0.16), neg(Y), 'lander-attitude-nozzle')
    }
    p.axis(g, 'deck-hold-down', at(1.055, 0.988, 0.25), side, 0.031, 0.042, alloy)
    p.axis(g, 'deck-latch', at(1.078, 0.988, 0.25), side, 0.016, 0.008, bronze)
    p.cable(
      g,
      'lower-loom',
      [
        at(1.064, 1.14, -0.58),
        at(1.07, 1.02, -0.57),
        at(1.072, 1.012, -0.31),
        at(1.066, 1.08, -0.27),
      ],
      0.01,
      scuff,
    )
    p.rod(lift, 'engine-cradle', disk(0.532, 0.901, a), disk(0.174, 0.776, a), 0.023, alloy)
  }
  p.spars(g, 'cradle-frames', frame, 0.013, silver)
  p.spars(g, 'stitching', joints, 0.0064, bronze)
  p.axis(lift, 'descent-base', [0, 0.88, 0], Y, 0.436, 0.047, bronze)
  engine(p, lift, 'CE6-7500N', 0.397, 0.472, 0.291)
  p.ring(lift, 'engine-attachment', [0, 0.854, 0], Y, 0.387, 0.028, alloy)
  // Open area around the ascent bell.
  p.axis(g, 'ascent-well', [0, 1.876, 0], Y, 0.369, 0.018, alloy)
  p.axis(g, 'ascent-well-centre', [0, 1.887, 0], Y, 0.282, 0.01, charcoal)
  p.ring(g, 'ascent-well-edge', [0, 1.895, 0], Y, 0.304, 0.016, bronze)
}

function landingGear(p: OuterProbe) {
  const feet = p.c.group('legs', vec([0.36, -0.93, 0.35]))
  for (let i = 0; i < 4; i++) {
    const a = (tau * i) / 4,
      t = radial(a + tau / 4)
    const at = (d: number, y: number, w = 0) => off(disk(d, y, a), t, w)
    const foot = at(2.167, 0.079),
      top = at(1.112, 1.432),
      axis = advance(foot, top)
    const leg = (n: number) => mid(foot, top, n)
    p.profile(
      feet,
      'landing-footpad',
      at(2.167, 0),
      Y,
      [
        [0, 0],
        [0.14, 0],
        [0.194, 0.049],
        [0.192, 0.056],
        [0.134, 0.014],
        [0, 0.014],
      ],
      amber,
    )
    p.ring(feet, 'pad-rim', at(2.167, 0.052), Y, 0.192, 0.008, foil)
    p.axis(feet, 'foot-seat', at(2.167, 0.041), Y, 0.095, 0.05, bronze, 0.06)
    p.ball(feet, 'foot-ball', foot, 0.061, alloy)
    p.axis(feet, 'landing-pivot', top, t, 0.088, 0.2, amber)
    for (const s of sides) {
      p.tangent(
        feet,
        'pivot-gusset',
        at(1.096, 1.436, s * 0.104),
        a,
        [0.086, 0.166, 0.033],
        foil,
      )
      p.axis(feet, 'pivot-pin', off(top, t, 0.125 * s), t, 0.042, 0.023, bronze)
    }
    p.rod(feet, 'landing-piston', foot, top, 0.043, silver)
    p.rod(feet, 'landing-damper', leg(0.168), leg(0.919), 0.076, foil)
    p.rod(feet, 'landing-sleeve', leg(0.256), leg(0.691), 0.083, amber)
    for (const u of [0.166, 0.242, 0.269, 0.478, 0.694, 0.907]) {
      p.axis(feet, 'landing-collar', leg(u), axis, 0.086, 0.025, u < 0.27 ? bronze : foil)
    }
    // A symmetric pair of secondary braces ends at the same lower pivot.
    for (const s of sides) {
      const ankle = off(leg(0.238), t, s * 0.07),
        pivot = at(0.96, 0.889, s * 0.595),
        b = advance(ankle, pivot)
      p.ball(feet, 'brace-joint', pivot, 0.055, bronze)
      p.rod(feet, 'landing-link', ankle, pivot, 0.026, silver)
      p.rod(
        feet,
        'landing-link-sleeve',
        mid(ankle, pivot, 0.276),
        mid(ankle, pivot, 0.926),
        0.046,
        foil,
      )
      for (const u of [0.293, 0.71, 0.909])
        p.axis(feet, 'brace-collar', mid(ankle, pivot, u), b, 0.051, 0.026, amber)
    }
  }
}

function wings(p: OuterProbe) {
  const g = p.c.group('solar', vec([-0.1, 0.47, -1.42]))
  // The two wings and hinge lines follow the preflight configuration.
  // Cell faces and Sun tracking angle are visual aids.
  const theta = 0.29
  const normal: Pt = [0, Math.cos(theta), Math.sin(theta)]
  const chord: Pt = [0, -Math.sin(theta), Math.cos(theta)]
  for (const side of sides) {
    const at = (x: number, z: number, h = 0) =>
      off(off([side * x, 1.701, -0.18], chord, z), normal, h)
    p.axis(g, 'array-drive', at(1.127, 0), X, 0.088, 0.174, bronze)
    p.axis(g, 'array-shaft', at(1.23, 0), X, 0.052, 0.177, alloy)
    for (const s of sides) {
      p.rod(g, 'array-root', at(1.191, 0), at(1.387, s * 0.422), 0.023, silver)
      p.rod(g, 'root-brace', at(1.324, 0), at(1.387, s * 0.287), 0.013, alloy)
      p.cable(
        g,
        'array-umbilical',
        [at(1.078, s * 0.14), at(1.23, s * 0.24, -0.07), at(1.389, s * 0.215, -0.034)],
        0.012,
        amber,
      )
    }
    for (let k = 0; k < 2; k++) {
      const x0 = 1.376 + k * 0.712,
        x = x0 + 0.346
      p.box(g, 'deployed-lander-solar-wing', at(x, 0), [0.69, 0.033, 1.104], alloy).rotation.x =
        theta
      p.tiles(
        g,
        'CE6-array-cells',
        at(x, 0, 0.0176),
        0.662,
        1.068,
        11,
        17,
        0.961,
        0.945,
        k ? '#1c3f73' : '#193764',
      ).rotation.x = theta - Math.PI / 2
      p.tiles(
        g,
        'CE6-array-traces',
        at(x, 0, 0.0186),
        0.66,
        1.063,
        3,
        1,
        0.016,
        1,
        '#8093a1',
      ).rotation.x = theta - Math.PI / 2
      for (const s of sides) {
        p.rod(g, 'wing-border', at(x0, s * 0.542), at(x0 + 0.69, s * 0.542), 0.017, silver)
        p.rod(
          g,
          'wing-stiffener',
          at(x0, s * 0.23, -0.023),
          at(x0 + 0.69, s * 0.23, -0.023),
          0.012,
          carbon,
        )
        p.axis(g, 'wing-hinge', at(x0 - 0.007, s * 0.39), chord, 0.028, 0.103, bronze)
      }
    }
  }
}

function ascent(p: OuterProbe) {
  const g = p.c.group('stage-2', vec([0, 1.29, 0])),
    dock = p.c.group('docking', vec([0.27, 1.79, 0.32]))
  deck(p, g, 'ascent-base', 2.455, 0.704, 0.372, 0.047, alloy)
  deck(p, g, 'ascent-deck', 3.124, 0.708, 0.374, 0.045, silver)
  deck(p, g, 'ascent-roof', 3.153, 0.685, 0.361, 0.016, cream)
  blanket(p, g, 'sample-return-ascent-stage', 2.483, 3.099, 0.697, 0.367, white, 0.027)
  for (let i = 0; i < 4; i++) {
    const a = (i * tau) / 4,
      dir = radial(a),
      cross = radial(a + tau / 4)
    const foot = disk(0.677, 2.363, a + tau / 8)
    p.axis(g, 'ascent-foot', foot, Y, 0.047, 0.14, silver)
    const tank = disk(0.433, 2.434, a)
    p.ball(g, 'ascent-lower-cover', tank, 0.229, amber).scale.y = 0.831
    p.ring(g, 'ascent-tank-bond', off(tank, Y, -0.078), Y, 0.212, 0.012, foil)
    for (const s of sides) {
      const bracket = off(disk(0.706, 2.722, a), cross, s * 0.237)
      const steer = unit(off(dir, Y, s * 0.42))
      p.tangent(g, 'ascent-jet-base', bracket, a, [0.048, 0.103, 0.117], silver)
      p.thruster(g, off(bracket, steer, 0.173), steer, 'ascent-steering')
      p.ring(g, 'thermal-boot', off(bracket, steer, 0.058), steer, 0.045, 0.009, white)
      p.cable(
        g,
        'ascent-thermal-trim',
        [
          off(disk(0.706, 2.531, a), cross, s * 0.318),
          off(disk(0.711, 2.78, a), cross, s * 0.344),
          off(disk(0.706, 3.06, a), cross, s * 0.314),
        ],
        0.009,
        cream,
      )
    }
  }
  engine(p, g, 'CE6-3000N', 2.049, 0.385, 0.183)
  for (const s of sides) {
    const pad: Pt = [0.48 * s, 3.179, -0.19]
    p.axis(g, 'ascent-monopole-base', pad, Y, 0.043, 0.05, bronze)
    p.rod(
      g,
      'ascent-monopole',
      pad,
      off(off(pad, Y, s > 0 ? 0.413 : 0.183), X, s * 0.092),
      0.009,
      alloy,
    )
  }
  // CNSA 2024-06-06: rods on the ascender; the three K-claws belong to the orbiter.
  p.axis(dock, 'transfer-well', [0, 3.177, 0], Y, 0.288, 0.054, alloy)
  p.ring(dock, 'transfer-flange', [0, 3.204, 0], Y, 0.218, 0.018, foil)
  p.axis(dock, 'sample-container-functional-volume', [0, 3.206, 0], Y, 0.145, 0.195, silver)
  p.ring(dock, 'canister-seal', [0, 3.273, 0], Y, 0.147, 0.009, bronze)
  p.axis(dock, 'canister-cap', [0, 3.305, 0], Y, 0.105, 0.014, white)
  for (let i = 0; i < 3; i++) {
    const a = tau * (i / 3 + 1 / 12),
      t = radial(a + tau / 4),
      pt = disk(0.427, 3.288, a)
    p.axis(dock, 'ascent-capture-rod', pt, t, 0.023, 0.39, silver)
    for (const s of sides) {
      const end = off(pt, t, 0.167 * s)
      p.rod(dock, 'capture-fixture', end, off(end, Y, -0.128), 0.034, alloy)
      p.axis(dock, 'capture-rod-end', end, t, 0.046, 0.05, bronze)
      p.rod(dock, 'capture-rod-brace', off(disk(0.551, 3.16, a), t, 0.17 * s), end, 0.015, foil)
    }
  }
}

function link(p: OuterProbe) {
  const g = p.c.group('antenna', vec([0.91, 0.22, -0.94]))
  const origin: Pt = [0.834, 1.914, -0.824],
    joint: Pt = [1.038, 2.082, -0.844]
  p.axis(g, 'relay-pointing-base', origin, Y, 0.108, 0.133, alloy)
  p.rod(g, 'relay-elbow', origin, joint, 0.037, amber)
  p.axis(g, 'relay-tilt', joint, X, 0.063, 0.158, silver)
  const up = unit([0.48, 0.774, 0.233])
  p.axis(g, 'relay-receiver', off(joint, up, 0.071), up, 0.046, 0.138, bronze)
  p.dish(g, 'relay-communication-antenna', off(joint, up, 0.18), up, 0.254, white)
  p.cable(
    g,
    'relay-loom',
    [off(origin, X, 0.085), off(joint, Y, -0.075), off(joint, X, 0.079), off(joint, up, 0.107)],
    0.011,
    carbon,
  )
}

export function buildChange6(c: ModelBuilderContext) {
  const p = new OuterProbe(c)
  chassis(p)
  landingGear(p)
  wings(p)
  ascent(p)
  link(p)
  samplers(p)
  sciencePackage(p)
  drawNils(p, [-0.398, 1.557, 1.06])
}
