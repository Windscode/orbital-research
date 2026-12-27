import * as THREE from 'three'
import { Part, Y, zero, type Profile } from '../modelDetail'
import { type Context, type P, step, vec } from '../modelAssembly'
import {
  alloy,
  bronze,
  carbon,
  glass,
  iron,
  sides,
  silver,
  white,
  at,
} from './structure'
import { polar, rad, turn } from './capsule'
import { descent } from './soyuzCabin'
import { aftSection, wings, control } from './soyuzService'

const dark = '#333a3f',
  quilt = '#41474d'
const nose = (tm: boolean) => (tm ? 3.38 : 3.6)

// Station visitors use the TM measurements in NASA RP-1357 §1.13.
// Each has a mated interface, a shorter forward section, the earlier
// antenna suite and a different propulsion layout. No MS interior is
// duplicated inside the station. atPort is in metres, scale in display units per metre.
export function addSoyuzTM(
  c: Context,
  id: 'tm23' | 'tm24',
  scale: number,
  atPort: P,
  forward: P,
  wing: P,
) {
  const p = new Part(id, vec(forward).multiplyScalar(-2.45).toArray())
  orbital(p, true)
  docking(p, true)
  kurs(p, true)
  descent(p, p, { variant: 'tm' })
  aftSection(p, p, true)
  control(p, true)
  wings(p, true)
  const group = p.finish(c, scale)
  const x = vec(wing).normalize(),
    y = vec(forward).normalize()
  group.quaternion.setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)),
  )
  group.position.copy(
    vec(atPort).addScaledVector(y, -nose(true)).multiplyScalar(scale),
  )
  return group
}

