import * as T from 'three'
import { OuterProbe, sides } from '../outerProbeParts'
import {
  X,
  Y,
  Z,
  off,
  vec,
  neg,
  type Pt,
  alloy,
  silver,
  carbon,
  bronze,
  black,
  white,
} from '../esaProbeParts'

/** Canu-Blot et al., Space Sci Rev 221, 38 (2025), figs 4, 6, 7, 8.
 * The lander axes map to scene (-Zsc, Xsc, -Ysc). Section coordinates are
 * mm from the entrance, positive u into the analyser, v towards +Xsc.
 * Fig. 6 is seen from the +X side in these display axes.
 * A coloured line is a nominal flight path, not a computed electric field. */
type Plane = [number, number]
const d2r = Math.PI / 180
const mm = 0.001
const unitM = (a: number): Pt => [0, Math.sin(a * d2r), -Math.cos(a * d2r)]
const orange = '#cf7d3a',
  copper = '#aa6036',
  dark = '#233649',
  glass = '#254965'
const negativeIon = '#f39b41',
  neutral = '#66bac5',
  electron = '#96b57f'
export function drawNils(p: OuterProbe, mount: Pt) {
  const { c } = p
  const outer = c.group('nils', vec([0.3, 0.02, 1.36]))
  const selector = c.group('nils-selector', vec([0.68, 0.25, 0.74]))
  const tof = c.group('nils-tof', vec([1, 0.65, 0.12]))
  // Total envelope from fig. 8. Aperture offset estimated from the drawing.
  const reference = off(off(off(mount, Z, 0.099), X, 0.034), Y, -0.057)
  const at = (u: number, v: number, w = 0): Pt => [
    reference[0] + w * mm,
    reference[1] + v * mm,
    reference[2] - u * mm,
  ]
  function plate(
    g: T.Group,
    name: string,
    u: number,
    v: number,
    w: number,
    l: number,
    h: number,
    d: number,
    color: string,
    tilt = 0,
  ) {
    const m = p.box(g, name, at(u, v, w), [d * mm, h * mm, l * mm], color, g === outer)
    m.rotation.x = tilt * d2r
    return m
  }
  function arc(
    g: T.Group,
    name: string,
    points: Plane[],
    w: number,
    thickness: number,
    color: string,
  ) {
    const shape = new T.Shape(points.map(([u, v]) => new T.Vector2(u * mm, v * mm)))
    const geo = new T.ExtrudeGeometry(shape, { depth: thickness * mm, bevelEnabled: false })
    const mesh = p.mesh(g, name, geo, at(0, 0, w - thickness / 2), color, g === outer)
    mesh.rotation.y = Math.PI / 2
    return mesh
  }

  // The enclosure, isolated mounting pads and 45 degree radiator.
  plate(outer, 'NILS-instrument-envelope', 94, 58, -34, 10, 240, 167, alloy)
  plate(outer, 'NILS-PEI', 53, 22, -71, 72, 141, 86, '#839199')
  // §2.2.6 describes three stacked boards. The component arrangement is
  // illustrative and is kept inside the case in the solid view.
  for (const u of [27, 49, 71]) {
    p.box(
      outer,
      'NILS-electronics-board',
      at(u, 22, -72),
      [0.072, 0.123, 0.0016],
      '#326f69',
      false,
    )
    for (let j = 0; j < 3; j++) {
      p.box(
        outer,
        'NILS-electronic-package',
        at(u - 3, -17 + j * 39, -76),
        [0.034, 0.021, 0.005],
        dark,
        false,
      )
      p.axis(
        outer,
        'NILS-board-standoff',
        at(u - 3, -17 + j * 39, -43),
        Z,
        0.0024,
        0.005,
        bronze,
        0.0024,
        false,
      )
    }
  }
  for (const s of sides) {
    for (const y of [-35, 80]) {
      p.axis(outer, 'NILS-isolator', at(87, y, -34 + s * 67), Z, 0.006, 0.018, white)
      p.axis(outer, 'NILS-fastener', at(14, y, -34 + s * 67), Z, 0.0032, 0.007, bronze)
    }
    plate(outer, 'NILS-long-rib', 51, 23, -34 + s * 78, 74, 141, 3, silver)
    plate(outer, 'NILS-radiator-brace', 68, 110, -34 + s * 66, 54, 4, 3, silver, 31)
    plate(outer, 'NILS-radiator-upright', 81, 120, -34 + s * 66, 5, 54, 3, silver)
    plate(outer, 'NILS-radiator-frame', 51.5, 134.5, -34 + s * 78, 108, 5, 2, white, 45)
  }
  plate(outer, 'NILS-radiator', 51.5, 134.5, -34, 108, 5, 155, white, 45)
  // Front skin with a through aperture. Window centre is distinct from case centre.
  plate(outer, 'NILS-window-upper', 14, 58, -34, 10, 86, 158, silver)
  plate(outer, 'NILS-window-lower', 14, -32, -34, 10, 34, 158, silver)
  plate(outer, 'NILS-window-side', 14, 0, -73, 10, 30, 80, silver)
  plate(outer, 'NILS-window-edge', 14, 0, 37, 10, 30, 15, silver)
  plate(outer, 'NILS-back-electronics', 75, 21, 8, 7, 134, 61, alloy)
  for (const side of sides) {
    const w = side * 29
    plate(outer, 'NILS-shield-wall', 48, 20, w, 67, 132, 2.5, alloy)
    plate(outer, 'NILS-lip', 6, 0, w, 9, 30, 1.4, alloy)
    plate(outer, 'NILS-lip-vertical', 6, side * 14, 0, 9, 2, 58, alloy)
    for (const [u, v] of [
      [20, -41],
      [62, -22],
      [71, 75],
      [20, 75],
    ]) {
      p.axis(outer, 'NILS-shield-bolt', at(u, v, w + side * 1.7), X, 0.0023, 0.004, carbon)
    }
    plate(outer, 'NILS-entrance-rail', 2.3, side * 13, 0, 3, 1.5, 65, white)
    plate(outer, 'NILS-entrance-retainer', 1.5, 0, side * 31, 3, 25, 1.6, white)
    for (const y of [-40, 65]) {
      plate(outer, 'NILS-blanket-anchor', 8.5, y, -34 + side * 58, 1, 17, 18, white)
      p.axis(outer, 'NILS-blanket-screw', at(7, y, -34 + side * 58), Z, 0.002, 0.003, alloy)
    }
    // Cable connectors on the electronics end, pointing down.
    p.axis(outer, 'NILS-connector', at(52, -51, -70 + side * 22), neg(Y), 0.006, 0.013, bronze)
  }
  plate(outer, 'NILS-top', 47, 87, 0, 65, 4, 56, silver)
  plate(outer, 'NILS-bottom', 47, -47, 0, 65, 4, 56, silver)
  const mesh: [Pt, Pt][] = []
  for (let j = -6; j <= 6; j++) mesh.push([at(1, -12, j * 4.5), at(1, 12, j * 4.5)])
  for (let j = -2; j <= 2; j++) mesh.push([at(1, j * 4.5, -29), at(1, j * 4.5, 29)])
  p.spars(outer, 'NILS-entrance-grid', mesh, 0.00041, '#a4bbbc')
  // Open one-shot door. The protective cover cannot be closed again.
  p.axis(outer, 'NILS-door-hinge', at(5, -15, 0), X, 0.0028, 0.066, bronze)
  plate(outer, 'NILS-open-door', 4, -30, 0, 2, 26, 59, carbon)
  plate(outer, 'NILS-open-door-face', 2.5, -30, 0, 1, 23, 54, silver)

  // Two symmetric deflectors. The gap is open to the entrance.
  for (const s of sides) {
    const points: Plane[] = []
    for (let j = 0; j <= 12; j++) {
      const angle = (j / 12) * Math.PI * 0.5
      points.push([3 + 20 * (1 - Math.cos(angle)), s * (2 + 19 * (1 - Math.sin(angle)))])
    }
    points.push([25, s * 2], [25, s * 3.6], [5, s * 24], [3, s * 24])
    arc(selector, 'NILS-deflector', points, 0, 29, silver)
    plate(selector, 'NILS-magnet-pole', 31, s * 4, 0, 8, 3.3, 13, dark)
    p.axis(
      selector,
      'NILS-winding',
      at(31, s * 11),
      Y,
      0.0055,
      0.008,
      copper,
      0.0055,
      false,
      14,
    )
    for (let j = 0; j < 5; j++) {
      p.ring(selector, 'NILS-coil-turn', at(31, s * (8 + j * 1.36)), Y, 0.0054, 0.00045, orange)
    }
  }
  plate(selector, 'NILS-magnet-return', 31, 0, -10, 7, 28, 3, alloy)
  for (const s of sides) plate(selector, 'NILS-magnet-yoke', 31, s * 15, 0, 8, 3, 23, alloy)

  // 127° electrostatic bend. Centreline radius = 23 mm. Circular approximation
  // to the analyser section. The true outer electrode is toroidal.
  const centre: [number, number] = [36, 23]
  const bend = (radius: number, angle: number): Plane => [
    36 + radius * Math.sin(angle * d2r),
    23 - radius * Math.cos(angle * d2r),
  ]
  for (const s of sides) {
    const r = s > 0 ? 25.2 : 20.8
    const edge: Plane[] = []
    for (let i = 0; i <= 32; i++) edge.push(bend(r, (127 * i) / 32))
    for (let i = 32; i >= 0; i--) edge.push(bend(r + s * 2, (127 * i) / 32))
    arc(
      selector,
      s > 0 ? 'NILS-outer-electrode' : 'NILS-inner-electrode',
      edge,
      0,
      25,
      s > 0 ? alloy : bronze,
    )
  }
  const trace: Pt[] = [at(0, 0), at(8, 0), at(17, 0), at(31, 0)]
  for (let j = 0; j <= 32; j++) trace.push(at(...bend(23, (127 * j) / 32)))
  const stop0 = off(trace[trace.length - 1], unitM(127), 0.0074)
  trace.push(stop0)
  p.spars(
    selector,
    'NILS-ion-guide',
    trace.slice(1).map((b, i) => [trace[i], b]),
    0.00065,
    negativeIon,
  )
  p.axis(
    selector,
    'NILS-analyser-axis',
    at(...centre, -21),
    X,
    0.002,
    0.003,
    bronze,
    0.002,
    false,
  )
  // W(110) start target and alumina-coated stop target. The flight length
  // is defined between the two idealised impact sites, independent of the case.
  const angle = 152
  const stop1 = off(stop0, unitM(angle), 0.03)
  const normal = (a: number) => unitM(a - 90)
  const target = (name: string, point: Pt, angle: number, d: number, color: string) => {
    const centre = off(point, normal(angle), -0.00068)
    const m = p.box(tof, name, centre, [0.025, 0.00136, d], color, false)
    m.rotation.x = angle * d2r
  }
  target('NILS-W110', stop0, 139.5, 0.009, bronze)
  target('NILS-Al2O3', stop1, 63, 0.009, white)
  p.rod(tof, 'NILS-neutral-guide', stop0, stop1, 0.0006, neutral, false)
  const startElectron = off(stop0, unitM(-116), 0.0058)
  const stopElectron = off(stop1, unitM(-66), 0.0096)
  for (const [i, hit, opening, tilt] of [
    [0, stop0, startElectron, -116],
    [1, stop1, stopElectron, -83],
  ] as [number, Pt, Pt, number][]) {
    const axis = unitM(tilt),
      cathode = off(opening, axis, 0.0126)
    p.rod(tof, 'NILS-secondary-electron-guide', hit, opening, 0.0005, electron, false)
    p.axis(
      tof,
      i === 0 ? 'NILS-start-CEM' : 'NILS-stop-CEM',
      cathode,
      axis,
      0.0039,
      0.025,
      glass,
      0.0032,
      false,
      14,
    )
    p.axis(
      tof,
      'NILS-CEM-mouth',
      off(opening, axis, 0.0011),
      axis,
      0.0041,
      0.0014,
      black,
      0.0041,
      false,
      14,
    )
    for (const h of [0.002, 0.022])
      p.axis(
        tof,
        'NILS-CEM-collar',
        off(opening, axis, h),
        axis,
        0.00445,
        0.0015,
        silver,
        0.00445,
        false,
      )
  }
  const shield = [
    at(20, 59, -8),
    at(25, 66, -8),
    at(34, 65, -8),
    at(43, 59, -8),
    at(56, 47, -8),
    at(58, 42, -8),
  ]
  p.spars(
    tof,
    'NILS-TOF-ceiling',
    shield.slice(1).map((v, i) => [shield[i], v]),
    0.0016,
    alloy,
  )
  // Spar and ring helpers normally draw external hardware. All pieces in
  // these two groups live inside the sensor, including the coloured guides.
  for (const group of [selector, tof])
    for (const part of group.children) {
      if (!(part instanceof T.Mesh)) continue
      part.userData.layer = 'equipment'
      const materials = Array.isArray(part.material) ? part.material : [part.material]
      for (const m of materials) m.userData.external = false
    }
}
