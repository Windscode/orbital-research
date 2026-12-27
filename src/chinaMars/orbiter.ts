import * as T from 'three'
import { type ModelBuilderContext } from '../modelTypes'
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
import { OuterProbe, sides, tau } from '../outerProbeParts'
import { radar, magnetometer, particles } from './fields'
import { closeCamera, focalPlane, otherOptics } from './orbiterOptics'
import { arrays, communications } from './orbiterDeployables'

// Tianwen-1 Mars orbiter, survey configuration after separation. Metres.
// [X,Y,Z]display = [-Ysc,+Xsc,+Zsc]. The remote-sensing face looks down +Z.
// The mission frame is right-handed. No Sun, Earth or inertial epoch is implied.
const radius = 1.89
const half = radius * Math.sqrt(0.75)
const edge = (angle: number, r: number, y: number): Pt => [
  Math.sin(angle) * r,
  y,
  Math.cos(angle) * r,
]
const corner = (i: number, y: number) => edge((i * tau) / 6, radius, y)

function decks(p: OuterProbe) {
  const g = p.c.group('body', vec([-0.47, 0.7, -0.38]))
  const sheet: T.Shape = new T.Shape()
  for (let i = 0; i < 7; i++) {
    const [x, , z] = corner(i, 0)
    if (!i) sheet.moveTo(x, -z)
    else sheet.lineTo(x, -z)
  }
  for (const s of sides) {
    const mask = sheet.clone()
    const opening = new T.Path()
    opening.absarc(0, 0, s > 0 ? 0.859 : 1.298, 0, tau, true)
    mask.holes.push(opening)
    const geo = new T.ExtrudeGeometry(mask, {
      depth: 0.037,
      bevelEnabled: false,
      curveSegments: 26,
    })
    p.mesh(
      g,
      s > 0 ? 'lander-side-deck' : 'LV-side-deck',
      geo,
      [0, s > 0 ? 0.638 : -0.675, 0],
      s > 0 ? '#d8ac58' : bronze,
    ).rotation.x = -Math.PI / 2
  }
  const stiffeners: [Pt, Pt][] = []
  for (let i = 0; i < 6; i++) {
    const angle = ((i + 0.5) * tau) / 6
    const normal = edge(angle, 1, 0)
    const panel = (start: number, end: number, bottom: number, top: number) => {
      const origin = off(
        edge(angle, half - 0.015, (bottom + top) / 2),
        [Math.cos(angle), 0, -Math.sin(angle)],
        (start + end) / 2,
      )
      p.box(g, 'hex-wall', origin, [end - start, top - bottom, 0.03], bronze).rotation.y = angle
      const centre = off(origin, normal, 0.016)
      const horizontal: Pt = [Math.cos(angle), 0, -Math.sin(angle)]
      const seams = end - start > 1 ? 3 : 1
      const w = (end - start) / seams
      for (let j = 0; j < seams; j++) {
        const c = off(centre, horizontal, w * (j + 0.5 - seams * 0.5))
        p.blanket(
          g,
          c,
          normal,
          w - 0.016,
          top - bottom - 0.013,
          (j + i) % 3 === 0 ? '#c88737' : (j + i) % 3 === 1 ? '#daa344' : '#e3b159',
        )
        if (seams > 1) {
          const seam = off(off(c, horizontal, w * 0.5), normal, 0.008)
          stiffeners.push([off(seam, Y, bottom), off(seam, Y, top)])
          const buckle = off(seam, Y, 0.529)
          p.box(g, 'MLI-latch', buckle, [0.038, 0.055, 0.013], silver).rotation.y = angle
        }
      }
    }
    const e = radius / 2
    if (i === 0 || i === 5) {
      // The front vertex is cut back for the open HiRIC bay.
      const spans = i === 0 ? [-e, -e + 0.486, e] : [-e, e - 0.486, e]
      panel(i === 0 ? spans[1] : spans[0], i === 0 ? spans[2] : spans[1], -0.64, 0.64)
      const [a, b] = i === 0 ? spans.slice(0, 2) : spans.slice(1)
      panel(a, b, -0.64, -0.527)
      panel(a, b, 0.451, 0.64)
    } else panel(-e, e, -0.64, 0.64)
    for (const s of sides) {
      stiffeners.push([corner(i, s * 0.649), corner(i + 1, s * 0.649)])
    }
    if (i !== 0) stiffeners.push([corner(i, -0.653), corner(i, 0.653)])
    const a = angle + tau / 12
    stiffeners.push([edge(a, 0.866, 0.679), edge(a, radius - 0.025, 0.679)])
    const start = edge(angle, 1.337, 0.677),
      end = edge(angle, half - 0.013, 0.677)
    stiffeners.push([start, end])
    p.box(
      g,
      'MLI-access-panel',
      edge(angle, 1.153, 0.68),
      [0.437, 0.01, 0.262],
      i % 2 ? '#c39041' : '#e3ba67',
    ).rotation.y = angle
    p.box(
      g,
      'MLI-access-strip',
      edge(angle, 1.037, 0.688),
      [0.378, 0.007, 0.021],
      bronze,
    ).rotation.y = angle
    p.box(
      g,
      'deck-doubler',
      edge(angle, 1.327, 0.678),
      [0.123, 0.014, 0.134],
      alloy,
    ).rotation.y = angle
    p.axis(g, 'deck-fastener', edge(angle, 1.327, 0.693), Y, 0.022, 0.024, foil)
  }
  p.spars(g, 'load-edges', stiffeners, 0.009, '#bb9b67')
  for (const s of sides) {
    p.box(g, 'optical-bay-wall', [s * 0.419, -0.04, 1.38], [0.026, 1.025, 0.566], carbon)
    p.box(g, 'optical-bay-rail', [s * 0.401, -0.04, 1.645], [0.018, 1.019, 0.025], alloy)
    p.box(g, 'optical-bay-sill', [0, s * 0.487 - 0.04, 1.39], [0.839, 0.031, 0.546], carbon)
  }
}

