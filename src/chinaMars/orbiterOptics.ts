import {
  type Pt,
  X,
  Y,
  Z,
  off,
  vec,
  alloy,
  silver,
  foil,
  bronze,
  carbon,
  black,
  white,
  lens,
} from '../esaProbeParts'
import { OuterProbe, sides } from '../outerProbeParts'

// Li et al. 2022, Fig. 2(a) and Table I. Lengths below are physical units.
// The PAN line length and CCD2 stagger are the optical estimates. The coloured
// lines are thickened and separated for reading, not a pixel-by-pixel mask.
const line = 6144 * 8.75e-6
const stagger = 4.64 * Math.tan((0.47 * Math.PI) / 180)
const panY = 0.258
const detectorZ = 1.211

export function focalPlane(p: OuterProbe) {
  const g = p.c.group('hiric-fpa', vec([0.45, 1.51, 1.22]))
  const at = (x: number, y: number, z: number): Pt => [x, panY + y, detectorZ + z]
  p.box(g, 'HiRIC-focal-carrier', at(0, 0, -0.008), [0.189, 0.091, 0.008], '#486063', false)
  p.box(g, 'HiRIC-focal-mask', at(0, 0, -0.003), [0.177, 0.083, 0.003], carbon, false)
  for (const s of sides) {
    p.box(g, 'HiRIC-focal-edge', at(0, s * 0.044, -0.003), [0.189, 0.003, 0.004], silver, false)
    p.box(g, 'HiRIC-focal-edge', at(0.093 * s, 0, -0.003), [0.003, 0.091, 0.004], silver, false)
    const x = 0.062 * s
    p.box(g, 'HiRIC-CMOS-package', at(x, -0.021, -0.001), [0.039, 0.029, 0.002], silver, false)
    p.box(
      g,
      s > 0 ? 'HiRIC-CMOS-A' : 'HiRIC-CMOS-B',
      at(x, -0.021, 0.0006),
      [0.034, 0.026, 0.0016],
      '#225267',
      false,
    )
    p.tiles(
      g,
      'HiRIC-CMOS-grid',
      at(x, -0.021, 0.0015),
      0.034,
      0.026,
      8,
      6,
      0.929,
      0.909,
      '#446d7c',
      false,
    )
    for (const v of sides)
      p.axis(
        g,
        'HiRIC-screw',
        at(0.089 * s, 0.039 * v, -0.001),
        Z,
        0.0018,
        0.004,
        bronze,
        0.0018,
        false,
        8,
      )
  }
  for (const [i, x] of [0.0522, 0, -0.0522].entries()) {
    const y = (i === 1 ? -0.5 : 0.5) * stagger
    p.box(g, 'HiRIC-CCD-base', at(x, y, -0.001), [0.056, 0.027, 0.002], black, false)
    const strips = [
      ['PAN', '#cccdd0'],
      ['NIR', '#fac68d'],
      ['R', '#df584d'],
      ['G', '#5fac7e'],
      ['B', '#508ed7'],
    ]
    for (const [k, [band, color]] of strips.entries()) {
      p.box(
        g,
        'HiRIC-CCD' + (i + 1) + '-' + band,
        at(x, y + 0.01 - 0.005 * k, 0.00052),
        [line, k === 0 ? 0.0038 : 0.00285, 0.00093],
        color,
        false,
      )
    }
    p.tiles(
      g,
      'HiRIC-readout-contacts',
      at(x, y - 0.0144, 0.00038),
      0.053,
      0.0033,
      38,
      1,
      0.59,
      0.95,
      foil,
      false,
    )
  }
}