export function orbital(g: Part, tm: boolean) {
  const end = nose(tm),
    darkMLI = tm ? '#3b4a46' : dark
  const hull: Profile = [
    [0.35, 1],
    [0.496, 1],
    [0.545, 1.075],
    [0.691, 1.174],
    [0.836, 1.329],
    [0.963, 1.49],
    [1.077, 1.727],
    [1.116, 1.928],
    [1.128, 2.083],
    [1.129, 2.253],
    [1.119, 2.414],
    [1.083, 2.584],
    [0.998, end - 0.732],
    [0.843, end - 0.5],
    [0.713, end - 0.398],
    [0.667, end - 0.295],
    [0.638, end - 0.114],
    [0.4, end - 0.114],
  ]
  const r = (y: number) =>
    at(
      hull.slice(1, -1).map(([radius, h]) => [h, radius]),
      y,
      1,
    )
  g.add('BO', darkMLI).lathe(hull, zero, Y, 56)
  // Select seams on the thermal blankets and segment the equipment
  // covers. Keep the docking light and the entry hatch clear.
  const join = g.add('BO-seams', tm ? '#50615b' : '#52585c')
  for (let j = 0; j < 16; j++) {
    const a = ((j + 0.5) * turn) / 16
    for (let k = 2; k < hull.length - 1; k++) {
      const f = hull[k - 1],
        t = hull[k]
      if (Math.abs(Math.sin(a)) < 0.31 && t[1] < 2.18 && Math.cos(a) > 0)
        continue
      join.face(
        polar(a - 0.009, f[0] + 0.005, f[1]),
        polar(a + 0.009, f[0] + 0.005, f[1]),
        polar(a + 0.009, t[0] + 0.005, t[1]),
        polar(a - 0.009, t[0] + 0.005, t[1]),
      )
    }
  }
  for (const y of [1.249, 2.25, end - 0.755])
    join.lathe([
      [r(y - 0.009) + 0.005, y - 0.009],
      [r(y + 0.009) + 0.005, y + 0.009],
    ])
  const port = g.add('BO-window-rim', bronze)
  const pane = g.add('BO-window', glass)
  const belt = g.add('BO-fittings', alloy)
  const hatch = [0, -0.394, 0.919] as P
  const centre: P = [0, 1.601, 1.031]
  g.add('boarding-collar', iron).lathe(
    [
      [0.349, -0.11],
      [0.355, 0.017],
      [0.349, 0.039],
      [0.318, 0.046],
      [0.305, -0.034],
    ],
    centre,
    hatch,
    36,
  )
  g.add('side-hatch', carbon).tube(
    step(centre, hatch, -0.009),
    step(centre, hatch, 0.041),
    0.313,
    0.313,
    40,
  )
  port.lathe(
    [
      [0.299, 0.034],
      [0.302, 0.049],
      [0.325, 0.049],
      [0.339, 0.018],
    ],
    centre,
    hatch,
    40,
  )
  for (const a of [rad(-29), rad(90)]) {
    const y = a < 0 ? 2.124 : 2.403
    const p = polar(a, r(y) + 0.021, y),
      n = polar(a, 1, 0)
    port.lathe(
      [
        [0.131, -0.02],
        [0.131, 0.026],
        [0.171, 0.026],
        [0.177, -0.054],
      ],
      p,
      n,
      28,
    )
    pane.tube(step(p, n, -0.01), step(p, n, 0.019), 0.13, 0.13, 32)
  }
  const coupler = g.add('separation-flange', silver)
  coupler.band(1.001, 1.051, 0.35, 0.508, 40)
  for (const s of sides) {
    const a = s * rad(32)
    belt.tube(polar(a, 0.695, 1.157), polar(a, 0.821, 1.256), 0.022, 0.021, 8)
    belt.tube(polar(a, 0.817, 1.254), polar(a, 0.834, 1.329), 0.022, 0.022, 8)
  }
  if (tm) return
  // Three-colour identification flag follows the pressure body's curve.
  for (const [i, color] of [white, '#3e65a2', '#ac3830'].entries()) {
    const stripe = g.add('identification-' + i, color)
    const y = 2.714 - i * 0.075
    for (let k = 0; k < 8; k++) {
      const a = -0.18 + k * 0.045
      stripe.face(
        polar(a, r(y) + 0.012, y),
        polar(a + 0.045, r(y) + 0.012, y),
        polar(a + 0.045, r(y + 0.075) + 0.012, y + 0.075),
        polar(a, r(y + 0.075) + 0.012, y + 0.075),
      )
    }
  }
  // Tiny, texture-free lettering, read from the periscope side.
  const tag = g.add('name-patch', white),
    ink = g.add('ship-name', '#aa3a35')
  const letters = [
    '011110100000100000100000011110',
    '011110100001100001100001011110',
    '100111101001111001101001100111',
    '111110000001001110000001111110',
  ]
  const y0 = 2.331,
    px = 0.026
  for (let i = 0; i < 28; i++) {
    const a = (i - 14) * px
    tag.face(
      polar(a, r(y0) + 0.012, y0),
      polar(a + px, r(y0) + 0.012, y0),
      polar(a + px, r(y0 + 0.185) + 0.012, y0 + 0.185),
      polar(a, r(y0 + 0.185) + 0.012, y0 + 0.185),
    )
  }
  letters.forEach((bits, j) =>
    [...bits].forEach((bit, n) => {
      if (bit === '0') return
      const a = (j * 7 + (n % 6) - 13.5) * px,
        y = y0 + 0.023 + (4 - Math.floor(n / 6)) * 0.028
      const h = y + 0.028
      ink.face(
        polar(a, r(y) + 0.018, y),
        polar(a + px, r(y) + 0.018, y),
        polar(a + px, r(h) + 0.018, h),
        polar(a, r(h) + 0.018, h),
      )
    }),
  )
  // Common-type interior arrangement from ESA-HSO-COU-035, p.2.
  const divan = g.add('BO-divan', '#657d73', true),
    servant = g.add('BO-stowage', '#c9c1ac', true)
  divan.box([0.694, 1.992, 0], [0.319, 0.187, 1.067])
  divan.box([0.814, 2.26, 0], [0.157, 0.411, 0.942])
  for (let k = 0; k < 3; k++) {
    servant.box([-0.703, 1.81 + k * 0.274, 0], [0.31, 0.249, 0.846])
    g.add('drawer-pulls', iron, true).box(
      [-0.544, 1.818 + k * 0.274, 0],
      [0.021, 0.044, 0.183],
    )
  }
}