function loadPath(p: OuterProbe) {
  const g = p.c.group('separation', vec([-0.21, 1.62, -0.24]))
  // Hollow conical shell with separate lower and upper load rings.
  p.profile(
    g,
    'central-load-cone',
    [0, 0, 0],
    Y,
    [
      [1.291, -0.772],
      [0.85, 0.661],
      [0.814, 0.661],
      [1.255, -0.772],
    ],
    '#545560',
    48,
  )
  p.profile(
    g,
    'separation-ring',
    [0, 0.686, 0],
    Y,
    [
      [0.864, -0.056],
      [0.864, 0.043],
      [0.797, 0.043],
      [0.797, -0.056],
    ],
    silver,
    48,
  )
  p.profile(
    g,
    'LV-ring',
    [0, -0.734, 0],
    Y,
    [
      [1.3, 0.072],
      [1.335, -0.063],
      [1.274, -0.063],
      [1.24, 0.072],
    ],
    alloy,
    48,
  )
  const bars: [Pt, Pt][] = []
  for (let i = 0; i < 24; i++) {
    const t = (i * tau) / 24
    bars.push([edge(t, 0.824, 0.647), edge(t, 1.253, -0.79)])
    bars.push([edge(t, 1.305, -0.675), edge(t, 1.338, -0.785)])
    p.axis(
      g,
      'ring-socket',
      edge(t, 0.833, 0.731),
      Y,
      0.018,
      0.012,
      i % 3 ? bronze : black,
      0.018,
      true,
      8,
    )
    if (i % 6 === 0) {
      p.box(
        g,
        'separation-bracket',
        edge(t, 0.921, 0.741),
        [0.142, 0.138, 0.116],
        alloy,
      ).rotation.y = t
      p.axis(g, 'separation-pin', edge(t, 0.929, 0.819), Y, 0.039, 0.037, foil)
    }
  }
  p.spars(g, 'cone-reinforcement', bars, 0.014, silver)
  for (const [r, y] of [
    [0.851, 0.72],
    [1.316, -0.727],
    [1.336, -0.794],
  ])
    p.ring(g, 'interface-flange', [0, y, 0], Y, r, 0.014, foil)
}

function propellant(p: OuterProbe) {
  const g = p.c.group('tank', vec([-0.81, -1.16, -0.73]))
  for (const u of sides)
    for (const v of sides) {
      const c: Pt = [u * 0.505, -0.482, v * 0.505]
      p.ball(g, 'surface-tension-tank', c, 0.465, '#949e9f', false).scale.y = 1.22
      p.ring(g, 'tank-joint', c, Y, 0.465, 0.012, silver)
      for (const y of [-0.21, 0.21])
        p.ring(g, 'tank-band', off(c, Y, y), Y, 0.433, 0.016, bronze)
      p.axis(g, 'tank-boss', off(c, Y, -0.572), Y, 0.044, 0.048, foil)
      p.cable(
        g,
        'tank-outlet',
        [
          off(c, Y, -0.595),
          [u * 0.487, -1.11, v * 0.477],
          [u * 0.209, -0.98, v * 0.267],
          [u * 0.081, -0.821, v * 0.11],
        ],
        0.011,
        u > 0 ? silver : bronze,
      )
      p.rod(
        g,
        'tank-support',
        off(c, Y, 0.261),
        [u * 0.71, 0.086, v * 0.69],
        0.026,
        alloy,
        false,
      )
    }
  for (const s of sides) {
    const c: Pt = [s * 0.38, 0.231, 0]
    p.ball(g, 'pressure-bottle', c, 0.175, carbon, false)
    p.ring(g, 'bottle-strap', c, Y, 0.175, 0.012, silver)
    p.cable(
      g,
      'regulator-line',
      [
        off(c, X, -s * 0.164),
        [s * 0.159, 0.205, 0.125],
        [s * 0.112, 0.083, 0.125],
        [s * 0.364, 0.044, 0.376],
      ],
      0.009,
      bronze,
    )
  }
}

