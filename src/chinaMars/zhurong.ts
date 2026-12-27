import * as T from 'three'
import type { ModelBuilderContext } from '../modelTypes'
import {
  type Pt,
  X,
  Y,
  Z,
  off,
  vec,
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
import { payload, mainPlate } from './instruments'
import { mobility } from './mobility'

// Metres. +Z travels forward, +X points left on board, +Y up. No inertial
// attitude or assigned Sun direction. The pose is illustrative and level.
type XZ = [number, number]
const deck: XZ[] = [
  [-0.26, -0.785],
  [0.26, -0.785],
  [0.536, -0.412],
  [0.536, 0.412],
  [0.26, 0.785],
  [-0.26, 0.785],
  [-0.536, 0.412],
  [-0.536, -0.412],
]
const fore: XZ[] = [
  [0.578, 0.122],
  [0.708, 0.038],
  [1.187, 0.07],
  [1.474, 0.176],
  [1.5, 0.585],
  [1.445, 0.803],
  [1.352, 0.884],
  [1.012, 0.794],
  [0.77, 0.691],
  [0.578, 0.491],
]
const aft: XZ[] = [
  [0.578, 0.13],
  [0.689, 0.071],
  [1.03, 0.038],
  [1.319, 0.053],
  [1.458, 0.104],
  [1.5, 0.34],
  [1.481, 0.62],
  [1.432, 0.788],
  [1.353, 0.889],
  [0.816, 0.793],
  [0.578, 0.55],
]
const ti = '#928168',
  wax = '#d68e41',
  gold = '#ddab51',
  warm = '#bc8433',
  indigo = '#143259',
  sky = '#375885'
const collectors = [0.302, -0.302]
const aperture = Math.sqrt(0.44 / (2 * Math.PI))

function skin(
  p: OuterProbe,
  g: T.Group,
  outline: XZ[],
  y: number,
  thickness: number,
  color: string,
  name: string,
  holes = false,
) {
  const shape = new T.Shape(outline.map(([x, z]) => new T.Vector2(x, -z)))
  if (holes)
    for (const z of collectors) {
      const h = new T.Path()
      h.absarc(0, -z, aperture, 0, tau, false)
      shape.holes.push(h)
    }
  const geo = new T.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    steps: 1,
    curveSegments: 24,
  })
  geo.rotateX(-Math.PI / 2)
  return p.mesh(g, name, geo, [0, y - thickness, 0], color)
}

// Clip the photovoltaic pattern into the actual panel outline. Sketch cell
// pitch and bus layout, not a cell count inferred from perspective imagery.
function cells(p: OuterProbe, g: T.Group, outline: XZ[], sx: number, sz: number, top: boolean) {
  const xyz: number[][] = [[], [], []]
  const area = top ? 0.04 : 0.042,
    dz = top ? 0.066 : 0.059
  const cross = (a: XZ, b: XZ, q: XZ) =>
    (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])
  function clip(a: XZ, b: XZ, points: XZ[]) {
    const out: XZ[] = []
    for (let i = 0; i < points.length; i++) {
      const c = points[i],
        d = points[(i + 1) % points.length],
        v = cross(a, b, c),
        w = cross(a, b, d)
      if (v >= 0) out.push(c)
      if ((v > 0 && w < 0) || (v < 0 && w > 0)) {
        const f = v / (v - w)
        out.push([c[0] + f * (d[0] - c[0]), c[1] + f * (d[1] - c[1])])
      }
    }
    return out
  }
  for (let i = 0; i < (top ? 28 : 23); i++)
    for (let j = 0; j < (top ? 24 : 15); j++) {
      const u = (top ? -0.556 : 0.577) + area * i,
        w = (top ? -0.783 : 0.033) + dz * j
      const x = u + 0.0015,
        z = w + 0.0015,
        right = u + area - 0.0015,
        end = w + dz - 0.0015
      if (
        top &&
        collectors.some(
          (cz) =>
            Math.hypot(Math.max(x, -right, 0), Math.max(z - cz, cz - end, 0)) <
            aperture + 0.013,
        )
      )
        continue
      let corners: XZ[] = [
        [x, z],
        [right, z],
        [right, end],
        [x, end],
      ]
      for (let k = 0; k < outline.length && corners.length; k++)
        corners = clip(outline[k], outline[(k + 1) % outline.length], corners)
      if (corners.length < 3) continue
      const group = xyz[(i * 17 + j * 3) % 13 < 2 ? 2 : (j + 3 * i) % 9 === 0 ? 1 : 0]
      for (let k = 2; k < corners.length; k++) {
        const pts = [corners[0], corners[k - 1], corners[k]]
        if (Math.abs(cross(...(pts as [XZ, XZ, XZ]))) < 1e-12) continue
        if (sx * sz === 1) pts.reverse()
        for (const [a, b] of pts) group.push(a * sx, mainPlate + 0.0008, b * sz)
      }
    }
  xyz.forEach((coords, k) => {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
    geo.computeVertexNormals()
    p.mesh(
      g,
      top ? 'deck-cell-field' : 'wing-cell-field',
      geo,
      [0, 0, 0],
      [indigo, sky, '#214274'][k],
    )
  })
}

