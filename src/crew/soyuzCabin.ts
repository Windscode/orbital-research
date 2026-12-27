import type { lining } from './soyuzLining'
import { Part, Y, zero, type Profile } from '../modelDetail'
import { type P, step } from '../modelAssembly'
import { alloy, bronze, carbon, glass, iron, sides, silver } from './structure'
import { polar, rad, turn } from './capsule'

// Section diameters and hatch clearances follow ESA-HSO-COU-035.
// Dome, fabric, optical devices and actuator stations are drawing estimates.
const bell: Profile = [
  [1.081, -0.991],
  [1.085, -0.889],
  [1.008, -0.15],
  [0.956, 0.295],
  [0.915, 0.453],
  [0.862, 0.583],
  [0.789, 0.69],
  [0.678, 0.803],
  [0.529, 0.905],
  [0.431, 0.954],
  [0.419, 1],
  [0.35, 1],
]
const blanket = '#353941',
  jade = '#376450',
  ochre = '#c27637'

export function descent(
  g: Part,
  landing: Part,
  variant: { variant: 'tm' } | { variant: 'ms'; lining: typeof lining },
) {
  const tm = variant.variant === 'tm'
  const skin = g.add('SA-shell', tm ? '#454e4e' : blanket)
  skin.lathe(bell)
  const seam = g.add('quilt-seams', tm ? '#505e59' : '#53565b')
  for (let k = 0; k < 20; k++) {
    const a = ((k + 0.5) * turn) / 20
    for (let j = 1; j < bell.length - 1; j++) {
      const [l, b] = bell[j - 1],
        [r, t] = bell[j]
      seam.face(
        polar(a - 0.007, l + 0.004, b),
        polar(a + 0.007, l + 0.004, b),
        polar(a + 0.007, r + 0.004, t),
        polar(a - 0.007, r + 0.004, t),
      )
    }
  }
  if (!tm) variant.lining(g, bell, skin, seam)
  g.add('BO-SA-interface', alloy).band(0.956, 0.995, 0.35, 0.444)
  g.add('transfer-lid', iron).disc(0.96, 0.026, 0.348, 40)
  g.add('lower-seam', bronze).band(-0.991, -0.943, 1.069, 1.087, 48)
  g.add('heat-shield', '#544237').lathe([
    [0.001, -1.1],
    [0.338, -1.099],
    [0.632, -1.087],
    [0.929, -1.057],
    [1.066, -1.022],
    [1.081, -0.991],
    [1.034, -0.971],
    [0.001, -0.967],
  ])
  for (const s of sides) {
    const a = s * rad(81),
      p = polar(a, 0.996, 0.172),
      n = polar(a, 0.991, 0.135)
    g.add('SA-window-ring', iron).lathe(
      [
        [0.129, -0.021],
        [0.129, 0.031],
        [0.149, 0.039],
        [0.164, 0.023],
        [0.17, -0.034],
      ],
      p,
      n,
      32,
    )
    g.add('SA-window', glass).tube(
      step(p, n, 0.009),
      step(p, n, 0.029),
      0.127,
      0.127,
      32,
    )
  }
  const loom = g.add('periscope-cable', ochre)
  const optics = g.add('VSK-optics', jade)
  const plate = g.add('VSK-mount', alloy)
  const shield = g.add('feedthrough-blanket', '#685e50')
  const glassware = g.add('VSK-glass', glass)
  shield.box([0, -0.551, 1.061], [0.36, 0.67, 0.158], 0, -0.118)
  plate.box([0, -0.927, 1.102], [0.441, 0.141, 0.189])
  optics.tube([0, 0.026, 0.901], [0, 0.026, 1.531], 0.094, 0.071, 20)
  optics.box([0, 0.027, 1.546], [0.157, 0.183, 0.137])
  plate.tube([0, 0.026, 1.003], [0, 0.026, 1.125], 0.151, 0.143, 24)
  glassware.tube([0, 0.114, 1.543], [0, 0.126, 1.543], 0.052, 0.052, 24)
  for (const s of sides) {
    loom.cable(
      [
        [s * 0.215, -0.964, 1.101],
        [s * 0.21, -0.401, 1.041],
        [s * 0.199, -0.122, 0.997],
        [s * 0.186, 0.318, 0.946],
        [s * 0.175, 0.605, 0.853],
        [s * 0.155, 0.827, 0.655],
        [s * 0.082, 0.964, 0.449],
      ],
      0.016,
    )
    plate.box([s * 0.21, -0.418, 1.069], [0.081, 0.07, 0.06])
  }
  const hatch = landing.add('chute-covers', iron)
  const bands = landing.add('chute-rim', bronze)
  for (const s of sides) {
    const pos: P = [0, 0.688, s * 0.782],
      normal: P = [0, 0.661, s * 0.7504]
    const r = s === 1 ? 0.179 : 0.137
    hatch.tube(
      step(pos, normal, -0.029),
      step(pos, normal, 0.025),
      r * 1.123,
      r,
      32,
    )
    bands.lathe(
      [
        [r, 0.005],
        [r + 0.004, 0.029],
        [r + 0.014, 0.023],
        [r + 0.024, -0.033],
      ],
      pos,
      normal,
      32,
    )
    if (tm) continue
    const p: P = [0, 0.456, s * 0.521]
    const bin = landing.add(
      s === 1 ? 'main-chute' : 'reserve-chute',
      '#c7c3ae',
      true,
    )
    bin.tube(
      step(p, normal, -0.156),
      step(pos, normal, -0.076),
      r * 1.07,
      r,
      24,
    )
    for (const offset of [-0.093, 0.074]) {
      const centre = step(p, normal, offset)
      landing
        .add('pack-bands', iron, true)
        .tube(
          step(centre, normal, -0.009),
          step(centre, normal, 0.009),
          r * 1.071,
          r * 1.071,
          24,
        )
    }
  }
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) * turn) / 4,
      p = polar(a, 1.073, -0.721)
    landing.add('descent-boss', carbon).box(p, [0.152, 0.142, 0.067], a)
    for (const sign of sides) {
      const jet = landing.add('peroxide-' + i + '-' + sign, iron)
      const n = polar(a, 0.918, 0, 0.396 * sign)
      const q = polar(a, 1.127, -0.721, 0.037 * sign)
      jet.tube(step(q, n, -0.045), q, 0.023, 0.027, 12)
      landing
        .add('peroxide-port', carbon)
        .tube(q, step(q, n, 0.003), 0.019, 0.019, 12)
    }
  }
  if (tm) return
  const floor = landing.add('instrument-floor', alloy, true)
  floor.band(-0.882, -0.849, 0.605, 0.674, 48)
  floor.band(-0.882, -0.849, 0.881, 0.93, 48)
  floor.band(-0.675, -0.652, 0.662, 0.694, 48)
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) * turn) / 6
    for (const s of sides)
      floor.tube(
        polar(a, 0.67, -0.865, s * 0.083),
        polar(a, 0.896, -0.865, s * 0.083),
        0.014,
      )
    floor.tube(polar(a, 0.653, -0.857), polar(a, 0.682, -0.659), 0.012)
    const rocket = landing.add('touchdown-' + i, '#676e6d', true)
    const p = polar(a, 0.772, -0.951)
    floor.lathe(
      [
        [0.068, 0],
        [0.096, 0],
        [0.096, 0.043],
        [0.066, 0.043],
      ],
      step(p, Y, 0.081),
      Y,
      20,
    )
    rocket.lathe(
      [
        [0.014, 0],
        [0.077, 0],
        [0.058, 0.069],
        [0.068, 0.103],
        [0.068, 0.284],
        [0.05, 0.311],
        [0.002, 0.311],
      ],
      p,
      Y,
      20,
    )
    landing
      .add('motor-end', carbon, true)
      .tube(step(p, Y, -0.003), step(p, Y, 0.007), 0.057, 0.057, 16)
  }
  plate.tube([0, 0.026, 0.767], [0, 0.026, 0.936], 0.122, 0.089)
}