function propulsion(p: OuterProbe) {
  const g = p.c.group('propulsion', vec([0.43, -1.75, 0.42]))
  const down: Pt = [0, -1, 0]
  for (const [y, r, h, col] of [
    [-0.496, 0.125, 0.323, carbon],
    [-0.698, 0.089, 0.181, bronze],
    [-0.736, 0.112, 0.034, silver],
  ] as const)
    p.axis(g, 'main-engine-assembly', [0, y, 0], Y, r, h, col, r, false)
  p.profile(
    g,
    'TW1-3000N',
    [0, -0.769, 0],
    down,
    [
      [0.083, 0],
      [0.069, 0.062],
      [0.111, 0.191],
      [0.222, 0.409],
      [0.259, 0.508],
      [0.244, 0.508],
      [0.209, 0.411],
      [0.098, 0.191],
      [0.055, 0.062],
      [0.07, 0],
    ],
    '#59626b',
    32,
  )
  p.axis(g, '3000N-throat', [0, -0.795, 0], Y, 0.071, 0.014, black)
  for (const [r, y] of [
    [0.105, -0.926],
    [0.174, -1.076],
    [0.251, -1.273],
  ])
    p.ring(g, 'nozzle-bead', [0, y, 0], Y, r, 0.006, silver)
  // Documented complement (8 and 12). Locations and direction sets are
  // schematic, not coefficients for a thrust or plume calculations model.
  for (const s of sides)
    for (const v of sides) {
      const base: Pt = [1.25 * s, -0.513, 1.174 * v]
      p.box(g, 'ACS-module', base, [0.287, 0.194, 0.167], alloy).rotation.y = Math.atan2(
        s * 0.5,
        v * 0.866,
      )
      const jet = (start: Pt, dir: Pt, large = false) => {
        const r = large ? 0.048 : 0.026,
          axis = unit(dir)
        p.axis(
          g,
          'ACS-solenoid',
          off(start, axis, r * 0.7),
          axis,
          r * 0.79,
          r * 1.55,
          bronze,
          r * 0.79,
          true,
          10,
        )
        const nozzle = off(start, axis, r * 1.45)
        p.profile(
          g,
          large ? 'TW1-120N' : 'TW1-25N',
          nozzle,
          axis,
          [
            [r * 0.413, 0],
            [r * 0.36, r * 0.42],
            [r, r * 2.03],
            [r * 0.88, r * 2.03],
            [r * 0.315, r * 0.42],
          ],
          silver,
          12,
        )
        p.axis(
          g,
          'jet-throat',
          off(nozzle, axis, r * 0.67),
          axis,
          r * 0.411,
          0.002,
          black,
          r * 0.411,
          true,
          10,
        )
      }
      for (const u of sides)
        jet(
          off(base, [0.866 * u, -0.26, -u * s * v * 0.5], 0.066),
          [0.29 * s, -1, 0.19 * v],
          true,
        )
      jet(off(base, Z, 0.043 * v), [0.1 * s, 0.43, 0.96 * v])
      jet(off(base, X, 0.107 * s), [s, 0, 0.22 * v])
      jet(off(base, Y, 0.084), [0.26 * s, 0.855, 0.74 * v])
    }
}

function avionics(p: OuterProbe) {
  const g = p.c.group('avionics', vec([-0.82, 0.05, -1.07]))
  for (let i = 0; i < 6; i++) {
    const t = ((i + 0.5) * tau) / 6
    const n = edge(t, 1, 0)
    const at = (r: number, y: number) => edge(t, r, y)
    p.box(
      g,
      'avionics-panel',
      at(1.311, 0.139),
      [0.679, 0.927, 0.036],
      alloy,
      false,
    ).rotation.y = t
    for (let j = 0; j < 3; j++) {
      if (i === 0 && j === 0) continue
      const y = -0.151 + j * 0.273
      p.box(
        g,
        'E-box',
        at(1.437, y),
        [0.528, 0.238, 0.224],
        j === 0 ? carbon : j === 1 ? bronze : '#517275',
        false,
      ).rotation.y = t
      p.box(g, 'E-box-bezel', at(1.553, y), [0.514, 0.217, 0.012], silver, false).rotation.y = t
      p.tiles(
        g,
        'E-box-interfaces',
        at(1.56, y),
        0.426,
        0.129,
        6,
        3,
        0.81,
        0.68,
        black,
        false,
      ).rotation.y = t
    }
    if (i % 3 === 1) {
      p.axis(g, 'flywheel', at(1.213, 0.35), n, 0.138, 0.171, carbon, 0.138, false)
      p.axis(g, 'wheel-flange', at(1.122, 0.35), n, 0.156, 0.023, silver, 0.156, false)
    }
  }
}

export function buildTianwen(c: ModelBuilderContext) {
  const p = new OuterProbe(c)
  decks(p)
  loadPath(p)
  arrays(p)
  communications(p)
  propulsion(p)
  propellant(p)
  avionics(p)
  closeCamera(p)
  otherOptics(p)
  focalPlane(p)
  radar(p)
  magnetometer(p)
  particles(p)
}