// CIOMP describes an unobstructed off-axis system. Its 4.64 m / 12 entrance
// pupil is an *effective* aperture. The baffle rim, frame and fold locations
// are illustrative. Do not draw an on-axis secondary in the entrance.
export function closeCamera(p: OuterProbe) {
  const g = p.c.group('instruments', vec([0.58, 0.11, 1.68]))
  const at = (z: number): Pt => [0, -0.139, z]
  const pupil = 4.64 / 12 / 2
  p.box(g, 'HiRIC-deck', [0, -0.454, 1.408], [0.719, 0.049, 0.58], silver)
  p.box(g, 'HiRIC-interior', [0, -0.022, 1.307], [0.575, 0.653, 0.17], carbon, false)
  p.box(g, 'HiRIC-truss-plate', [0, 0.318, 1.398], [0.548, 0.045, 0.487], alloy)
  for (const s of sides) {
    p.box(g, 'HiRIC-control', [s * 0.309, 0.135, 1.367], [0.084, 0.359, 0.347], foil)
    for (const y of [0.021, 0.133, 0.246])
      p.box(g, 'HiRIC-board', [s * 0.314, y, 1.369], [0.084, 0.012, 0.327], bronze)
    p.rod(
      g,
      'HiRIC-CFRP',
      [s * 0.193, 0.057, 1.416],
      [s * 0.291, 0.297, 1.56],
      0.017,
      black,
      false,
    )
    p.rod(
      g,
      'HiRIC-truss',
      [s * 0.303, 0.293, 1.262],
      [s * 0.303, -0.43, 1.579],
      0.011,
      carbon,
      false,
    )
    p.rod(
      g,
      'HiRIC-truss',
      [s * 0.303, -0.43, 1.238],
      [s * 0.303, 0.296, 1.553],
      0.011,
      carbon,
      false,
    )
    p.rod(
      g,
      'HiRIC-saddle',
      [s * 0.234, -0.427, 1.602],
      [s * 0.18, -0.287, 1.602],
      0.013,
      silver,
    )
  }
  p.blanket(g, [0, 0.227, 1.639], Z, 0.532, 0.188, foil)
  p.profile(
    g,
    'HiRIC-baffle',
    at(1.421),
    Z,
    [
      [0.247, 0],
      [0.257, 0.041],
      [0.257, 0.351],
      [0.252, 0.359],
      [0.235, 0.359],
      [0.235, 0],
    ],
    '#384650',
    40,
  )
  for (const t of [1.447, 1.562, 1.751]) p.ring(g, 'HiRIC-band', at(t), Z, 0.257, 0.008, alloy)
  for (let i = 0; i < 6; i++) {
    const z = 1.446 + i * 0.057
    p.profile(
      g,
      'HiRIC-vane',
      at(z),
      Z,
      [
        [0.238, 0],
        [0.202 + i * 0.004, 0.007],
        [0.237, 0.009],
      ],
      black,
      36,
    )
  }
  p.axis(g, 'HiRIC-pupil-stop', at(1.423), Z, 0.228, 0.014, black, 0.228, true, 32)
  p.axis(g, 'HiRIC-effective-pupil', at(1.43), Z, pupil, 0.005, '#2a4957', pupil, true, 48)
  p.ring(g, 'HiRIC-field-edge', at(1.435), Z, 0.187, 0.003, lens)
  p.ring(g, 'HiRIC-lip', at(1.782), Z, 0.245, 0.006, silver)
  for (let i = 0; i < 6; i++) {
    const d = (i * Math.PI) / 3
    p.axis(
      g,
      'HiRIC-baffle-pin',
      [0.244 * Math.cos(d), -0.139 + 0.244 * Math.sin(d), 1.784],
      Z,
      0.006,
      0.011,
      foil,
      0.006,
      true,
      8,
    )
  }
}

export function otherOptics(p: OuterProbe) {
  // Independent MoRIC imager near the HiRIC bay. It is distinct from
  // the two smaller CMOS detectors of the HiRIC focal plane.
  const g = p.c.group('moric', vec([-1, 0.62, 1.48]))
  const at = (z: number): Pt => [-0.664, 0.309, z]
  p.box(g, 'MoRIC-assembly', at(1.439), [0.199, 0.204, 0.169], carbon)
  p.box(g, 'MoRIC-shelf', off(at(1.493), Y, -0.108), [0.232, 0.014, 0.252], silver)
  p.axis(g, 'MoRIC-baffle', at(1.578), Z, 0.061, 0.128, foil, 0.077)
  for (const z of [1.545, 1.637])
    p.ring(g, 'MoRIC-band', at(z), Z, z > 1.6 ? 0.078 : 0.065, 0.005, bronze)
  p.profile(
    g,
    'MoRIC-hood',
    at(1.642),
    Z,
    [
      [0.061, 0],
      [0.09, 0.081],
      [0.083, 0.081],
      [0.055, 0.007],
    ],
    foil,
    28,
  )
  p.axis(g, 'MoRIC-stop', at(1.651), Z, 0.058, 0.008, black)
  p.axis(g, 'MoRIC-lens', at(1.656), Z, 0.041, 0.004, lens)
  p.ring(g, 'MoRIC-front', at(1.725), Z, 0.087, 0.004, alloy)
  for (const s of sides)
    p.box(g, 'MoRIC-socket', off(at(1.537), X, s * 0.078), [0.022, 0.059, 0.029], bronze)

  const h = p.c.group('mms', vec([-1.29, -0.54, 1.23]))
  const pos = (x: number, y: number, z: number): Pt => [-1.075 + x, -0.339 + y, 1.301 + z]
  p.box(h, 'MMS-support', pos(0, -0.113, -0.053), [0.314, 0.021, 0.316], silver)
  p.box(h, 'MMS-cover', pos(0, 0, -0.044), [0.279, 0.224, 0.271], carbon)
  p.box(h, 'MMS-hood', pos(0, 0.056, 0.13), [0.243, 0.077, 0.163], alloy)
  p.box(h, 'MMS-off-axis-window', pos(0, 0.056, 0.212), [0.219, 0.053, 0.005], black)
  p.box(h, 'MMS-coating', pos(0, 0.056, 0.215), [0.192, 0.021, 0.002], '#385568')
  p.box(h, 'MMS-cooler', pos(-0.052, -0.059, 0.122), [0.142, 0.068, 0.088], foil)
  p.ball(h, 'MMS-housing', pos(0.074, -0.039, 0.087), 0.051, bronze)
  p.cable(
    h,
    'MMS-ribbon',
    [
      pos(-0.109, -0.056, 0.128),
      pos(-0.163, -0.081, 0.091),
      pos(-0.157, 0.069, -0.067),
      pos(-0.13, 0.017, -0.12),
    ],
    0.008,
    white,
  )
}
