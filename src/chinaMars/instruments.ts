import * as T from 'three'
import {
  type Pt,
  X,
  Y,
  Z,
  off,
  vec,
  mid,
  unit,
  silver,
  alloy,
  carbon,
  foil,
  bronze,
  black,
  white,
  lens,
} from '../esaProbeParts'
import { type OuterProbe, sides, tau } from '../outerProbeParts'

const amber = '#bf7831',
  ivory = '#dbd5bd',
  red = '#ae4129',
  steel = '#627689',
  plate = '#718180',
  glass = '#183342'
const atan = (16 * Math.PI) / 180
export const mainPlate = 0.795

/** In front view TX is on the left of the picture. CH1 points FORWARD and UP.
 * Antenna length and angle determine its root given a nominal 1092 mm tip height.
 * The CH2 heights mark a lower aperture plane, not the top of the electronics. */
function radar(p: OuterProbe) {
  const g = p.c.group('roper', vec([0, 0.55, 1.08]))
  const high = p.c.group('roper-high', vec([0, -0.45, 0.91]))
  for (const s of sides) {
    const role = s < 0 ? 'Tx' : 'Rx'
    const d: Pt = [0, Math.sin(atan), Math.cos(atan)]
    const root: Pt = [s * 0.517, 1.092 - 1.35 * d[1], 0.491]
    const tip = off(root, d, 1.35)
    p.box(g, 'CH1-flange', off(root, Y, 0.021), [0.074, 0.065, 0.099], alloy)
    p.axis(g, 'CH1-hinge', root, X, 0.039, 0.096, carbon)
    p.axis(g, 'CH1-hinge-pin', off(root, X, s * 0.05), X, 0.028, 0.009, foil)
    p.rod(g, 'CH1-' + role, root, tip, 0.006, '#adbc9e')
    p.rod(g, 'CH1-boot', root, off(root, d, 0.063), 0.016, black)
    p.rod(g, 'CH1-feed', off(root, d, 0.063), off(root, d, 0.102), 0.0112, ivory)
    for (const t of [0.39, 0.77, 1.15])
      p.rod(g, 'CH1-joint', off(root, d, t - 0.012), off(root, d, t + 0.012), 0.0082, '#688277')
    p.rod(g, 'CH1-cap', off(tip, d, -0.021), tip, 0.0071, bronze)
    p.cable(
      g,
      'CH1-lead',
      [off(root, d, -0.022), [s * 0.48, 0.66, 0.445], [s * 0.405, 0.67, 0.452]],
      0.0055,
      ivory,
    )
    const base: Pt = [s * 0.21, s < 0 ? 0.345 : 0.306, 0.675]
    const boxRing = (y: number, half: number): Pt[] =>
      [
        [-1, -1],
        [-1, 1],
        [1, 1],
        [1, -1],
      ].map(([dx, dz]) => [base[0] + half * dx, base[1] + y, base[2] + half * dz])
    p.c.loft(
      high,
      [boxRing(0.004, 0.081), boxRing(0.174, 0.064)],
      s < 0 ? '#c8a565' : '#b4977b',
      true,
    ).name = 'CH2-shroud'
    p.box(high, 'CH2-' + role, base, [0.162, 0.008, 0.162], ivory)
    p.box(high, 'CH2-aperture', off(base, Y, -0.005), [0.148, 0.003, 0.148], plate)
    p.box(high, 'CH2-cap', off(base, Y, 0.178), [0.141, 0.013, 0.141], bronze)
    p.box(
      high,
      'CH2-cleat',
      off(base, Z, -0.088).map((k, i) => (i === 1 ? k + 0.105 : k)),
      [0.14, 0.168, 0.044],
      alloy,
    )
    for (const sgn of sides) {
      // Paired orthogonal tapered slots, represented by their outlines behind the cover.
      const pts: Pt[] = []
      for (let i = 0; i <= 7; i++) {
        const t = i / 7
        pts.push([sgn * (0.002 + 0.065 * (1 - t) ** 2), 0.013 + 0.151 * t, 0])
      }
      pts.push([sgn * 0.07, 0.164, 0], [sgn * 0.072, 0.013, 0])
      for (const angle of [0, Math.PI / 2]) {
        const c = p.c.face(
          high,
          pts.map((v) => vec(v).applyAxisAngle(vec(Y), angle).add(vec(base)).toArray()),
          foil,
          false,
        )
        c.name = angle === 0 ? 'CH2-crossed-taper-a' : 'CH2-crossed-taper-b'
      }
    }
    p.cable(
      high,
      'CH2-feeder',
      [off(base, Y, 0.18), off(base, Y, 0.217), [s * 0.179, base[1] + 0.224, 0.572]],
      0.0057,
      '#8c7554',
    )
  }
}

