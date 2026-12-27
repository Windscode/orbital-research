import * as T from 'three'
import { OuterProbe, radial, sides, tau } from '../outerProbeParts'
import {
  X,
  Y,
  Z,
  vec,
  off,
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

/** Laser ranging head, Wang et al. (2025), figs 1–3. The pedestal is 51 mm
 * high. Each of the eight 1/2-inch apertures sits on the spherical cap.
 * Polar angles and gold cover shape are estimates from the two photos. */
function retroreflector(p: OuterProbe) {
  const g = p.c.group('inrri', vec([-0.81, 0.87, -0.31]))
  const base: Pt = [-0.853, 1.8675, -0.85]
  const pt = (h: number) => off(base, Y, h)
  p.axis(g, 'INRRI-base', pt(0.002), Y, 0.026, 0.004, silver)
  p.axis(g, 'INRRI-51mm-bracket', pt(0.0255), Y, 0.017, 0.051, alloy)
  p.axis(g, 'INRRI-shoulder', pt(0.0455), Y, 0.018, 0.007, silver, 0.027)
  p.axis(g, 'INRRI-pedestal-lip', pt(0.05), Y, 0.0275, 0.002, silver)
  p.ring(g, 'INRRI-sill', pt(0.051), Y, 0.0268, 0.00078, bronze)
  for (let i = 0; i < 4; i++) {
    const ax = radial((tau * i) / 4 + tau / 8)
    p.axis(g, 'INRRI-foot-screw', off(pt(0.0044), ax, 0.022), Y, 0.0019, 0.001, carbon)
    p.axis(g, 'INRRI-clamp', off(pt(0.0624), ax, 0.023), Y, 0.0019, 0.0025, bronze)
  }
  p.mesh(
    g,
    'INRRI-dome',
    new T.SphereGeometry(0.0266, 36, 12, 0, tau, 0, Math.PI / 2),
    pt(0.051),
    foil,
  )
  for (let tier = 0; tier < 2; tier++)
    for (let k = 0; k < 4; k++) {
      const phi = (k * tau) / 4 + (tier === 0 ? tau / 8 : 0)
      const polar = ((tier === 0 ? 24 : 51) * Math.PI) / 180
      const n = unit(off(radial(phi), Y, 1 / Math.tan(polar)))
      const cap = off(pt(0.051), n, 0.02668)
      p.axis(g, 'INRRI-seat', off(cap, n, -0.00095), n, 0.0075, 0.0019, bronze)
      p.ring(g, 'INRRI-red-seal', cap, n, 0.00675, 0.00041, '#a63932')
      p.axis(
        g,
        'INRRI-CCR',
        off(cap, n, 0.00016),
        n,
        0.00635,
        0.00038,
        '#536879',
        0.00635,
        true,
        24,
      )
      const u = vec(radial(phi + tau / 4)),
        v = vec(n).cross(u)
      const middle = off(cap, n, 0.00038),
        cut: [Pt, Pt][] = []
      for (let j = 0; j < 6; j++) {
        const a = (j * tau) / 6
        const point = (t: number, a: number) =>
          vec(middle)
            .addScaledVector(u, t * Math.cos(a))
            .addScaledVector(v, t * Math.sin(a))
            .toArray()
        const start = point(0.00627, a)
        p.c.face(
          g,
          [middle, start, point(0.00627, a + tau / 6)],
          ['#69858c', '#314349', '#819998', '#3d4d50', '#6d8086', '#4f696b'][j],
          true,
        ).name = 'INRRI-reflection'
        cut.push([middle, start])
      }
      p.spars(g, 'INRRI-facets', cut, 0.000113, silver)
    }
}

/** DORN near and far fields are two distinct sets of four. Each has two
 * back-to-back wafers. Only the front wafer faces its circular entrance.
 * Aperture angles and section thicknesses are didactic. */
function dorn(p: OuterProbe) {
  const g = p.c.group('dorn', vec([0.47, 0.09, 1.054]))
  const origin: Pt = [0.397, 1.436, 1.062]
  const at = (x: number, y: number, z: number) => off(off(off(origin, X, x), Y, y), Z, z)
  p.box(g, 'DORN-mount', at(0, 0, 0.006), [0.42, 0.27, 0.012], silver)
  p.box(g, 'DORN-electronics', at(0, 0, 0.032), [0.365, 0.232, 0.043], alloy)
  for (const s of sides) {
    p.box(g, 'DORN-rail', at(s * 0.196, 0, 0.046), [0.012, 0.218, 0.061], white)
    for (const d of sides)
      p.axis(g, 'DORN-isolator', at(s * 0.194, d * 0.123, 0.017), Z, 0.006, 0.016, foil)
  }
  for (let r = 0; r < 2; r++) {
    const near = r === 0,
      angle = ((near ? 28 : -6) * Math.PI) / 180
    const n: Pt = [0, -Math.sin(angle), Math.cos(angle)],
      up: Pt = [0, Math.cos(angle), Math.sin(angle)]
    for (let i = 0; i < 4; i++) {
      const m = at((i - 1.5) * 0.095, near ? 0.058 : -0.058, 0.076)
      const a = (d: number, y = 0, x = 0) => off(off(off(m, n, d), up, y), X, x)
      const name = near ? 'DORN-near' : 'DORN-far'
      p.axis(g, name + '-cell', m, n, 0.042, 0.058, white)
      p.axis(g, name + '-baffle', a(0.0292), n, 0.031, 0.0016, alloy)
      p.axis(g, name + '-guard', a(0.0304), n, 0.023, 0.001, carbon)
      p.axis(g, 'DORN-back-Si', a(0.0248), neg(n), 0.013, 0.002, bronze, 0.013, false, 20)
      p.axis(g, 'DORN-front-Si', a(0.0315), n, 0.013, 0.002, '#6c888b', 0.013, false, 20)
      p.ring(g, 'DORN-ceramic', a(0.0312), n, 0.014, 0.0017, foil)
      p.ring(g, 'DORN-entrance', a(0.0342), n, 0.024, 0.0018, alloy)
      p.axis(g, 'DORN-check-source', a(0.036, -0.015), n, 0.00235, 0.0019, foil)
      const grid: [Pt, Pt][] = []
      for (let k = -3; k <= 3; k++) {
        const x = k * 0.005,
          w = Math.sqrt(0.0216 ** 2 - x * x)
        grid.push([a(0.034, -w, x), a(0.034, w, x)], [a(0.034, x, -w), a(0.034, x, w)])
      }
      p.spars(g, 'DORN-entrance-grid', grid, 0.00047, silver)
      for (const s of sides)
        p.axis(g, 'DORN-lock', a(0.0295, 0.012, s * 0.032), n, 0.0026, 0.0023, bronze)
    }
  }
  for (const s of sides)
    p.cable(
      g,
      'DORN-wiring',
      [
        at(s * 0.1, -0.117, 0.058),
        at(s * 0.107, -0.139, 0.055),
        at(s * 0.154, -0.142, 0.043),
        at(s * 0.182, -0.115, 0.026),
      ],
      0.003,
      bronze,
    )
}

function pcam(p: OuterProbe) {
  const g = p.c.group('pcam', vec([0.582, 0.486, 0.61]))
  // PCAM, Yan et al. 2025, Table 2. 265 mm between the two optical axes.
  const centre: Pt = [0.34, 2.036, 1.056]
  const sight = unit([0.258, -0.55, 0.82])
  const baseline = vec(Y).cross(vec(sight)).normalize().toArray()
  const azimuth = Math.atan2(-baseline[2], baseline[0])
  const plate = off(centre, Y, -0.147)
  p.axis(g, 'PCAM-azimuth', plate, Y, 0.086, 0.076, silver)
  p.ring(g, 'PCAM-drive', plate, Y, 0.084, 0.009, bronze)
  p.axis(g, 'PCAM-head', off(centre, Y, -0.077), Y, 0.037, 0.106, carbon)
  p.axis(g, 'PCAM-elevation', centre, baseline, 0.046, 0.316, alloy)
  for (const s of sides) {
    const c = off(centre, baseline, s * 0.1325)
    p.axis(g, 'PCAM-bearing', off(c, baseline, s * 0.032), baseline, 0.032, 0.018, foil)
    p.tangent(g, 'PCAM-camera', c, -azimuth, [0.088, 0.086, 0.103], white)
    p.axis(g, 'PCAM-tube', off(c, sight, 0.076), sight, 0.034, 0.066, alloy, 0.039)
    p.axis(g, 'PCAM-aperture', off(c, sight, 0.111), sight, 0.034, 0.006, black)
    p.axis(g, 'PCAM-pupil', off(c, sight, 0.115), sight, 0.022, 0.002, '#24577b')
    for (const t of [0.063, 0.101])
      p.ring(g, 'PCAM-band', off(c, sight, t), sight, 0.038, 0.0027, silver)
    p.cable(
      g,
      'PCAM-leads',
      [off(c, sight, -0.044), off(off(c, Y, -0.066), Z, -0.06), off(centre, Y, -0.095)],
      0.006,
      bronze,
    )
  }
}

function contextImagers(p: OuterProbe) {
  const g = p.c.group('minerals', vec([0.82, -0.75, 0.07]))
  // LMS carries its own two-axis pointing mechanism. Observation direction
  // towards the sampling area is a chosen example, not flight telemetry.
  const pivot: Pt = [1.056, 1.521, 0.683],
    n = unit([0.63, -0.62, 0.38])
  p.box(g, 'LMS-electronics', pivot, [0.091, 0.214, 0.144], silver)
  p.axis(g, 'LMS-azimuth', off(pivot, X, 0.076), X, 0.064, 0.082, alloy)
  const lens = off(pivot, X, 0.133)
  p.axis(g, 'LMS-pitch', lens, Z, 0.042, 0.146, bronze)
  p.axis(g, 'LMS-barrel', off(lens, n, 0.05), n, 0.053, 0.117, white)
  p.axis(g, 'LMS-aperture', off(lens, n, 0.109), n, 0.039, 0.006, carbon)
  p.axis(g, 'LMS-pupil', off(lens, n, 0.115), n, 0.023, 0.006, '#344b5c')
  p.cable(
    g,
    'LMS-loom',
    [off(lens, Z, 0.05), off(off(lens, Y, 0.079), Z, 0.057), off(pivot, Y, 0.065)],
    0.008,
    bronze,
  )
  // LCAM points down during powered descent. Not a second PCAM pair.
  const pt: Pt = [0.535, 0.856, 0.55]
  p.box(g, 'LCAM-casing', pt, [0.125, 0.092, 0.113], silver)
  p.axis(g, 'LCAM-tube', off(pt, Y, -0.064), neg(Y), 0.04, 0.053, black)
  p.axis(g, 'LCAM-glass', off(pt, Y, -0.092), neg(Y), 0.033, 0.007, '#286081')
  p.ring(g, 'LCAM-collar', off(pt, Y, -0.08), Y, 0.04, 0.004, bronze)
}
export function sciencePackage(p: OuterProbe) {
  pcam(p)
  contextImagers(p)
  retroreflector(p)
  dorn(p)
}
