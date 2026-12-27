import {
  type Pt,
  X,
  Y,
  Z,
  vec,
  off,
  neg,
  mid,
  unit,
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
  char,
  tape,
  kapton,
  copper,
  d2r,
  hga,
  display,
  deckZ,
} from './structure'

/** Antenna boresights follow the IK. Location of the UHF antenna and
 * construction of the feed, bracing and insulation are inferred. */
export function relay(p: MavenProbe) {
  const g = p.assembly('antenna', [0.11, 0.12, 1.76])
  const h = p.assembly('relay', [0.724, 1.15, -0.864])
  const meridian: [number, number][] = Array.from({ length: 17 }, (_, j) => [
    j / 16,
    0.239 * ((j / 16) ** 2 - 1),
  ])
  const polar = (a: number, r: number, z: number): Pt =>
    off(hga, [r * Math.cos(a), r * Math.sin(a), z], 1)
  p.axis(g, 'feed-base', [0, 0, 2.207], Z, 0.227, 0.211, bronze, 0.134, true, 24)
  p.profile(g, 'hga-reflector', hga, Z, meridian, '#3b4249', 56)
  p.ring(g, 'hga-edge', hga, Z, 0.991, 0.009, tape)
  p.axis(g, 'waveguide', off(hga, Z, -0.054), Z, 0.086, 0.389, alloy, 0.094, true, 28)
  p.axis(g, 'feed-opening', off(hga, Z, 0.141), Z, 0.079, 0.006, black, 0.079, true, 28)
  for (const d of [-0.024, 0.06, 0.106])
    p.ring(g, 'feed-ring', off(hga, Z, d), Z, 0.096, 0.008, bronze)
  p.axis(g, 'hga-secondary', off(hga, Z, 0.669), Z, 0.156, 0.078, silver, 0.121, true, 28)
  p.axis(g, 'secondary-shade', off(hga, Z, 0.628), Z, 0.151, 0.007, char, 0.151, true, 28)
  for (let j = 0; j < 3; j++) {
    const a = (tau * j) / 3 + 0.23
    p.rod(g, 'secondary-strut', polar(a, 0.985, -0.008), polar(a, 0.125, 0.666), 0.014, carbon)
    p.ball(g, 'feed-anchor', polar(a, 0.983, -0.005), 0.022, alloy)
  }
  for (let j = 0; j < 8; j++) {
    const a = (tau * j) / 8
    const seat = polar(a, 0.508, deckZ - hga[2])
    p.rod(g, 'hga-tripod', seat, polar(a + 0.24, 0.405, -0.21), 0.026, alloy)
    p.rod(g, 'hga-stiffener', seat, polar(a, 0.84, -0.083), 0.017, bronze)
    p.box(g, 'tripod-pad', seat, [0.112, 0.109, 0.037], silver).rotation.z = a
  }
  for (const sign of sides) {
    const loc = display(sign > 0 ? [-1.331, -0.559, 2.327] : [1.077, -0.671, 0.041])
    const axis = display([-sign * Math.sin(22 * d2r), 0, sign * Math.cos(22 * d2r)])
    const at = (t: number) => off(loc, axis, t)
    const base: Pt = sign === 1 ? [0.559, -1.065, deckZ] : [0.671, 1.023, 0.429]
    p.axis(
      h,
      sign > 0 ? 'lga-front' : 'lga-aft',
      loc,
      axis,
      0.051,
      0.074,
      white,
      0.052,
      true,
      20,
    )
    p.axis(h, 'lga-backplane', at(-0.043), axis, 0.113, 0.015, alloy, 0.113, true, 24)
    p.axis(h, 'lga-connector', at(-0.098), axis, 0.033, 0.098, bronze)
    p.rod(h, 'lga-stand', base, at(-0.125), 0.036, carbon)
    for (const side of sides) {
      p.rod(h, 'lga-brace', off(base, X, 0.102 * side), at(-0.082), 0.014, silver)
    }
  }
  const n = display([Math.sin(50 * d2r), 0, -Math.cos(50 * d2r)])
  const base: Pt = [0.074, 1.055, 0.315]
  const at = (u: number) => off(base, n, u)
  p.box(h, 'electra-mount', base, [0.254, 0.16, 0.216], bronze)
  p.axis(h, 'electra-UHF', at(0.184), n, 0.177, 0.062, alloy, 0.185, true, 22)
  p.axis(h, 'electra-radome', at(0.284), n, 0.132, 0.135, white, 0.087, true, 22)
  p.ring(h, 'electra-end', at(0.335), n, 0.094, 0.009, tape)
  p.cable(
    h,
    'relay-harness',
    [[0.199, 0.88, 0.484], [0.205, 1.011, 0.292], off(at(0.144), X, 0.132)],
    0.012,
    copper,
  )
}

/** Symmetry axis n and azimuth datum front are independent. SWIA and
 * SWEA use different local frames even though both are top-hat sensors. */