function camera(p: OuterProbe, g: T.Group, pt: Pt, dir: Pt, r: number, prefix: string) {
  p.axis(
    g,
    prefix + '-baffle',
    off(pt, dir, -r * 0.45),
    dir,
    r,
    r * 0.9,
    black,
    r * 1.13,
    true,
    24,
  )
  p.axis(g, prefix + '-glass', pt, dir, r * 0.83, 0.002, glass, r * 0.83, true, 24)
  p.ring(g, prefix + '-rim', pt, dir, r * 0.96, r * 0.09, silver)
  p.axis(g, prefix + '-coating', off(pt, dir, 0.0017), dir, r * 0.55, 0.0015, lens)
  p.axis(g, prefix + '-pupil', off(pt, dir, 0.0027), dir, r * 0.39, 0.0015, '#143141')
}

function mast(p: OuterProbe) {
  const f = p.c.group('frame', vec([0, 1.58, 0.17]))
  const ins = p.c.group('instruments', vec([0, 1.25, 0.85]))
  const mag = p.c.group('romag', vec([0.93, 0.95, 0.45]))
  const weather = p.c.group('weather', vec([-0.98, 0.78, 0.05]))
  const bottom: Pt = [0, 0.805, 0.662],
    head: Pt = [0, 1.645, 0.662]
  p.box(f, 'mast-brace', [0, 0.814, 0.692], [0.186, 0.085, 0.147], alloy)
  p.axis(f, 'mast-deploy', off(bottom, Y, 0.049), X, 0.049, 0.181, carbon)
  p.rod(f, 'forward-mast', bottom, head, 0.0245, black)
  for (const y of [0.87, 0.918, 1.208, 1.495, 1.55])
    p.axis(f, 'mast-collar', [0, y, 0.662], Y, 0.029, 0.018, silver)
  p.cable(
    f,
    'mast-loom',
    [
      [0, 0.83, 0.635],
      [-0.036, 0.91, 0.645],
      [-0.031, 1.24, 0.65],
      [-0.03, 1.54, 0.647],
      [0, 1.596, 0.658],
    ],
    0.0055,
    amber,
  )
  p.axis(f, 'mast-yaw', off(head, Y, -0.095), Y, 0.046, 0.076, amber)
  p.axis(f, 'mast-pitch', off(head, Y, -0.058), X, 0.042, 0.152, alloy)
  p.box(f, 'camera-bench', off(head, Z, -0.015), [0.404, 0.121, 0.12], ivory)
  p.box(f, 'camera-interface', off(head, Y, -0.066), [0.401, 0.014, 0.132], bronze)
  for (const s of sides) {
    const c: Pt = [s * 0.135, head[1], 0.691]
    p.box(ins, 'NaTeCam', c, [0.086, 0.116, 0.129], foil)
    p.axis(ins, 'NaTeCam-crown', off(c, Y, 0.051), X, 0.037, 0.084, silver)
    camera(p, ins, off(c, Z, 0.086), Z, 0.03, 'NaTeCam')
    const ref = off(c, Z, 0.065)
    for (const y of [-0.048, 0.046])
      p.axis(ins, 'optics-latch', off(ref, Y, y), Z, 0.004, 0.009, black)
  }
  p.box(ins, 'MSCam', [0, 1.65, 0.692], [0.148, 0.138, 0.142], '#c6c5ae')
  p.axis(ins, 'MSCam-barrel', [0, 1.655, 0.763], Z, 0.053, 0.029, alloy)
  camera(p, ins, [0, 1.655, 0.807], Z, 0.0435, 'MSCam')
  p.box(ins, 'filter-wheel-housing', [0, 1.657, 0.71], [0.121, 0.114, 0.025], amber, false)
  for (const s of sides) {
    const c: Pt = [-0.064, s < 0 ? 0.849 : 1.524, 0.628]
    p.box(mag, 'RoMAG-case', c, [0.076, 0.061, 0.062], steel)
    p.box(mag, 'RoMAG-support', off(c, X, 0.035), [0.064, 0.027, 0.071], alloy)
    p.box(mag, 'RoMAG-connector', off(c, X, -0.041), [0.009, 0.026, 0.038], foil)
    p.box(mag, 'RoMAG-sensor', c, [0.048, 0.047, 0.047], ivory, false)
    for (const d of [X, Y, Z])
      p.mesh(
        mag,
        'RoMAG-coil',
        new T.TorusGeometry(0.025, 0.0024, 6, 24),
        c,
        amber,
        false,
      ).quaternion.setFromUnitVectors(vec(Z), vec(d))
  }
  p.box(weather, 'MCS-boom', [0.141, 1.53, 0.65], [0.28, 0.017, 0.026], bronze)
  p.axis(weather, 'MCS-wind', [0.255, 1.535, 0.65], Y, 0.029, 0.067, ivory)
  p.axis(weather, 'MCS-anemometer-post', [0.255, 1.58, 0.65], Y, 0.006, 0.061, alloy)
  for (let j = 0; j < 3; j++) {
    const theta = (tau * j) / 3,
      d: Pt = [Math.cos(theta), 0, Math.sin(theta)]
    p.axis(
      weather,
      'MCS-wind-probe',
      off([0.255, 1.588, 0.65], d, 0.023),
      d,
      0.0055,
      0.042,
      steel,
    )
  }
  p.axis(weather, 'MCS-microphone', [0.201, 1.553, 0.65], Z, 0.016, 0.037, alloy)
  p.axis(weather, 'MCS-grille', [0.201, 1.553, 0.671], Z, 0.013, 0.006, carbon)
  p.box(
    weather,
    'MCS-pressure-and-temperature',
    [-0.429, 0.601, 0.258],
    [0.043, 0.079, 0.095],
    ivory,
  )
  for (let j = 0; j < 4; j++)
    p.box(
      weather,
      'MCS-louver',
      [-0.453, 0.58 + j * 0.014, 0.258],
      [0.007, 0.006, 0.071],
      steel,
    ).rotation.z = 0.2
  p.cable(
    weather,
    'MCS-lead',
    [
      [-0.413, 0.617, 0.257],
      [-0.45, 0.647, 0.277],
      [-0.415, 0.657, 0.328],
    ],
    0.004,
    black,
  )
}