function arrays(p: OuterProbe) {
  const g = p.c.group('solar', vec([0, 0.97, -0.55]))
  for (const s of sides)
    for (const z of sides) {
      const outline = z > 0 ? fore : aft
      const border: XZ[] = outline.map(([x, a]) => [s * x, z * a])
      skin(p, g, border, mainPlate, 0.017, '#658299', 'butterfly-solar-wing')
      cells(p, g, outline, s, z, false)
      const lines: [Pt, Pt][] = []
      const plane = border.map(([x, a]) => [x, mainPlate + 0.0009, a] as Pt)
      plane.forEach((a, i) => lines.push([a, plane[(i + 1) % plane.length]]))
      p.spars(g, 'wing-rim', lines, 0.0042, silver)
      for (const j of [0.175, 0.386]) {
        const joint: Pt = [0.556 * s, 0.787, z * j]
        p.box(g, 'hinge-leaf', joint, [0.113, 0.017, 0.044], ti)
        p.axis(g, 'wing-hinge', joint, Z, 0.017, 0.081, carbon)
        p.axis(g, 'hinge-lock', joint, Z, 0.019, 0.033, gold)
      }
      for (const u of [0.77, 1.119, 1.37])
        p.box(g, 'wing-contact', [s * u, 0.797, z * 0.297], [0.025, 0.004, 0.022], ti)
      p.cable(
        g,
        'panel-harness',
        [
          [s * 0.402, 0.702, z * 0.19],
          [s * 0.487, 0.723, z * 0.224],
          [s * 0.566, 0.756, z * 0.199],
          [s * 0.61, 0.777, z * 0.205],
        ],
        0.006,
        bronze,
      )
    }
}

