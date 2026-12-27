import * as T from 'three'
import type { ModelBuilderContext } from '../modelTypes'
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
  MavenProbe,
  char,
  tape,
  kapton,
  copper,
  boxHalf,
  deckOffset,
  deckZ,
  d2r,
} from './structure'
import { wings, probes } from './wings'
import { relay, bodySensors } from './instruments'
import { platform } from './payload'

const radial = (a: number, r: number, z: number): Pt => [r * Math.cos(a), r * Math.sin(a), z]
const innerBottom = deckOffset + 0.038,
  midZ = innerBottom + 0.76

/** Four open equipment bays around the central load-bearing cylinder.
 * Five structural panels, with an additional centre divider in one bay.
 * Top/bottom decks follow the dimensions in NASA's launch press kit. */
function hideShell(m: T.Mesh) {
  for (const material of Array.isArray(m.material) ? m.material : [m.material])
    material.userData.external = false
  m.userData.layer = 'internal'
}

function bus(p: MavenProbe) {
  const g = p.assembly('body', [0.11, 0, 1.35])
  const f = p.assembly('separation', [0.22, 0.04, -0.5])
  for (const face of sides) {
    const outline = new T.Shape()
    const b = boxHalf
    const vertices: [number, number][] = []
    for (let j = 0; j < 4; j++) {
      const a = (tau * j) / 4
      for (const [u, v] of [
        [-b + 0.09, b],
        [-0.59, b],
        [-0.44, b - 0.085],
        [0.44, b - 0.085],
        [0.59, b],
        [b - 0.09, b],
      ]) {
        vertices.push([u * Math.cos(a) + v * Math.sin(a), v * Math.cos(a) - u * Math.sin(a)])
      }
    }
    outline.moveTo(...vertices[0])
    for (const pt of vertices.slice(1)) outline.lineTo(...pt)
    outline.closePath()
    const central = new T.Path()
    central.absarc(0, 0, 0.586, 0, tau, false)
    outline.holes.push(central)
    const z = face === 1 ? deckZ - 0.038 : deckOffset
    for (const sx of sides)
      for (const sy of sides) {
        const opening = new T.Path()
        opening.absarc(0.747 * sx, 0.747 * sy, 0.076, 0, tau, false)
        outline.holes.push(opening)
        p.ring(
          g,
          'feedthrough-rim',
          [0.747 * sx, 0.747 * sy, z + 0.019 + 0.019 * face],
          Z,
          0.077,
          0.007,
          bronze,
        )
        p.axis(
          g,
          'deck-hardpoint',
          [0.995 * sx, 0.989 * sy, z + 0.019 + 0.024 * face],
          Z,
          0.052,
          0.012,
          tape,
        )
      }
    p.mesh(
      g,
      face === 1 ? 'fore-deck' : 'aft-deck',
      new T.ExtrudeGeometry(outline, { depth: 0.038, bevelEnabled: false, curveSegments: 18 }),
      [0, 0, z],
      face === 1 ? '#8a9097' : '#acb1b4',
    )
    const rim: [Pt, Pt][] = []
    for (const [i, [x, y]] of vertices.entries()) {
      const [u, v] = vertices[(i + 1) % vertices.length]
      rim.push([
        [x, y, z + 0.019],
        [u, v, z + 0.019],
      ])
    }
    p.spars(g, 'honeycomb-seam', rim, 0.011, tape)
  }
  // The cross section varies with the service openings. The drawing does
  // not assign a load rating to these schematic cuts.
  for (let i = 0; i < 5; i++) {
    const a = i < 4 ? ((i + 0.5) * tau) / 4 : -Math.PI / 2
    const outer = i < 4 ? 1.5 : 1.025
    const gap = i < 4 ? 0.154 : 0.081
    const boundary = new T.Shape()
    boundary.moveTo(0.637, -0.76)
    boundary.lineTo(outer, -0.76)
    boundary.lineTo(outer, -0.496)
    boundary.lineTo(outer - gap, -0.342)
    boundary.lineTo(outer - gap, 0.342)
    boundary.lineTo(outer, 0.496)
    boundary.lineTo(outer, 0.76)
    boundary.lineTo(0.637, 0.76)
    boundary.closePath()
    for (const h of [-0.46, 0.46]) {
      const port = new T.Path()
      port.absarc(i < 4 ? 0.913 : 0.819, h, i < 4 ? 0.143 : 0.067, 0, tau, true)
      boundary.holes.push(port)
    }
    const geo = new T.ExtrudeGeometry(boundary, {
      depth: 0.03,
      bevelEnabled: false,
      curveSegments: 14,
    })
    const m = p.mesh(
      f,
      'gusset-panel',
      geo,
      radial(a + Math.PI / 2, 0.015, midZ),
      '#89909a',
      false,
    )
    m.rotation.order = 'ZXY'
    m.rotation.z = a
    m.rotation.x = Math.PI / 2
    for (const d of sides) {
      const m = p.box(
        f,
        'gusset-bracket',
        radial(a, outer - 0.09, midZ + d * 0.696),
        [0.162, 0.057, 0.105],
        tape,
        false,
      )
      m.rotation.z = a
    }
  }
  hideShell(
    p.profile(
      f,
      'core-cylinder',
      [0, 0, innerBottom],
      Z,
      [
        [0.625, 0],
        [0.65, 0],
        [0.65, 1.52],
        [0.625, 1.52],
        [0.625, 0],
      ],
      char,
      48,
    ),
  )
  for (const d of [-0.737, -0.48, 0.48, 0.737]) {
    p.ring(f, 'cylinder-flange', [0, 0, midZ + d], Z, 0.651, 0.021, alloy)
  }
  p.profile(
    f,
    'boattail',
    [0, 0, 0],
    Z,
    [
      [0.585, 0],
      [0.607, 0],
      [0.655, 0.14],
      [0.662, 0.382],
      [0.703, deckOffset],
      [0.609, deckOffset],
      [0.585, 0],
    ],
    '#777c85',
    48,
  )
  p.axis(f, 'aft-diaphragm', [0, 0, 0.089], Z, 0.58, 0.03, carbon)
  p.ring(f, 'separation-band', [0, 0, 0.018], Z, 0.609, 0.018, silver)
  p.ring(f, 'aft-lower-band', [0, 0, 0.185], Z, 0.66, 0.018, copper)
  for (let j = 0; j < 12; j++) {
    const a = (j * tau) / 12
    const leg = p.box(
      f,
      'boat-tail-web',
      radial(a, 0.658, 0.285),
      [0.045, 0.024, 0.245],
      j % 2 ? tape : alloy,
    )
    leg.rotation.z = a
    p.axis(f, 'ring-lock', radial(a, 0.607, 0.012), Z, 0.022, 0.024, tape)
  }
  // Black germanium-coated outer film, exposed deck edges and stitches.
  for (let i = 0; i < 4; i++) {
    const a = (i * tau) / 4
    const normal: Pt = radial(a, 1, 0)
    const tangent: Pt = radial(a + Math.PI / 2, 1, 0)
    const at = (u: number, h: number, r = 1.049) => off(radial(a, r, midZ + h), tangent, u)
    for (const sign of sides) {
      const centre = at(sign * 0.486, 0)
      const outer = p.box(g, 'bay-thermal-screen', centre, [0.027, 0.966, 1.502], char)
      outer.rotation.z = a
      for (const z of [-0.372, 0.372]) {
        const pt = at(sign * 0.486, z, 1.065)
        const panel = p.blanket(
          g,
          pt,
          normal,
          0.739,
          0.952,
          (i === 0 || i === 2) && z < 0 && sign === 1
            ? '#767d86'
            : z * sign < 0
              ? kapton
              : '#34363e',
        )
        if (i === 1 || i === 3) panel.rotateZ(Math.PI / 2)
      }
      p.rod(
        g,
        'foil-seam',
        at(sign * 0.963, -0.744, 1.079),
        at(sign * 0.963, 0.744, 1.079),
        0.011,
        tape,
      )
      const dir = sign === 1 ? a + Math.PI / 4 : a - Math.PI / 4
      for (const t of [-0.62, -0.36, -0.08, 0.21, 0.52]) {
        const snap = p.box(
          g,
          'blanket-tie',
          at(0.932 * sign, t, 1.083),
          [0.019, 0.087, 0.031],
          tape,
        )
        snap.rotation.z = a
      }
      p.box(
        g,
        'corner-insulation',
        radial(dir, 1.424, midZ),
        [0.026, 0.164, 1.488],
        kapton,
      ).rotation.z = dir
      p.rod(
        g,
        'edge-braid',
        radial(dir, 1.44, midZ - 0.732),
        radial(dir, 1.44, midZ + 0.732),
        0.012,
        bronze,
      )
    }
    p.rod(g, 'foil-join', at(0, -0.74, 1.08), at(0, 0.74, 1.08), 0.007, tape)
    p.rod(g, 'foil-join', at(-0.943, 0, 1.08), at(0.943, 0, 1.08), 0.007, bronze)
    if (i === 1 || i === 2) {
      const plate = p.box(g, 'radiator', at(0.523, 0.322, 1.11), [0.028, 0.716, 0.494], alloy)
      plate.rotation.z = a
      p.tiles(
        g,
        'radiator-mirror',
        at(0.523, 0.322, 1.126),
        0.691,
        0.473,
        6,
        4,
        0.975,
        0.966,
        '#c6d0d1',
      ).quaternion.setFromRotationMatrix(
        new T.Matrix4().makeBasis(vec(tangent), vec(Z), vec(normal)),
      )
    }
  }
}

