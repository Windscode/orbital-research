import * as T from 'three'
import { OuterProbe, sides, tau } from '../outerProbeParts'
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

/** A single illustrated sampling pose. Contact points are not a reconstruction
 * of a particular operation. Arm and drill appear together for comparison. */
function arm(p: OuterProbe) {
  const g = p.c.group('instruments', vec([1.28, 0.08, 0.58]))
  const shoulder: Pt = [0.957, 1.976, 0.916],
    elbow: Pt = [1.727, 1.301, 1.668],
    wrist: Pt = [1.656, 0.257, 1.599]
  const hinge = unit([1, 0, -1])
  const mount = off(shoulder, Y, -0.135)
  p.axis(g, 'sampling-azimuth', mount, Y, 0.133, 0.133, alloy)
  p.ring(g, 'sampling-motor-band', mount, Y, 0.134, 0.009, bronze)
  p.rod(g, 'arm-ferrule', [0.79, 1.766, 0.797], mount, 0.079, silver)
  function joint(a: Pt, r: number, name: string) {
    p.axis(g, name, a, hinge, r, 0.2, white)
    for (const s of sides) {
      p.axis(g, 'joint-lid', off(a, hinge, 0.105 * s), hinge, 0.79 * r, 0.017, alloy)
      p.axis(g, 'joint-drive', off(a, hinge, 0.116 * s), hinge, 0.41 * r, 0.011, bronze)
    }
  }
  joint(shoulder, 0.102, 'sampling-shoulder')
  joint(elbow, 0.089, 'sampling-elbow')
  joint(wrist, 0.071, 'sampling-wrist')
  function link(a: Pt, b: Pt, name: string) {
    const at = (q: number, w = 0) => off(mid(a, b, q), hinge, w)
    const dir = vec(b).sub(vec(a)).normalize().toArray()
    p.rod(g, name, a, b, 0.062, cream)
    for (const t of [0.105, 0.134, 0.693, 0.838, 0.879])
      p.axis(g, 'sampling-band', at(t), dir, 0.066, 0.023, t < 0.8 ? alloy : foil)
    for (const s of sides) {
      p.rod(g, 'brace-vane', at(0.04, s * 0.089), at(0.18, s * 0.049), 0.021, silver)
      p.rod(g, 'brace-vane', at(0.96, s * 0.089), at(0.82, s * 0.049), 0.021, silver)
    }
    p.cable(
      g,
      'sampling-harness',
      [
        at(0.01, 0.11),
        at(0.137, 0.09),
        at(0.26, 0.068),
        at(0.778, 0.068),
        at(0.86, 0.079),
        at(0.981, 0.108),
      ],
      0.012,
      bronze,
    )
  }
  const cream = '#d4d4cc'
  link(shoulder, elbow, 'surface-sampling-arm-upper')
  link(elbow, wrist, 'surface-sampling-arm-lower')
  for (const [h, dir] of [
    [0.36, [0.41, -0.72, 0.31]],
    [0.86, [0.41, -0.91, 0.28]],
  ] as [number, Pt][]) {
    const mount = off(mid(elbow, wrist, h), hinge, -0.076)
    const n = unit(dir)
    p.axis(g, 'sampling-camera', mount, n, 0.037, 0.088, alloy)
    p.axis(g, 'sampling-camera-lens', off(mount, n, 0.045), n, 0.026, 0.007, black)
  }
  // The two distinct end-effectors share a T bracket.
  const head = off(wrist, Y, -0.107)
  p.rod(g, 'sampler-coupler', wrist, head, 0.037, alloy)
  const a = unit([1, 0, 1])
  p.axis(g, 'sampler-T', head, a, 0.038, 0.28, silver)
  const tip = (d: number, y: number, w: number) => off(off(off(head, a, d), Y, y), hinge, w)
  const scoop: T.Vector3[] = []
  for (const s of sides) {
    const side = [
      tip(0.088, 0.026, s * 0.086),
      tip(0.083, -0.103, s * 0.086),
      tip(0.296, -0.145, s * 0.086),
      tip(0.267, -0.062, s * 0.086),
    ]
    p.c.face(g, side, alloy, true).name = 'sample-scoop-cheek'
    for (const q of side) scoop.push(vec(q))
  }
  const face = (indexes: number[], name: string, c: string) => {
    p.c.face(
      g,
      indexes.map((k) => scoop[k].toArray()),
      c,
      true,
    ).name = name
  }
  face([0, 1, 5, 4], 'sample-scoop-back', silver)
  face([1, 2, 6, 5], 'sample-scoop', carbon)
  p.rod(g, 'sample-lip', tip(0.296, -0.145, -0.088), tip(0.296, -0.145, 0.088), 0.005, bronze)
  p.axis(g, 'sample-rotary-drive', tip(-0.137, 0, 0), a, 0.057, 0.09, foil)
  for (let k = 0; k < 3; k++) {
    const n = (d: number, r: number) =>
      tip(-d, r * Math.cos((k * tau) / 3), r * Math.sin((k * tau) / 3))
    p.rod(g, 'rotary-sampler-finger', n(0.178, 0.049), n(0.237, 0.047), 0.014, silver)
    p.rod(g, 'rotary-sampler-tooth', n(0.237, 0.047), n(0.263, 0.021), 0.012, alloy)
  }
}

