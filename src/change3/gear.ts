import { sides, tau } from '../outerProbeParts'
import {
  type Pt,
  vec,
  X,
  Y,
  off,
  neg,
  mid,
  unit,
  alloy,
  bronze,
  silver,
  black,
} from '../esaProbeParts'
import { Lander, top, base, radial, pose, copper, amber, ochre, steel } from './platform'

export function landing(p: Lander) {
  const g = p.assembly('legs', [0, -1.06, 0.32])
  for (let i = 0; i < 4; i++) {
    const r = radial((tau * i) / 4),
      t = radial(((i + 1) * tau) / 4)
    const at = (d: number, y: number, s = 0) => off(off([0, y, 0], r, d), t, s)
    const foot = at(2.4, 0.111)
    const topPin = at(1.497, 1.262)
    const knee = mid(foot, topPin, 0.347)
    const leg = unit(vec(topPin).sub(vec(foot)).toArray())
    p.profile(
      g,
      'footpad',
      at(2.4, 0),
      Y,
      [
        [0.001, 0],
        [0.157, 0],
        [0.193, 0.012],
        [0.228, 0.065],
        [0.23, 0.078],
        [0.216, 0.08],
        [0.205, 0.061],
        [0.16, 0.021],
        [0.04, 0.021],
        [0.001, 0.029],
      ],
      silver,
      32,
    )
    p.ring(g, 'pad-bead', at(2.4, 0.071), Y, 0.224, 0.008, alloy)
    p.axis(g, 'pad-anchor', at(2.4, 0.058), Y, 0.108, 0.068, alloy, 0.076)
    p.ball(g, 'pad-joint', foot, 0.078, steel)
    p.rod(g, 'landing-leg', foot, topPin, 0.048, silver)
    p.rod(g, 'primary-damper', knee, topPin, 0.088, amber)
    for (const u of [0.37, 0.417, 0.86, 0.946])
      p.axis(g, 'sleeve', mid(foot, topPin, u), leg, 0.095, 0.031, u > 0.5 ? bronze : alloy)
    for (const side of sides) {
      const from = off(knee, t, side * 0.062),
        to = at(1.09, base + 0.022, side * 0.736)
      const along = unit(vec(to).sub(vec(from)).toArray())
      p.rod(g, 'side-stay', from, to, 0.023, silver)
      p.rod(g, 'secondary-damper', mid(from, to, side > 0 ? 0.23 : 0.41), to, 0.041, steel)
      for (const u of [0.44, 0.81])
        p.axis(
          g,
          'damper-clamp',
          mid(from, to, u),
          along,
          0.049,
          0.033,
          side === 1 ? bronze : alloy,
        )
      p.axis(g, 'stay-lug', to, t, 0.06, 0.087, bronze)
      p.rod(
        g,
        'pad-guide',
        off(foot, t, 0.07 * side),
        off(at(2.4, 0.04), t, 0.14 * side),
        0.014,
        alloy,
      )
      p.triangle(
        g,
        'damper-bracket',
        [
          at(1.252, base + 0.064, side * 0.076),
          at(1.251, 1.27, side * 0.076),
          at(1.52, 1.27, side * 0.076),
        ],
        steel,
      )
    }
    p.axis(g, 'upper-pivot', topPin, t, 0.083, 0.214, bronze)
    p.axis(g, 'leg-release', knee, t, 0.066, 0.175, alloy)
    if (i === 1)
      p.triangle(
        g,
        'rear-bracket',
        [
          at(1.256, 1.34, -0.36),
          at(1.256, 1.34, 0.36),
          at(1.577, 1.34, 0.155),
          at(1.577, 1.34, -0.155),
        ],
        alloy,
      )
  }
}