function stores(p: MavenProbe) {
  const g = p.assembly('tank', [-1.1, -0.34, -0.72])
  const e = p.assembly('avionics', [0.44, -1.38, 0.79])
  const w = p.assembly('wheels', [1.1, 0.32, -1.17])
  const r = 0.61,
    half = 0.409
  const hull: [number, number][] = []
  for (const end of sides) {
    for (let j = 0; j <= 10; j++) {
      const a = ((end < 0 ? j - 10 : j) * Math.PI) / 20
      hull.push([r * Math.cos(a), end * half + 0.463 * Math.sin(a)])
    }
  }
  const main = p.profile(g, 'hydrazine-vessel', [0, 0, midZ], Z, hull, '#e3c58c', 36)
  hideShell(main)
  for (const h of [-half, 0, half]) {
    p.axis(g, 'tank-belt', [0, 0, midZ + h], Z, r + 0.006, 0.027, bronze, r + 0.006, false, 40)
  }
  const he: Pt = [-0.836, 0.029, 0.87]
  p.axis(g, 'helium-vessel', he, Z, 0.166, 0.533, silver, 0.166, false, 28)
  for (const side of sides) {
    p.ball(g, 'helium-end', off(he, Z, 0.266 * side), 0.166, silver, false).scale.z = 0.71
    p.axis(
      g,
      'helium-restraint',
      off(he, Z, 0.167 * side),
      Z,
      0.18,
      0.032,
      carbon,
      0.18,
      false,
      18,
    )
  }
  p.axis(g, 'helium-regulator', off(he, Z, 0.41), Z, 0.049, 0.089, bronze, 0.049, false)
  p.cable(
    g,
    'pressurization-line',
    [
      off(he, Z, 0.444),
      [-0.857, 0.032, 1.68],
      [-0.714, 0.013, 1.928],
      [-0.442, 0, 2.04],
      [0, 0, 2.09],
    ],
    0.012,
    copper,
  )
  p.cable(
    g,
    'hydrazine-line',
    [
      [0, 0, midZ - 0.855],
      [0.061, 0.022, 0.278],
      [0.364, 0, 0.208],
      [0.45, 0.112, 0.111],
    ],
    0.016,
    alloy,
  )
  // Side bay on spacecraft -Y, away from the primary (PY) magnetic sensor.
  const vertex: Pt = [0.672, 0, midZ]
  for (let i = 0; i < 4; i++) {
    const a = (tau * i) / 4
    const n = unit([0.736, Math.cos(a), Math.sin(a)])
    const pad = off(vertex, n, 0.263)
    p.axis(w, 'wheel-base', pad, n, 0.167, 0.039, bronze, 0.167, false, 12)
    p.axis(w, 'reaction-wheel', off(pad, n, 0.081), n, 0.152, 0.127, char, 0.152, false, 28)
    p.axis(w, 'rotor-lid', off(pad, n, 0.149), n, 0.123, 0.012, alloy, 0.123, false, 24)
    p.axis(w, 'wheel-hub', off(pad, n, 0.161), n, 0.044, 0.015, silver, 0.044, false, 18)
    p.rod(w, 'wheel-basepost', vertex, pad, 0.091, alloy, false)
  }
  for (const sign of sides) {
    const b: Pt = [sign * 0.361, -0.858, 0.897]
    p.box(e, 'battery-55ah', b, [0.472, 0.194, 0.445], alloy, false)
    for (let j = 0; j < 5; j++) {
      p.box(
        e,
        'battery-tab',
        off(b, X, (j - 2) * 0.083),
        [0.022, 0.205, 0.443],
        j % 2 ? carbon : bronze,
        false,
      )
    }
    const a: Pt = [sign * 0.314, 0.867, 1.626]
    p.box(e, 'imu', a, [0.27, 0.224, 0.24], silver, false)
    p.box(e, 'gyroscope-bed', off(a, Z, -0.14), [0.332, 0.281, 0.042], bronze, false)
    for (let j = 0; j < 3; j++) {
      const c: Pt = [sign * 0.401, 0.85, 0.665 + 0.19 * j]
      p.box(e, 'equipment-drawer', c, [0.505, 0.243, 0.16], j % 2 ? tape : alloy, false)
      for (const x of [-0.15, 0, 0.15])
        p.box(
          e,
          'bus-connector',
          off(off(c, X, x), Y, 0.129),
          [0.066, 0.036, 0.062],
          carbon,
          false,
        )
    }
    p.cable(
      e,
      'power-line',
      [
        off(b, Z, 0.236),
        [0.452 * sign, -0.875, 1.27],
        [0.561 * sign, -0.812, 1.62],
        [0.449 * sign, -0.733, 1.992],
      ],
      0.018,
      bronze,
    )
  }
}

