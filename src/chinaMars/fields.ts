import * as T from 'three'
import {
  type Pt,
  X,
  Y,
  Z,
  vec,
  off,
  unit,
  silver,
  alloy,
  carbon,
  foil,
  bronze,
  black,
  white,
} from '../esaProbeParts'
import { OuterProbe, sides } from '../outerProbeParts'

// Chen et al., 2022, Figs. 1, 3–5, Table 1. Boom length = hinge to tip.
// Liu et al., 2020, Fig. 2. Sensor centres spaced 0.9 m on outer limb.
// The three tubes are each <= 1.01 m. The couplers account for the rest.
// Angles below encode the 135° nominal opening from the stowed direction
// (-Xsc). The exact azimuth on the forward panel is not a surveyed datum.
export function magnetometer(p: OuterProbe) {
  const g = p.c.group('momag', vec([1.24, 0.81, 0.45]))
  const h = p.c.group('fluxgates', vec([1.92, 1.48, 1.06]))
  const base: Pt = [1.214, 0.546, 1.251]
  const outward: Pt = [0.5, 0, Math.sqrt(0.75)]
  const tangent: Pt = [outward[2], 0, -0.5]
  const a = unit(off(Y, outward, 1))
  const b = unit(off(outward, Y, -1))
  const pos = (t: number, u = 0, v = 0): Pt => off(off(off(base, a, t), tangent, u), b, v)
  const hinge = (t: number, tag: string) => {
    p.axis(g, tag + '-pin', pos(t), tangent, 0.018, 0.124, bronze)
    for (const s of sides) {
      p.axis(g, tag + '-spring', pos(t, s * 0.039), tangent, 0.043, 0.026, alloy)
      p.axis(g, tag + '-keeper', pos(t, s * 0.055), tangent, 0.031, 0.006, foil)
      p.axis(g, tag + '-head', pos(t, s * 0.063), tangent, 0.011, 0.006, silver)
    }
  }
  p.box(
    g,
    'boom-footplate',
    off(base, outward, -0.042),
    [0.19, 0.173, 0.03],
    alloy,
  ).rotation.y = Math.PI / 6
  p.rod(g, 'root-latch', off(base, outward, -0.064), pos(0), 0.034, carbon)
  hinge(0, 'boom-root')
  hinge(1.05, 'boom-elbow-I')
  hinge(2.105, 'boom-elbow-II')
  for (const [i, [start, end]] of [
    [0.028, 1.022],
    [1.076, 2.08],
    [2.134, 3.144],
  ].entries()) {
    const limb = i === 2 ? h : g
    p.axis(
      limb,
      'MOMAG-CFRP-' + (i + 1),
      pos((start + end) / 2),
      a,
      0.015,
      end - start,
      carbon,
      0.015,
      true,
      12,
    )
    // ML insulation, interrupted at the clamps to expose the black CFRP.
    for (const [lo, hi] of [
      [start + 0.042, start + 0.169],
      [start + 0.2, end - 0.194],
      [end - 0.163, end - 0.052],
    ]) {
      p.axis(
        limb,
        'boom-blanket',
        pos((lo + hi) / 2),
        a,
        0.0172,
        hi - lo,
        foil,
        0.0172,
        true,
        10,
      )
    }
    for (const t of [start, end, start + 0.183, end - 0.18]) {
      p.axis(limb, 'boom-bushing', pos(t), a, 0.023, 0.032, silver, 0.023, true, 10)
    }
    p.rod(limb, 'FGM-leads', pos(start, 0, 0.019), pos(end, 0, 0.019), 0.0046, '#bc7446')
    if (i < 2)
      for (const s of sides) {
        p.rod(
          limb,
          'boom-closed-loop',
          pos(start - 0.024, s * 0.036, 0),
          pos(end + 0.026, s * 0.036, 0),
          0.0028,
          silver,
        )
      }
  }
  p.axis(h, 'outer-limb-end', pos(3.161), a, 0.021, 0.058, alloy)
  const basis = new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(vec(tangent), vec(a), vec(b)),
  )
  for (const [label, t] of [
    ['IB', 2.29],
    ['OB', 3.19],
  ] as const) {
    p.axis(h, label + '-clamp', pos(t - 0.03), a, 0.026, 0.061, silver)
    p.box(
      h,
      label + '-bracket',
      pos(t - 0.014, 0, -0.032),
      [0.051, 0.067, 0.045],
      bronze,
    ).quaternion.copy(basis)
    p.axis(h, label + '-FGM', pos(t, 0, -0.065), b, 0.033, 0.041, '#d4e4e5', 0.033, true, 24)
    p.axis(h, label + '-sensor-cap', pos(t, 0, -0.087), b, 0.031, 0.004, carbon)
    p.ring(h, label + '-lock', pos(t, 0, -0.08), b, 0.033, 0.0025, silver)
    p.cable(
      h,
      'FGM-connector',
      [
        pos(t - 0.089, 0, 0.019),
        pos(t - 0.066, 0.031, 0.007),
        pos(t - 0.049, 0.033, -0.045),
        pos(t, 0.028, -0.062),
      ],
      0.004,
      white,
    )
  }
  p.cable(
    g,
    'MOMAG-root-cable',
    [
      pos(0.055, 0, 0.019),
      pos(0.011, -0.072, 0.06),
      [1.16, 0.362, 1.326],
      [1.157, 0.244, 1.303],
    ],
    0.008,
    white,
  )
}