function chassis(p: OuterProbe) {
  const g = p.c.group('body', vec([0.51, -0.11, 0.02]))
  skin(p, g, deck, mainPlate, 0.029, '#6a8198', 'near-octagonal-upper-deck', true)
  cells(p, g, deck, 1, 1, true)
  p.box(g, 'deck-extension', [0, 0.779, 0.741], [0.811, 0.031, 0.231], ti)
  p.box(g, 'wing-root-closure', [0, 0.754, 0], [0.864, 0.021, 1.134], bronze)
  p.box(g, 'floor', [0, 0.324, 0], [0.818, 0.028, 1.162], warm)
  for (const s of sides) {
    p.box(g, 'sidewall', [s * 0.405, 0.54, 0], [0.017, 0.443, 1.147], gold)
    p.box(g, 'endwall', [0, 0.54, s * 0.574], [0.815, 0.443, 0.018], foil)
    p.box(g, 'top-rail', [s * 0.406, 0.744, 0], [0.036, 0.048, 1.175], ti)
    p.box(g, 'bottom-rail', [s * 0.409, 0.338, 0], [0.019, 0.019, 1.177], bronze)
    p.box(g, 'CH1-root-support', [s * 0.473, 0.729, 0.464], [0.112, 0.048, 0.096], ti)
    for (const z of [-0.425, -0.142, 0.142, 0.425]) {
      p.blanket(
        g,
        [s * 0.414, 0.578, z],
        [s, 0, 0],
        0.267,
        0.264,
        Math.abs(z) > 0.2 ? '#d9a043' : '#c58833',
      )
      p.box(g, 'MLI-batten', [s * 0.421, 0.532, z + 0.138], [0.013, 0.38, 0.011], foil)
      for (const y of [0.464, 0.696])
        p.axis(
          g,
          'side-fastener',
          [s * 0.431, y, z + 0.129],
          X,
          0.006,
          0.013,
          silver,
          0.006,
          true,
          8,
        )
    }
    for (const x of [-0.3, 0, 0.3])
      p.blanket(
        g,
        [x, 0.526, s * 0.584],
        [0, 0, s],
        x === 0 ? 0.355 : 0.208,
        0.367,
        Math.abs(x) > 0.1 ? warm : gold,
      )
    // Front and rear fisheye pairs each have a 100 mm mechanical baseline.
    const dir = unit([0, -0.42, s])
    p.box(g, 'hazard-camera-bracket', [0, 0.672, s * 0.624], [0.177, 0.073, 0.062], bronze)
    for (const x of [-0.05, 0.05]) {
      const c: Pt = [x, 0.65, s * 0.658]
      p.axis(g, 'hazard-camera', c, dir, 0.029, 0.044, silver)
      p.axis(g, 'hazard-shade', off(c, dir, 0.022), dir, 0.026, 0.008, black)
      p.ball(g, 'hazard-fisheye', off(c, dir, 0.025), 0.018, '#203f4c')
    }
  }
  const rim = deck.map(([x, z]) => [x, mainPlate, z] as Pt)
  p.spars(
    g,
    'deck-rim',
    rim.map((pt, i) => [pt, rim[(i + 1) % rim.length]]),
    0.005,
    foil,
  )
  for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * 0.235
    for (const s of sides) {
      const w = p.box(
        g,
        'warm-electronics',
        [s * 0.183, 0.535, z],
        [0.286, 0.139, 0.207],
        s > 0 ? alloy : '#47615c',
        false,
      )
      w.userData.layer = 'equipment'
      p.box(g, 'harness-board', [s * 0.307, 0.541, z], [0.071, 0.072, 0.147], carbon, false)
      for (let j = -1; j <= 1; j++)
        p.box(
          g,
          'bus-plug',
          [s * 0.351, 0.536, z + j * 0.047],
          [0.026, 0.042, 0.032],
          foil,
          false,
        )
    }
  }
  for (const x of [-0.425, 0.425])
    p.box(g, 'forward-anchor', [x, 0.572, 0.528], [0.025, 0.13, 0.047], carbon)
  // A small plain red plate marks the location; no facsimile artwork.
  p.box(g, 'front-mark-backing', [0.024, 0.831, 0.833], [0.155, 0.106, 0.014], ti)
  p.box(g, 'front-red-panel', [0.024, 0.831, 0.843], [0.143, 0.096, 0.007], '#b43528')
}

function thermal(p: OuterProbe) {
  const g = p.c.group('thermal', vec([-0.9, 0.55, 0.12]))
  p.box(g, 'equipment-plate', [0, 0.651, 0], [0.718, 0.081, 1.102], alloy, false)
  for (const z of collectors) {
    p.axis(
      g,
      'solar-thermal-collector-window',
      [0, 0.8, z],
      Y,
      aperture,
      0.008,
      '#5d938a',
      aperture,
      true,
      56,
    )
    p.ring(g, 'collector-window-seal', [0, 0.802, z], Y, aperture + 0.006, 0.009, foil)
    p.ring(g, 'collector-frame', [0, 0.796, z], Y, aperture + 0.016, 0.006, bronze)
    p.axis(
      g,
      'solar-absorber',
      [0, 0.697, z],
      Y,
      aperture - 0.026,
      0.011,
      carbon,
      aperture - 0.026,
      false,
      48,
    )
    for (let n = 0; n < 8; n++) {
      const t = (n * tau) / 8
      p.axis(
        g,
        'collector-fastener',
        [Math.sin(t) * (aperture + 0.012), 0.811, z + Math.cos(t) * (aperture + 0.012)],
        Y,
        0.005,
        0.008,
        silver,
      )
    }
    for (const n of [-2, -1, 0, 1, 2]) {
      const x = n * 0.135
      // Demonstration cut: thermally coupled containers inside a conductive plate.
      p.box(g, 'embedded-PCM-channel', [x, 0.651, z * 0.897], [0.113, 0.084, 0.482], wax, false)
      for (const dz of [-0.203, 0.203])
        p.box(g, 'heat-spreader', [x, 0.651, z * 0.897 + dz], [0.122, 0.088, 0.012], ti, false)
    }
  }
}

