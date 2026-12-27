import * as T from 'three'
import {
  type Pt,
  X,
  Y,
  Z,
  off,
  vec,
  mid,
  silver,
  alloy,
  carbon,
  bronze,
  black,
  white,
} from '../esaProbeParts'
import { type OuterProbe, sides, tau } from '../outerProbeParts'

const axles = [0.645, 0, -0.645]
const rim = '#afb9b9',
  tyre = '#a0abab',
  dark = '#364447',
  wiring = '#c18843'

/** Six hollow drums. The diameter is measured at the tips of 20 transverse grousers.
 * The short spokes and the arrangement of the track mark are illustrative. */
function drum(p: OuterProbe, w: T.Group, s: number, z: number) {
  const center: Pt = [s * 0.594, 0.15, z]
  p.profile(
    w,
    'Zhurong-wheel',
    center,
    X,
    [
      [0.139, -0.1],
      [0.145, -0.1],
      [0.145, 0.1],
      [0.139, 0.1],
      [0.139, -0.1],
    ],
    tyre,
    60,
  )
  for (const offset of [-0.095, 0.095]) {
    const origin = off(center, X, offset)
    p.profile(
      w,
      'rolled-wheel-rim',
      origin,
      X,
      [
        [0.136, -0.004],
        [0.144, -0.004],
        [0.144, 0.004],
        [0.136, 0.004],
        [0.136, -0.004],
      ],
      silver,
      40,
    )
  }
  const polar = (radius: number, a: number, ax = 0): Pt => [
    center[0] + ax,
    center[1] + radius * Math.cos(a),
    z + radius * Math.sin(a),
  ]
  for (let i = 0; i < 20; i++) {
    const a = (i * tau) / 20
    // Radial extent (outer corners included) is 150 mm.
    const h = Math.sqrt(0.15 ** 2 - 0.001 ** 2)
    p.box(
      w,
      'wheel-grouser',
      polar((h + 0.145) / 2, a),
      [0.2, h - 0.145, 0.002],
      white,
    ).rotation.x = a
  }
  // Two raised strokes joining adjacent grousers, inspired by CAST's 中 track mark.
  for (const x of [-0.039, 0.039])
    for (const sign of sides) {
      const a = (sign * tau) / 40
      p.box(w, 'track-stroke', polar(0.1456, a, x), [0.004, 0.003, 0.046], silver).rotation.x =
        a
    }
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * tau) / 8
    p.box(w, 'wheel-web', polar(0.084, a, s * 0.058), [0.027, 0.113, 0.013], rim).rotation.x = a
    p.rod(
      w,
      'wheel-web-return',
      polar(0.038, a, -s * 0.034),
      polar(0.139, a, s * 0.054),
      0.0045,
      alloy,
    )
  }
  p.axis(w, 'wheel-drive', center, X, 0.041, 0.191, alloy, 0.041, true, 20)
  p.axis(w, 'wheel-hub', off(center, X, s * 0.067), X, 0.052, 0.026, dark)
  p.axis(w, 'wheel-bearing', off(center, X, s * 0.083), X, 0.035, 0.01, rim)
  for (let j = 0; j < 6; j++)
    p.axis(
      w,
      'wheel-bolt',
      polar(0.043, (j * tau) / 6, s * 0.082),
      X,
      0.004,
      0.008,
      white,
      0.004,
      true,
      6,
    )
}

/** Front and middle wheel on the short rocker. Rear steer arm on the long rocker.
 * Fixed level-pose example. No kinematic or wheel-soil solution is implied. */