// Fan et al., MOSIR + Remote Sensing 13, 5049, Fig. 2. Antenna lengths
// start at the outlet, not at the centre of the spacecraft. Xsc = +Y and
// Ysc = -X. The fifth VLF monopole is not part of either dipole.
export function radar(p: OuterProbe) {
  const g = p.c.group('mosir', vec([-0.42, -0.33, 1.71]))
  const feet: [Pt, Pt, number, string][] = [
    [[-0.527, 0.285, 1.676], Y, 4.5, 'MOSIR-X1'],
    [[-0.527, -0.468, 1.676], [0, -1, 0], 4.5, 'MOSIR-X2'],
    [[-0.898, -0.075, 1.456], [-1, 0, 0], 5, 'MOSIR-Y1'],
    [[0.794, 0.121, 1.513], X, 5, 'MOSIR-Y2'],
    [[-1.418, 0.52, -1.139], unit([-0.43, 0.64, -0.635]), 1.2, 'MOSIR-VLF'],
  ]
  for (const [i, [base, axis, len, name]] of feet.entries()) {
    const a = (u: number) => off(base, axis, u)
    const r = i === 4 ? 0.008 : 0.013
    p.axis(
      g,
      name + '-tape',
      a(len / 2),
      axis,
      r,
      len,
      i === 4 ? silver : '#dfbe80',
      r,
      true,
      10,
    )
    for (const t of [0.04, 0.52, 0.92])
      p.axis(g, name + '-band', a(t * len), axis, r * 1.17, 0.035, alloy)
    p.axis(g, name + '-ferrule', a(0.036), axis, r * 1.93, 0.075, silver)
    p.axis(g, name + '-ceramic', a(-0.026), axis, r * 2.65, 0.063, white)
    const normal = unit([Math.sign(base[0]) * 0.5, 0, Math.sign(base[2]) * 0.866])
    const at = off(a(-0.116), normal, -0.039)
    p.box(g, name + '-bracket', at, [0.166, 0.122, 0.115], bronze).rotation.y = Math.atan2(
      normal[0],
      normal[2],
    )
    p.axis(g, name + '-housing', a(-0.095), normal, 0.065, 0.113, alloy, 0.065, true, 16)
    p.axis(g, name + '-housing-face', off(a(-0.095), normal, 0.056), normal, 0.057, 0.01, white)
    p.axis(g, name + '-hub', off(a(-0.095), normal, 0.063), normal, 0.024, 0.013, carbon)
  }
}

// The ion/neutral particle analyser and the energetic particle telescope
// occupy different decks. These are envelope and field-entry surfaces.
export function particles(p: OuterProbe) {
  const ions = p.c.group('minpa', vec([-1.39, 1.01, 0.41]))
  const c: Pt = [-0.75, 0.688, 1.102]
  p.box(ions, 'MINPA-mount', c, [0.276, 0.019, 0.246], silver)
  p.box(ions, 'MINPA-electronic-case', off(c, Y, -0.078), [0.219, 0.166, 0.191], carbon, false)
  p.axis(ions, 'MINPA-base', off(c, Y, 0.04), Y, 0.081, 0.081, '#4a6564')
  p.axis(ions, 'MINPA-slit', off(c, Y, 0.088), Y, 0.094, 0.024, black)
  p.profile(
    ions,
    'MINPA-dome',
    c,
    Y,
    [
      [0.104, 0.093],
      [0.104, 0.128],
      [0.088, 0.152],
      [0.058, 0.182],
      [0.016, 0.191],
      [0.001, 0.193],
    ],
    white,
    28,
  )
  p.axis(ions, 'MINPA-cap', off(c, Y, 0.192), Y, 0.007, 0.017, silver)
  for (const y of [0.079, 0.094, 0.119])
    p.ring(ions, 'MINPA-lip', off(c, Y, y), Y, 0.103, 0.004, alloy)
  for (const s of sides)
    for (const q of sides)
      p.axis(ions, 'MINPA-lock', off(c, [0.11 * s, 0.013, 0.096 * q], 1), Y, 0.009, 0.012, foil)
  const g = p.c.group('mepa', vec([-1.61, -0.41, -1.05]))
  const nose: Pt = [-1.064, -0.376, -1.314]
  const dir: Pt = [0, 0, -1]
  const at = (d: number) => off(nose, dir, d)
  p.box(g, 'MEPA-case', at(-0.089), [0.145, 0.148, 0.202], carbon)
  p.box(g, 'MEPA-plate', off(at(-0.03), Y, -0.079), [0.175, 0.009, 0.269], silver)
  p.axis(g, 'MEPA-baffle', at(0.021), dir, 0.071, 0.051, black)
  p.axis(g, 'MEPA-cone', at(0.085), dir, 0.069, 0.081, white, 0.031)
  p.axis(g, 'MEPA-window', at(0.125), dir, 0.024, 0.003, carbon)
  p.ring(g, 'MEPA-aperture', at(0.125), dir, 0.025, 0.003, silver)
  for (const y of [-0.044, 0, 0.044])
    p.box(g, 'MEPA-layer', off(at(-0.099), Y, y), [0.149, 0.007, 0.187], alloy)
}