function spectrometer(p: OuterProbe) {
  const g = p.c.group('marscode', vec([0.98, 0.42, 0.82]))
  const std = p.c.group('standard', vec([-0.4, 0.5, -1.15]))
  const origin: Pt = [0.306, 0.923, 0.808],
    tx: Pt = [-0.14, 0.923, 0.808 - Math.sqrt(1.7 ** 2 - 0.446 ** 2)]
  const toTarget = vec(tx).sub(vec(origin)).normalize().toArray()
  // Mirror bisects the incoming vertical ray and the outgoing ray to the rear deck.
  const normal = vec(Y).sub(vec(toTarget)).normalize().toArray()
  p.box(g, 'MarSCoDe-head', [0.306, 0.635, 0.735], [0.169, 0.291, 0.161], bronze)
  p.box(g, 'MarSCoDe-radiator', [0.306, 0.634, 0.82], [0.147, 0.226, 0.015], silver)
  for (let j = 0; j < 7; j++)
    p.box(g, 'MarSCoDe-rib', [0.306, 0.55 + j * 0.026, 0.83], [0.121, 0.005, 0.004], plate)
  p.box(g, 'MarSCoDe-saddle', [0.306, 0.68, 0.619], [0.142, 0.139, 0.108], alloy)
  p.axis(g, 'MarSCoDe-telescope', [0.306, 0.711, 0.755], Y, 0.06, 0.17, carbon, 0.069, false)
  p.axis(g, 'MarSCoDe-azimuth', [0.306, 0.828, 0.808], Y, 0.091, 0.058, amber)
  p.axis(g, 'MarSCoDe-port', [0.306, 0.858, 0.808], Y, 0.068, 0.011, black)
  p.axis(g, 'MarSCoDe-pupil', [0.306, 0.864, 0.808], Y, 0.047, 0.004, glass)
  p.axis(g, 'MarSCoDe-mirror', origin, normal, 0.071, 0.011, '#abccdb', 0.071, true, 36)
  p.ring(g, 'MarSCoDe-mirror-rim', origin, normal, 0.073, 0.004, carbon)
  for (const s of sides) {
    const point = off(origin, unit([toTarget[2], 0, -toTarget[0]]), s * 0.078)
    p.rod(g, 'MarSCoDe-stanchion', off(point, Y, -0.087), point, 0.013, alloy)
    p.rod(
      g,
      'MarSCoDe-trunnion',
      mid(origin, point, 0.92),
      mid(origin, point, 1.15),
      0.017,
      red,
    )
  }
  // Sample matrix and colors are didactic. No association between a material and a slot.
  const board: Pt = [tx[0] - 0.0205, tx[1] + 0.021, tx[2] - 0.008]
  p.box(std, 'MCCT', off(board, Z, -0.006), [0.256, 0.092, 0.016], carbon)
  for (let i = 0; i < 12; i++) {
    const c = off(off(board, X, ((i % 6) - 2.5) * 0.041), Y, (Math.floor(i / 6) - 0.5) * 0.042)
    p.axis(
      std,
      'MCCT-standard',
      off(c, Z, 0.004),
      Z,
      0.016,
      0.008,
      [ivory, '#91755f', alloy, '#b89665', '#d3ae86', silver][(i * 5 + Math.floor(i / 6)) % 6],
    )
    p.ring(std, 'MCCT-collet', off(c, Z, 0.0075), Z, 0.017, 0.0019, bronze)
  }
  p.box(std, 'MCCT-foot', [tx[0], 0.846, tx[2] - 0.008], [0.058, 0.12, 0.038], steel)
  p.box(std, 'MCCT-bracket', [tx[0], 0.796, tx[2] + 0.096], [0.063, 0.022, 0.243], alloy)
}

export function payload(p: OuterProbe) {
  radar(p)
  mast(p)
  spectrometer(p)
}