const drillAt = (y: number): Pt => [-1.252, y, 0.34]
function drill(p: OuterProbe) {
  const g = p.c.group('drill', vec([-1.205, 0.32, 0.391]))
  const core = p.c.group('drill-core', vec([-1.677, -0.64, 0.41]))
  const amber = '#b18244'
  const pt = drillAt
  // The 2.5 m design length is a device length and never a claimed penetration.
  p.mesh(
    g,
    'drill-shaft',
    new T.CylinderGeometry(0.022, 0.022, 2.5, 24, 1, true),
    pt(1.25),
    alloy,
  )
  const groove: [Pt, Pt][] = []
  const at = (u: number): Pt =>
    off(pt(0.018 + u * 0.55), [Math.cos(13 * tau * u), 0, Math.sin(13 * tau * u)], 0.0225)
  for (let i = 0; i < 13 * 12; i++) groove.push([at(i / 156), at((i + 1) / 156)])
  p.spars(g, 'drill-flute', groove, 0.0031, silver)
  for (let k = 0; k < 6; k++) {
    const a = (k * tau) / 6
    p.tangent(
      g,
      'drill-bit',
      off(pt(0.007), [Math.cos(a), 0, Math.sin(a)], 0.0215),
      a,
      [0.011, 0.014, 0.012],
      bronze,
    )
  }
  for (const h of [0.994, 1.363, 1.737]) {
    const joint = pt(h)
    p.axis(g, 'drill-guidance', joint, Y, 0.059, 0.066, amber)
    p.rod(g, 'drill-attachment', joint, off(joint, X, 0.209), 0.03, silver)
    for (const s of sides)
      p.rod(
        g,
        'drill-stay',
        off(joint, Z, 0.081 * s),
        off(off(joint, X, 0.17), Z, 0.081 * s),
        0.017,
        alloy,
      )
  }
  p.axis(g, 'drill-motor', pt(2.165), Y, 0.099, 0.599, white)
  p.axis(g, 'drill-cap', pt(2.482), Y, 0.085, 0.031, alloy)
  p.box(g, 'drill-drive', off(pt(1.621), X, 0.099), [0.14, 0.247, 0.154], silver)
  p.axis(g, 'drill-base', pt(1.848), Y, 0.117, 0.055, bronze)
  for (const s of sides) {
    p.rod(
      g,
      'drill-feed-rail',
      off(pt(0.963), Z, s * 0.081),
      off(pt(1.878), Z, s * 0.081),
      0.014,
      alloy,
    )
    p.ring(g, 'drill-seal', pt(2.171 + s * 0.236), Y, 0.098, 0.007, silver)
  }
  p.cable(
    g,
    'drill-harness',
    [
      off(pt(1.594), X, 0.032),
      off(pt(1.883), X, 0.139),
      off(pt(2.276), X, 0.116),
      off(pt(2.421), X, 0.088),
    ],
    0.009,
    bronze,
  )
  // A short cutaway inside the shaft, at true length scale. Stepped
  // lengths and radii separate the layers in the detail view.
  for (const [name, r, len, color] of [
    ['drill-outer-cut', 0.02195, 0.076, alloy],
    ['drill-bag', 0.0165, 0.097, foil],
    ['drill-core-tube', 0.012, 0.12, silver],
  ] as [string, number, number, string][]) {
    const geo = new T.CylinderGeometry(r, r, len, 36, 1, true, -0.034, 4.79)
    p.mesh(core, name, geo, pt(0.694 - len / 2), color, false)
    const lip = new T.RingGeometry(r - 0.0014, r, 36, 1, Math.PI / 2 + 0.034, -4.79)
    p.mesh(core, name + '-lip', lip, pt(0.694 - len), color, false).rotation.x = Math.PI / 2
    for (const angle of [-0.034, 4.756]) {
      const axis: Pt = [Math.sin(angle), 0, Math.cos(angle)]
      p.rod(
        core,
        'drill-section-edge',
        off(pt(0.694), axis, r),
        off(pt(0.694 - len), axis, r),
        0.00053,
        color,
        false,
      )
    }
  }
}