function links(p: OuterProbe) {
  const g = p.c.group('antenna', vec([0.38, 1.22, -0.98]))
  const loc: Pt = [-0.173, 0.767, -0.743],
    yaw = [-0.173, 1.391, -0.743] as Pt
  p.box(g, 'rear-bracket', [-0.173, 0.763, -0.68], [0.129, 0.054, 0.219], ti)
  p.rod(g, 'rear-pole', loc, yaw, 0.021, carbon)
  for (const y of [0.812, 1.332, 1.387])
    p.axis(g, 'pole-collar', [-0.173, y, -0.743], Y, 0.031, 0.04, alloy)
  p.axis(g, 'HGA-azimuth', off(yaw, Y, 0.035), Y, 0.056, 0.086, silver)
  p.axis(g, 'HGA-pivot', off(yaw, Y, 0.102), X, 0.049, 0.164, carbon)
  for (const s of sides)
    p.axis(g, 'HGA-actuator', off(off(yaw, Y, 0.102), X, 0.087 * s), X, 0.05, 0.019, silver)
  const center: Pt = [-0.173, 1.665, -0.729],
    axis = unit([-0.2, 0.53, 1])
  p.rod(g, 'HGA-pedestal', off(yaw, Y, 0.11), off(center, axis, -0.065), 0.029, alloy)
  const profile = Array.from(
    { length: 16 },
    (_, i) => [Math.max(0.008, i * 0.014), -0.059 + 0.059 * (i / 15) ** 2] as [number, number],
  )
  p.profile(g, 'rear-high-gain-antenna', center, axis, profile, white, 48)
  p.ring(g, 'HGA-edge', center, axis, 0.21, 0.005, foil)
  const q = new T.Quaternion().setFromUnitVectors(vec(Y), vec(axis))
  const feed = off(center, axis, 0.123)
  for (let i = 0; i < 3; i++) {
    const a = (i * tau) / 3 + 0.38
    const edge = vec([0.205 * Math.cos(a), 0, 0.205 * Math.sin(a)])
      .applyQuaternion(q)
      .add(vec(center))
      .toArray()
    p.rod(g, 'HGA-feed-strut', edge, feed, 0.0045, alloy)
  }
  p.axis(g, 'HGA-feed', feed, axis, 0.027, 0.049, bronze, 0.017)
  const radio: Pt = [-0.299, 0.979, 0.777]
  p.axis(g, 'forward-aerial-base', off(radio, Y, -0.165), Y, 0.078, 0.036, silver, 0.071)
  p.axis(g, 'forward-aerial-boom', off(radio, Y, -0.128), Y, 0.028, 0.073, alloy)
  p.axis(g, 'forward-radio-cylinder', radio, Y, 0.058, 0.213, '#d5c7a7', 0.058, true, 24)
  for (const sign of sides) {
    const path = Array.from({ length: 24 }, (_, j) => {
      const f = j / 23,
        a = f * tau * 1.25
      return off(
        radio,
        [sign * 0.058 * Math.cos(a), 0.21 * (f - 0.5), sign * 0.058 * Math.sin(a)],
        1,
      )
    })
    p.cable(g, 'aerial-band', path, 0.0054, warm)
  }
  p.axis(g, 'radio-cap', off(radio, Y, 0.107), Y, 0.06, 0.008, foil)
}

export function buildZhurong(c: ModelBuilderContext) {
  const p = new OuterProbe(c)
  chassis(p)
  mobility(p)
  arrays(p)
  thermal(p)
  links(p)
  payload(p)
}