export function analyzer(p: MavenProbe, id: string, center: Pt, n: Pt, front: Pt, r: number) {
  const g = p.assembly(
    id,
    id === 'swea'
      ? [0, -1.427, -0.546]
      : id === 'swia'
        ? [1.291, -0.883, 0.872]
        : [-1.194, 1.38, 1.342],
  )
  const transverse = vec(n).cross(vec(front)).normalize().toArray()
  const axes: Axes = [front, transverse, n]
  const loc = p.locate(center, axes)
  const at = (s: number) => loc(0, 0, r * s)
  const sections = id === 'swea' ? 16 : 8
  p.oriented(g, id + '-electronics', at(-1.219), [r * 1.57, r * 1.75, r * 0.755], axes, alloy)
  p.axis(g, id + '-symmetry', at(-0.55), n, 0.942 * r, 0.666 * r, carbon, 0.97 * r, true, 24)
  p.axis(g, id + '-analyzer-ring', at(-0.208), n, r, 0.125 * r, bronze, r, true, 32)
  p.axis(g, id + '-gap', at(0), n, 0.771 * r, 0.302 * r, black, 0.771 * r, true, 32)
  p.axis(g, id + '-top-hat', at(0.27), n, r, 0.24 * r, silver, 0.694 * r, true, 32)
  p.axis(g, id + '-cap', at(0.446), n, r * 0.606, r * 0.111, char, 0.49 * r, true, 22)
  for (let k = 0; k < sections; k++) {
    const a = (tau * k) / sections
    const e = loc(0.9 * r * Math.cos(a), 0.9 * r * Math.sin(a), 0)
    p.rod(
      g,
      id + '-sector',
      off(e, n, 0.16 * r),
      off(e, n, -0.159 * r),
      0.019 * r,
      k === 0 ? tape : alloy,
    )
  }
  p.axis(
    g,
    id + '-azimuth-mark',
    loc(0.959 * r, 0, 0.207 * r),
    front,
    0.029 * r,
    0.083 * r,
    tape,
  )
  if (id === 'static') {
    p.axis(g, 'static-tof', at(-1.67), n, 0.75 * r, 0.489 * r, tape, 0.69 * r, true, 24)
    p.ring(g, 'TOF-lid', at(-1.875), n, 0.672 * r, 0.031 * r, alloy)
  }
  return g
}

export function bodySensors(p: MavenProbe) {
  const sw = analyzer(p, 'swia', [1.042, -0.985, 2.231], X, Z, 0.131)
  p.box(sw, 'swia-bracket', [0.898, -0.992, 2.079], [0.165, 0.193, 0.135], bronze)
  p.cable(
    sw,
    'swia-wire',
    [
      [0.761, -1.016, 2.013],
      [0.731, -1.08, 2.174],
      [0.823, -1.033, 2.231],
    ],
    0.008,
    char,
  )
  const axis = display([0.0002719847, 0.0013936245, 0.9999989919])
  const euv = p.assembly('euv', [-1.065, -0.923, 0.965])
  const origin: Pt = [-0.825, -0.979, 2.173]
  p.box(euv, 'euv-base', origin, [0.29, 0.192, 0.253], alloy)
  p.box(euv, 'euv-shade', off(origin, Z, 0.137), [0.311, 0.208, 0.022], char)
  p.box(euv, 'euv-flange', off(origin, Z, -0.134), [0.318, 0.229, 0.027], tape)
  for (const k of [-1, 0, 1]) {
    const c = off(origin, X, k * 0.081)
    p.axis(euv, 'euv-photometer', off(c, axis, 0.185), axis, 0.032, 0.071, bronze)
    p.axis(euv, 'euv-filter', off(c, axis, 0.222), axis, 0.024, 0.005, '#28454a')
    p.ring(euv, 'filter-cap', off(c, axis, 0.224), axis, 0.025, 0.0022, silver)
  }
  const sep = p.assembly('sep', [-0.08, 1.19, 0.89])
  for (const sign of sides) {
    const front = unit([sign, 0, 1])
    const offset = vec(Y).cross(vec(front)).normalize().toArray()
    const axes: Axes = [front, offset, Y]
    const center: Pt = [-sign * 0.922, 1.206, 2.049]
    const loc = p.locate(center, axes)
    p.box(sep, 'sep-pad', [center[0], 1.101, 1.974], [0.179, 0.199, 0.119], bronze)
    p.oriented(sep, 'sep-housing', center, [0.236, 0.173, 0.148], axes, alloy)
    for (const end of sides)
      for (const side of sides) {
        const tube = loc(0.158 * end, side * 0.041, 0)
        const n = off([0, 0, 0], front, end)
        p.axis(sep, end > 0 ? 'sep-front' : 'sep-back', tube, n, 0.031, 0.106, char, 0.036)
        p.axis(sep, 'sep-aperture', off(tube, n, 0.054), n, 0.03, 0.004, black)
        p.ring(sep, 'sep-stop', off(tube, n, 0.057), n, 0.032, 0.003, side > 0 ? tape : silver)
      }
  }
  // Deployed nominal SWEA frame is the 140° CK. The 1.2 m boom length
  // follows the post-launch mission paper. Ends are not present in the SPK.
  const start: Pt = [0, -0.943, 0.254],
    ray = unit([0, -1, -0.93]),
    end = off(start, ray, 1.2)
  const centre = off(end, Z, 0.179)
  const a = 140 * d2r
  const e = analyzer(p, 'swea', centre, Z, display([Math.cos(a), Math.sin(a), 0]), 0.127)
  p.axis(e, 'swea-hinge', start, X, 0.092, 0.247, bronze)
  p.rod(e, 'swea-deployment-arm', start, end, 0.041, carbon)
  p.box(e, 'swea-bracket', [0, -0.962, 0.339], [0.241, 0.156, 0.181], alloy)
  for (const f of [0.108, 0.48, 0.93]) {
    p.axis(e, 'swea-collar', mid(start, end, f), ray, 0.05, 0.037, alloy)
  }
  p.cable(
    e,
    'swea-harness',
    [
      off(start, X, 0.099),
      off(mid(start, end, 0.22), X, 0.046),
      off(mid(start, end, 0.75), X, 0.046),
      off(end, X, 0.082),
    ],
    0.009,
    tape,
  )
}
