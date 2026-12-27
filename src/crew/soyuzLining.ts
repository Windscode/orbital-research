import {
  Part,
  type Detail,
  type Profile,
  cross,
  reference,
} from '../modelDetail'
import type { P } from '../modelAssembly'
import { alloy, bronze, iron, silver, carbon, sides } from './structure'
import { turn, polar, rad } from './capsule'
import { openBore } from './pressurePort'

// The colours, angles of cloth seams, fasteners and handholds interpret
// the TMA trainer photograph. No as-flown MS-18 upholstery data are known.
export function lining(g: Part, profile: Profile, skin: Detail, seam: Detail) {
  const cloth = ['#7e9993', '#849f96', '#91a9a0'].map((c, i) =>
    g.add('upholstery-' + i, c),
  )
  const recess = g.add('quilt-underlay', '#425956')
  const ribbon = g.add('cloth-binding', '#ebe5d1')
  const base = g.add('window-shroud', '#c2c4b0')
  const plate = g.add('inside-fittings', alloy)
  const stop = g.add('grips', '#c56339')
  const bolt = g.add('retainers', bronze)
  const seal = g.add('gasket', carbon)
  const rim = g.add('inner-rim', silver)
  const lock = g.add('door-lock', iron)
  const radius = (y: number) => {
    const i = profile.findIndex(([_, t]) => t > y)
    const [a, b] = profile[i - 1],
      [c, d] = profile[i]
    return a + ((c - a) * (y - b)) / (d - b)
  }
  // Both surfaces stop at the hatch coaming. Keep an underlay visible
  // between each pair of independent meridional panels.
  const levels = [-0.78, -0.38, -0.02, 0.37, 0.65, 0.862]
  recess.lathe(
    levels.flatMap((y, i) => [
      ...(i === 0
        ? []
        : profile
            .filter(([_, v]) => v > levels[i - 1] && v < y)
            .map(([r, t]) => [r - 0.024, t] as [number, number])),
      [radius(y) - 0.024, y] as [number, number],
    ]),
  )
  const width = turn / 16
  for (let k = 0; k < 16; k++) {
    for (let j = 0; j < levels.length - 1; j++) {
      const fabric = cloth[(k + (j % 2)) % 3]
      const at = (u: number, v: number) => {
        const y = levels[j] + 0.004 + (levels[j + 1] - levels[j] - 0.008) * v
        const puff = Math.sin(u * Math.PI) * Math.sin(v * Math.PI)
        return polar(
          width * (k - 0.5 + u) + 0.004 * (1 - 2 * u),
          radius(y) - 0.045 - 0.018 * puff,
          y,
        )
      }
      // Folded hems go back to the dark backing layer. Limit the outward
      // return to the gap between the cloth and pressure shell.
      const hem = (p: P): P => [
        p[0] * (1 + 0.025 / Math.hypot(p[0], p[2])),
        p[1],
        p[2] * (1 + 0.025 / Math.hypot(p[0], p[2])),
      ]
      for (let x = 0; x < 5; x++)
        for (let y = 0; y < 4; y++) {
          const a = x / 5,
            b = (x + 1) / 5,
            c = y / 4,
            d = (y + 1) / 4
          fabric.face(at(a, c), at(a, d), at(b, d), at(b, c))
          if (x === 0)
            fabric.face(at(a, c), hem(at(a, c)), hem(at(a, d)), at(a, d))
          if (x === 4)
            fabric.face(at(b, d), hem(at(b, d)), hem(at(b, c)), at(b, c))
          if (y === 0)
            fabric.face(at(b, c), hem(at(b, c)), hem(at(a, c)), at(a, c))
          if (y === 3)
            fabric.face(at(a, d), hem(at(a, d)), hem(at(b, d)), at(b, d))
        }
      if (j === 1 && (k === 3 || k === 13 || k === 8)) {
        // A short fabric loop and two reinforced attachment patches.
        const a = width * k
        const q = (t: number, r: number) => polar(a, r, -0.218, t)
        ribbon.cable(
          [
            q(-0.102, 0.958),
            q(-0.085, 0.904),
            q(0.085, 0.904),
            q(0.102, 0.958),
          ],
          0.011,
          8,
        )
        for (const sign of sides)
          stop.box(q(0.101 * sign, 0.956), [0.047, 0.067, 0.021], a)
      }
    }
  }
  for (const s of sides) {
    const a = s * rad(81),
      p = polar(a, 0.996, 0.172),
      n = polar(a, 0.991, 0.135)
    for (const wall of [skin, seam, recess, ...cloth])
      openBore(wall, p, n, 0.145)
    const u = polar(a + Math.PI / 2, 1, 0),
      v = cross(n, u)
    const pt = reference(p, u, v, n)
    // Opaque, untextured glazing. No invented views of the Earth.
    base.lathe(
      [
        [0.131, -0.023],
        [0.132, -0.098],
        [0.151, -0.113],
        [0.179, -0.11],
        [0.196, -0.089],
        [0.193, -0.05],
        [0.161, -0.028],
        [0.16, 0.013],
      ],
      p,
      n,
      40,
    )
    rim.lathe(
      [
        [0.124, 0.013],
        [0.124, -0.084],
        [0.137, -0.092],
        [0.141, -0.078],
      ],
      p,
      n,
      40,
    )
    seal.lathe(
      [
        [0.116, -0.036],
        [0.116, -0.018],
        [0.129, -0.008],
        [0.13, -0.035],
      ],
      p,
      n,
      40,
    )
    g.add('interior-glazing', '#2c5066').tube(
      pt(0, 0, -0.024),
      pt(0, 0, -0.009),
      0.124,
      0.124,
      40,
    )
    for (let i = 0; i < 12; i++) {
      const t = (turn * i) / 12,
        x = 0.164 * Math.cos(t),
        y = 0.164 * Math.sin(t)
      bolt.tube(pt(x, y, -0.108), pt(x, y, -0.118), 0.006, 0.006, 6)
    }
    const handle = [
      pt(-0.136, -0.167, -0.068),
      pt(-0.124, -0.181, -0.144),
      pt(0.124, -0.181, -0.144),
      pt(0.136, -0.167, -0.068),
    ]
    rim.cable(handle, 0.011, 10)
    stop.tube(
      pt(-0.088, -0.181, -0.144),
      pt(0.088, -0.181, -0.144),
      0.014,
      0.014,
    )
    for (const a of [-1, 1])
      plate.block(pt(0.134 * a, -0.17, -0.069), [0.054, 0.055, 0.056], u, v, n)
  }

  // The upper hatch has the measured clear opening of 700 mm. Its latch,
  // inside grip and hinge covers are illustrative, with a static closed lid.
  base.lathe([
    [0.351, 0.955],
    [0.351, 0.868],
    [0.363, 0.841],
    [0.416, 0.832],
    [0.509, 0.848],
    [0.555, 0.858],
    [0.542, 0.875],
    [0.463, 0.921],
    [0.402, 0.946],
  ])
  seal.band(0.854, 0.89, 0.341, 0.352)
  rim.band(0.831, 0.855, 0.346, 0.376)
  lock.band(0.829, 0.865, 0.418, 0.44)
  plate.disc(0.926, 0.054, 0.337)
  const door = g.add('door-panel', '#d1cfb8')
  door.disc(0.892, 0.034, 0.303)
  rim.band(0.863, 0.891, 0.281, 0.305)
  for (let i = 0; i < 16; i++) {
    const a = (turn * i) / 16
    bolt.tube(polar(a, 0.389, 0.829), polar(a, 0.389, 0.841), 0.009, 0.009, 6)
    if (i % 4 !== 2) continue
    lock.box(polar(a, 0.305, 0.862), [0.091, 0.051, 0.134], a)
    rim.tube(
      polar(a, 0.273, 0.824, -0.052),
      polar(a, 0.273, 0.824, 0.052),
      0.016,
      0.016,
      10,
    )
    bolt.box(polar(a, 0.32, 0.835), [0.041, 0.02, 0.048], a)
  }
  lock.disc(0.865, 0.035, 0.068, 24)
  rim.disc(0.843, 0.018, 0.046, 24)
  for (const s of sides) {
    const y = 0.824
    rim.tube([s * 0.04, 0.864, 0], [s * 0.081, y, 0], 0.014, 0.014)
    rim.tube([s * 0.077, y, 0], [s * 0.202, y, 0], 0.014, 0.014)
    stop.tube([s * 0.103, y, 0], [s * 0.186, y, 0], 0.019, 0.019)
    lock.box([s * 0.223, 0.868, 0], [0.065, 0.024, 0.047])
  }
}