/** Six MOI thrusters were isolated after orbit insertion. Four TCM
 * thrusters used in Mars orbit and eight ACS nozzles are indicated
 * according to ARB (2026), Fig. 3-3. See docs for the flight-stage scope. */
function engines(p: MavenProbe) {
  const g = p.assembly('propulsion', [0, -0.61, -1.48])
  const nozzle = (name: string, exit: Pt, v: Pt, r: number) => {
    const at = (d: number) => off(exit, v, r * d)
    p.axis(g, name + '-valve', at(-1.74), v, 0.61 * r, 1.16 * r, copper, 0.61 * r)
    p.profile(
      g,
      name,
      exit,
      v,
      [
        [0.27 * r, -1.22 * r],
        [0.49 * r, -0.67 * r],
        [r, 0],
        [0.916 * r, 0],
        [0.453 * r, -0.58 * r],
        [0.26 * r, -1.21 * r],
      ],
      name === 'moi-thruster' ? alloy : bronze,
      14,
    )
    p.axis(g, 'engine-throat', at(-0.47), v, 0.62 * r, 0.02 * r, black)
    p.ring(g, 'bell-edge', exit, v, r, 0.045 * r, silver)
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * tau) / 6
    const at = (r: number, z: number) => radial(a, r, z)
    p.axis(g, 'moi-mount', at(0.181, 0.029), Z, 0.076, 0.104, char)
    nozzle('moi-thruster', at(0.183, -0.221), neg(Z), 0.089)
    p.cable(
      g,
      'moi-manifold',
      [at(0.183, -0.061), at(0.263, -0.037), at(0.32, 0.061), at(0.33, 0.116)],
      0.009,
      bronze,
    )
  }
  for (const sx of sides)
    for (const sy of sides) {
      const joint: Pt = [1.04 * sx, 0.919 * sy, deckOffset + 0.02]
      const a = unit([0.25 * sx, 0.26 * sy, -1])
      p.box(g, 'aft-propulsion-pack', joint, [0.144, 0.187, 0.121], bronze)
      nozzle('tcm-thruster', off(joint, a, 0.172), a, 0.051)
      for (const face of sides) {
        const v = unit(face > 0 ? [sx, -0.81 * sy, -0.14] : [0.37 * sx, sy, -0.14])
        const mount: Pt = [sx * 1.121, sy * 0.908, midZ + face * 0.583]
        p.box(g, 'attitude-valve-pack', mount, [0.102, 0.126, 0.098], alloy)
        nozzle('acs-thruster', off(mount, v, 0.126), v, 0.027)
      }
    }
}

export function buildMaven(c: ModelBuilderContext) {
  const p = new MavenProbe(c)
  bus(p)
  stores(p)
  engines(p)
  wings(p)
  relay(p)
  probes(p)
  bodySensors(p)
  platform(p)
}