export function docking(g: Part, tm: boolean) {
  const y = nose(tm)
  const port = g.add('SSVP-plane', silver)
  port.band(y - 0.14, y, 0.4, 0.65, 48)
  const base = g.add('SSVP-band', iron)
  base.band(y - 0.163, y - 0.108, 0.416, 0.661, 48)
  if (!tm) g.add('seal', carbon).band(y - 0.003, y + 0.002, 0.422, 0.448, 40)
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) * turn) / 8
    const lock = g.add('lock-' + k, bronze)
    lock.box(polar(a, 0.545, y - 0.032), [0.106, 0.061, 0.079], a)
    lock.box(polar(a, 0.545, y - 0.02), [0.179, 0.035, 0.059], a)
    if (!tm) lock.box(polar(a, 0.535, y + 0.025), [0.063, 0.053, 0.075], a)
  }
  if (tm) return
  g.add('forward-hatch', iron).disc(y - 0.054, 0.037, 0.399)
  g.add('capture-boss', alloy).lathe([
    [0.33, y - 0.035],
    [0.299, y + 0.038],
    [0.16, y + 0.142],
    [0.039, y + 0.179],
  ])
  g.add('capture-rod', silver).tube(
    [0, y + 0.165, 0],
    [0, y + 0.512, 0],
    0.041,
    0.035,
    16,
  )
  g.add('probe-head', iron).lathe([
    [0.035, y + 0.468],
    [0.071, y + 0.492],
    [0.072, y + 0.545],
    [0.027, y + 0.58],
    [0.001, y + 0.58],
  ])
  for (let i = 0; i < 3; i++) {
    const a = (i * turn) / 3
    base.tube(
      polar(a, 0.282, y + 0.041),
      polar(a, 0.153, y + 0.288),
      0.019,
      0.013,
      8,
    )
    base.tube(
      polar(a, 0.153, y + 0.288),
      polar(a, 0.054, y + 0.115),
      0.016,
      0.017,
      8,
    )
  }
}

export function kurs(g: Part, tm: boolean) {
  const y = nose(tm)
  const strut = g.add('aerial-booms', silver)
  const drum = g.add('radio-enclosures', alloy)
  const blanket = g.add('sensor-cowl', quilt)
  // Looking down +Y towards the craft with +Z down, the two dishes are
  // above and to the right of the port (ISS064-E-055954).
  for (const [i, a] of [Math.PI, Math.PI / 2].entries()) {
    const root = polar(a, 1.077, y - 1.204),
      hinge = polar(a, 1.53, y - 0.928)
    const p = polar(a, 1.53, y - 0.549)
    strut.tube(root, hinge, 0.041, 0.031)
    strut.tube(polar(a, 0.923, y - 0.738), hinge, 0.021)
    strut.tube(hinge, p, 0.034)
    drum.tube(step(p, Y, -0.141), p, 0.08, 0.102)
    g.add('Kurs-reflector-' + i, white).lathe(
      [
        [0.013, 0],
        [0.09, 0.008],
        [0.159, 0.03],
        [0.218, 0.067],
        [0.249, 0.09],
        [0.249, 0.078],
        [0.159, 0.017],
        [0.09, -0.006],
        [0.013, -0.017],
      ],
      p,
      Y,
      32,
    )
    strut.tube(step(p, Y, 0.005), step(p, Y, 0.151), 0.012)
    drum.tube(step(p, Y, 0.137), step(p, Y, 0.176), 0.027, 0.023)
    strut.tube(
      step(p, Y, 0.145),
      polar(a, 1.53 + (i ? 0.243 : 0), y - 0.456, i ? 0 : 0.243),
      0.009,
      0.009,
      8,
    )
  }
  if (tm) {
    // The earlier 2AO-VKA and AKR antenna shapes differ from Kurs-NA.
    strut.tube([-0.63, y - 0.256, 0], [-1.145, y - 0.134, 0], 0.026)
    drum.tube([-1.145, y - 0.262, 0], [-1.145, y - 0.038, 0], 0.1, 0.174)
    blanket.box([0.494, y - 0.386, 0.463], [0.185, 0.216, 0.212])
  } else {
    const normal: P = [-0.292, 0.956, 0],
      p: P = [-0.842, y - 0.402, 0]
    blanket.tube(step(p, normal, -0.316), p, 0.207, 0.204, 28)
    g.add('AO-753A', glass).tube(p, step(p, normal, 0.012), 0.157, 0.157, 28)
    drum.lathe(
      [
        [0.154, 0],
        [0.164, 0.016],
        [0.19, 0.016],
        [0.202, -0.008],
      ],
      p,
      normal,
      24,
    )
  }
  const lamp = polar(rad(25), 0.814, y - 0.389)
  blanket.tube(step(lamp, Y, -0.221), lamp, 0.127, 0.104)
  g.add('docking-light', '#f3deb5').tube(lamp, step(lamp, Y, 0.013), 0.086)
  drum.box([0, y - 0.281, -0.744], [0.25, 0.148, 0.148])
  g.add('target-camera', glass).tube(
    [0, y - 0.212, -0.744],
    [0, y - 0.147, -0.744],
    0.066,
  )
}