export function propulsion(p: Lander) {
  const g = p.assembly('propulsion', [0.23, -1.54, 0])
  const rcs = p.assembly('attitude', [-0.88, -0.07, -0.94])
  // Fixed thrust axis. The nozzle profile and line routings are schematic.
  p.profile(
    g,
    'fixed-7500N',
    [0, 0, 0],
    Y,
    [
      [0.292, 0.306],
      [0.276, 0.424],
      [0.222, 0.607],
      [0.162, 0.767],
      [0.095, 0.948],
      [0.055, 1.066],
      [0.054, 1.119],
      [0.076, 1.15],
      [0.1, 1.187],
      [0.105, 1.29],
      [0.091, 1.32],
      [0.077, 1.283],
      [0.048, 1.097],
      [0.039, 1.058],
      [0.083, 0.945],
      [0.151, 0.765],
      [0.212, 0.597],
      [0.266, 0.42],
      [0.281, 0.306],
      [0.292, 0.306],
    ],
    steel,
    48,
  )
  for (const [y, r] of [
    [0.31, 0.289],
    [0.353, 0.286],
    [0.451, 0.269],
    [0.644, 0.21],
    [1.13, 0.068],
    [1.25, 0.104],
  ])
    p.ring(g, 'bell-hoop', [0, y, 0], Y, r, 0.01, y < 0.4 ? silver : bronze)
  p.axis(g, 'injector', [0, 1.391, 0], Y, 0.115, 0.215, bronze, 0.105, false)
  p.axis(g, 'engine-flange', [0, 1.566, 0], Y, 0.084, 0.138, alloy, 0.069, false)
  p.axis(g, 'engine-to-joint', [0, 1.669, 0], Y, 0.067, 0.075, bronze, 0.065, false)
  for (let i = 0; i < 4; i++) {
    const r = radial(((i + 0.5) * tau) / 4),
      t = radial(((i + 1.5) * tau) / 4)
    const at = (d: number, y: number, s = 0) => off(off([0, y, 0], r, d), t, s)
    p.internal(
      p.cable(
        g,
        'engine-pipe',
        [
          at(0.097, 1.46),
          at(0.172, 1.31),
          at(0.127, 1.048),
          at(0.291, 0.755),
          at(0.322, 0.729),
        ],
        0.013,
        copper,
      ),
    )
    p.box(g, 'valve', at(0.129, 1.315), [0.06, 0.091, 0.061], alloy, false)
    const q = pose(t, Y, neg(r))
    for (const h of [0.871, 1.356, 1.763])
      p.orient(
        rcs,
        'attitude-valves',
        at(1.571, h),
        [0.324, 0.164, 0.103],
        q,
        h > 1.7 ? steel : ochre,
      )
    function jet(start: Pt, dir: Pt, big: boolean) {
      const v = unit(dir),
        d = big ? 0.131 : 0.085
      p.axis(rcs, 'thruster-neck', start, v, big ? 0.033 : 0.018, 0.074, bronze)
      const m = p.profile(
        rcs,
        big ? '150N-bell' : '10N-bell',
        start,
        v,
        [
          [0.018, 0.021],
          [0.015, 0.044],
          [0.05, d],
          [0.044, d],
          [0.01, 0.045],
          [0.013, 0.021],
          [0.018, 0.021],
        ],
        silver,
        16,
      )
      if (!big) m.scale.set(0.58, 1, 0.58)
      p.axis(rcs, 'thruster-seat', off(start, v, 0.043), v, big ? 0.014 : 0.008, 0.007, black)
    }
    for (const sign of sides) {
      jet(at(1.603, 0.808, 0.078 * sign), neg(Y), true)
      jet(at(1.617, 1.357, 0.135 * sign), off(r, t, sign * 1.28), true)
      jet(at(1.612, 1.765, 0.146 * sign), off(r, t, sign * 1.35), false)
    }
    jet(at(1.615, 1.836), off(Y, r, 0.14), false)
  }
}