export function mobility(p: OuterProbe) {
  const w = p.c.group('wheels', vec([0, -0.75, 0.21]))
  const g = p.c.group('suspension', vec([0, -0.37, -0.44]))
  p.axis(g, 'passive-differential', [0, 0.409, 0], X, 0.035, 0.964, alloy, 0.035, false)
  p.axis(g, 'differential-case', [0, 0.409, 0], X, 0.066, 0.155, bronze, 0.066, false)
  const bar = (name: string, a: Pt, b: Pt, width: number, height: number, color: string) => {
    const ab = vec(b).sub(vec(a))
    const m = p.box(g, name, mid(a, b), [width, height, ab.length()], color)
    m.quaternion.setFromUnitVectors(vec(Z), ab.normalize())
  }
  for (const s of sides) {
    const root: Pt = [s * 0.463, 0.409, 0],
      pivot: Pt = [s * 0.49, 0.372, 0.323]
    const mount = (z: number): Pt => [s * 0.594, 0.385, z]
    // Offset webs leave space for the drive unit and the six steering axes.
    p.axis(g, 'shoulder', root, X, 0.074, 0.091, black)
    p.axis(g, 'rocker-angle-drive', off(root, X, -0.039 * s), X, 0.065, 0.071, bronze)
    p.axis(g, 'rocker-angle-drive-cap', off(root, X, 0.049 * s), X, 0.052, 0.017, silver)
    p.ring(g, 'drive-seal', off(root, X, 0.059 * s), X, 0.033, 0.006, wiring)
    bar('front-main-rocker', root, pivot, 0.065, 0.064, dark)
    bar('rear-main-rocker', root, mount(axles[2]), 0.06, 0.062, dark)
    bar('short-rocker', pivot, mount(axles[0]), 0.044, 0.055, alloy)
    bar('short-rocker', pivot, mount(axles[1]), 0.044, 0.055, alloy)
    p.axis(g, 'rocker-clutch', pivot, X, 0.057, 0.083, carbon)
    p.axis(g, 'clutch-cap', off(pivot, X, 0.044 * s), X, 0.041, 0.008, white)
    p.axis(g, 'clutch-spindle', off(pivot, X, 0.053 * s), X, 0.022, 0.012, bronze)
    p.cable(
      g,
      'rocker-harness',
      [
        [0.414 * s, 0.5, -0.037],
        off(root, Y, 0.033),
        off(pivot, Y, 0.036),
        off(mount(axles[0]), Y, 0.036),
      ],
      0.006,
      wiring,
    )
    p.cable(
      g,
      'rear-harness',
      [off(root, Y, 0.033), [s * 0.53, 0.427, -0.315], off(mount(axles[2]), Y, 0.036)],
      0.006,
      wiring,
    )
    for (const z of axles) {
      drum(p, w, s, z)
      const top = mount(z),
        outer = s * 0.727
      p.axis(g, 'wheel-steering', top, Y, 0.041, 0.124, carbon)
      p.axis(g, 'steering-drive', off(top, Y, 0.034), Y, 0.042, 0.05, alloy)
      p.ring(g, 'steering-stop', off(top, Y, -0.03), Y, 0.041, 0.005, bronze)
      p.axis(g, 'steering-lid', off(top, Y, 0.061), Y, 0.03, 0.008, rim)
      // Outboard drop fork from steering head to the drum axle.
      const corners: Pt[] = [
        [s * 0.594, 0.333, z],
        [s * 0.697, 0.333, z],
        [outer, 0.302, z],
        [outer, 0.176, z],
        [s * 0.706, 0.15, z],
        [s * 0.677, 0.15, z],
      ]
      for (let k = 1; k < corners.length; k++) {
        const a = corners[k - 1],
          b = corners[k],
          v = vec(b).sub(vec(a))
        const arm = p.box(
          g,
          'steering-arm',
          mid(a, b),
          [v.length() + 0.011, 0.036, 0.052],
          dark,
        )
        arm.rotation.z = Math.atan2(v.y, v.x)
      }
      p.axis(g, 'fork-cap', [outer, 0.15, z], X, 0.029, 0.027, alloy)
      p.axis(g, 'fork-hub', [s * 0.743, 0.15, z], X, 0.016, 0.01, silver)
      p.cable(
        g,
        'steering-loom',
        [
          [s * 0.593, 0.357, z + 0.028],
          [s * 0.68, 0.357, z + 0.035],
          [s * 0.747, 0.311, z + 0.028],
          [s * 0.747, 0.204, z + 0.026],
          [outer, 0.16, z + 0.023],
        ],
        0.0043,
        '#8d8066',
      )
    }
  }
}