/** CE-6 reused the CE-5 asymmetric array, not twelve evenly-spaced antennae.
 * First ten phase-centre positions reproduce the rounded separations of
 * Remote Sensing 14, 3378 (2022) §2; the two offset positions are indicative. */
function radar(p: OuterProbe) {
  const g = p.c.group('lrpr', vec([-0.78, -0.961, 0.2]))
  const positions: Pt[] = []
  for (let i = 0; i < 10; i++)
    positions.push([-0.796, 0.861, -0.687 + 0.12 * i + (i >= 7 ? 0.44 : 0)])
  positions.push([-0.971, 0.861, 0.187], [-0.971, 0.861, 0.492])
  for (const [i, anchor] of positions.entries()) {
    const part = i < 7 ? 'LRPR-A' : i < 10 ? 'LRPR-B' : 'LRPR-offset'
    const at = (x: number, h: number, z: number) => off(off(off(anchor, X, x), Y, h), Z, z)
    p.box(g, part, anchor, [0.111, 0.079, 0.09], alloy)
    p.box(g, 'LRPR-aperture', at(0, -0.041, 0), [0.099, 0.006, 0.082], carbon)
    p.axis(g, 'LRPR-feed', at(0, 0.022, 0), Y, 0.012, 0.042, bronze)
    // Vivaldi tapered slot shown as two halves cut from copper plate.
    for (const s of sides) {
      const path: Pt[] = [at(-0.046, -0.0446, 0.034 * s), at(0.046, -0.0446, 0.034 * s)]
      for (let k = 8; k >= 0; k--)
        path.push(at(-0.046 + 0.0115 * k, -0.0446, s * (0.0015 + 0.028 * (k / 8) ** 3)))
      p.c.face(g, path, foil, true).name = 'LRPR-Vivaldi'
    }
  }
  for (const [a, b] of [
    [0, 6],
    [7, 9],
    [10, 11],
  ])
    p.rod(
      g,
      'LRPR-mount',
      off(positions[a], Y, 0.044),
      off(positions[b], Y, 0.044),
      0.015,
      silver,
    )
}
export function samplers(p: OuterProbe) {
  arm(p)
  drill(p)
  radar(p)
}