// A pair of rails moved by two four-link chains. The deployed platform
// is empty. Its forward end rests on the nominal horizontal surface.
export function transfer(p: Lander) {
  const g = p.assembly('payload', [0.14, 0.57, 0.74]),
    a = p.assembly('transfer', [-0.2, -0.2, 1.57])
  const z0 = 2.236,
    z1 = 3.32,
    z2 = 4.11
  for (const s of sides) {
    for (const z of [-0.365, 0.72]) {
      const x = 0.445 * s
      p.box(g, 'rover-fixing', [x, 2.092, z], [0.102, 0.147, 0.138], alloy)
      p.axis(g, 'release-seat', [x, 2.178, z], Y, 0.056, 0.03, bronze)
      for (const i of sides)
        p.triangle(
          g,
          'fixture-stay',
          [
            [x + i * 0.05, 2.14, z],
            [x + i * 0.05, top, z - 0.17],
            [x + i * 0.05, top, z + 0.17],
          ],
          silver,
        )
    }
    p.box(g, 'drive-seat', [s * 0.407, 1.965, 1.247], [0.184, 0.147, 0.218], steel)
    const pivot0: Pt = [s * 0.413, 1.949, 1.333],
      pivot1: Pt = [s * 0.413, 1.648, 1.315]
    const rail0: Pt = [s * 0.463, 0.528, z0],
      rail1: Pt = [s * 0.463, 0.294, z1],
      rail2: Pt = [s * 0.463, 0.04, z2]
    for (const centre of [pivot0, pivot1]) {
      p.axis(g, 'link-pivot', centre, X, 0.076, 0.204, bronze)
      p.axis(g, 'link-lock', centre, X, 0.042, 0.226, silver)
    }
    for (const [j, start] of [pivot0, pivot1].entries()) {
      const end = mid(rail0, rail1, j === 0 ? 0.347 : 0.02)
      p.rod(a, 'lowered-link', start, end, 0.033, alloy)
      p.rod(a, 'link-sleeve', mid(start, end, 0.11), mid(start, end, 0.33), 0.041, bronze)
      p.axis(a, 'ladder-pin', end, X, 0.052, 0.221, silver)
    }
    const upper = mid(rail0, rail1, 0.53)
    p.cable(
      a,
      'braking-line',
      [off(pivot0, X, -s * 0.078), [s * 0.38, 1.53, 1.611], off(upper, X, -s * 0.05)],
      0.009,
      copper,
    )
    for (const [j, start] of [rail0, rail1].entries()) {
      const end = j === 0 ? rail1 : rail2
      const length = vec(end).distanceTo(vec(start))
      const u = unit(vec(end).sub(vec(start)).toArray()),
        n: Pt = [0, u[2], -u[1]]
      const q = pose(X, n, u)
      p.orient(a, 'ladder-rail', mid(start, end), [0.199, 0.048, length], q, steel)
      for (const sign of sides)
        p.orient(
          a,
          'ladder-edge',
          off(mid(start, end), X, 0.094 * sign),
          [0.014, 0.073, length],
          q,
          silver,
        )
      for (let k = 0; k < 12; k++) {
        const at = off(mid(start, end, (k + 0.5) / 12), n, 0.027)
        p.orient(a, 'tread', at, [0.177, 0.009, 0.018], q, alloy)
      }
    }
    p.axis(a, 'ladder-knee', rail1, X, 0.048, 0.233, bronze)
    p.box(a, 'ladder-shoe', [rail2[0], 0.017, rail2[2]], [0.208, 0.034, 0.08], alloy)
    p.axis(g, 'slow-drive', [0.435 * s, 1.941, 1.452], X, 0.063, 0.157, black)
    p.cable(
      g,
      'motor-harness',
      [
        [0.425 * s, 1.96, 1.482],
        [0.369 * s, 2.079, 1.403],
        [0.359 * s, 2.09, 1.133],
        [0.36 * s, 2.025, 1.061],
      ],
      0.018,
      copper,
    )
  }
  // Only use cross ties beyond the +Z landing leg.
  for (const z of [2.83, 3.305, 3.88]) {
    const y =
      z < z1 ? 0.528 - ((z - z0) * 0.234) / (z1 - z0) : 0.294 - ((z - z1) * 0.254) / (z2 - z1)
    p.rod(a, 'track-spacer', [-0.452, y - 0.016, z], [0.452, y - 0.016, z], 0.015, alloy)
  }
}
