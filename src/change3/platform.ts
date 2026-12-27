import * as T from 'three'
import { OuterProbe, sides, tau } from '../outerProbeParts'
import {
  type Pt,
  vec,
  Y,
  Z,
  off,
  neg,
  unit,
  alloy,
  bronze,
  silver,
  carbon,
  foil,
  black,
  white,
} from '../esaProbeParts'

// Metres. Display xyz = (-Y, X, Z) in the nominal lander frame.
// X is local up, Y east, Z north. This is not an as-landed survey.
export const top = 2.0
export const base = top - 1.24
export const copper = '#bd733b',
  amber = '#dda446',
  tape = '#f3ca77',
  ochre = '#894b2b',
  steel = '#576571'
export const earth: Pt = [-0.34668957, 0.73949505, -0.57702115]
export const radial = (a: number): Pt => [Math.cos(a), 0, Math.sin(a)]
export const pose = (x: Pt, y: Pt, z: Pt) =>
  new T.Quaternion()
    .setFromRotationMatrix(new T.Matrix4().makeBasis(vec(x), vec(y), vec(z)))
    .normalize()
export class Lander extends OuterProbe {
  assembly(id: string, d: Pt) {
    return this.c.group(id, vec(d))
  }
  triangle(g: T.Group, name: string, points: Pt[], color: string, outer = true) {
    const o = this.c.face(g, points, color, outer)
    o.name = name
    return o
  }
  flat(
    g: T.Group,
    name: string,
    shape: [number, number][],
    low: number,
    high: number,
    color: string,
    outer = true,
  ) {
    const m = this.c.loft(
      g,
      [low, high].map((y) => shape.map(([x, z]): Pt => [x, y, z])),
      color,
      outer,
    )
    m.name = name
    return m
  }
  orient(
    g: T.Group,
    name: string,
    pos: Pt,
    size: Pt,
    q: T.Quaternion,
    color: string,
    outer = true,
  ) {
    const mesh = this.box(g, name, pos, size, color, outer)
    mesh.quaternion.copy(q)
    return mesh
  }
  internal(...objects: T.Mesh[]) {
    for (const m of objects) {
      for (const mat of Array.isArray(m.material) ? m.material : [m.material])
        mat.userData.external = false
      m.userData.layer = 'internal'
    }
  }
}

const outline: [number, number][] = [
  [-0.91, -1.25],
  [0.91, -1.25],
  [1.25, -0.91],
  [1.25, 0.91],
  [0.91, 1.25],
  [-0.91, 1.25],
  [-1.25, 0.91],
  [-1.25, -0.91],
]
// Chai et al. figs. 1–7. The side pods are outside the 2500 mm box.
// Four bulkheads have a central cut-out for the throttleable engine.
export function platform(p: Lander) {
  const g = p.assembly('body', [-0.3, 0.87, -0.55]),
    frame = p.assembly('frame', [0, -0.85, -0.35])
  p.flat(g, 'octagonal-lid', outline, top - 0.029, top, amber)
  const lower = new T.Shape(outline.map(([x, z]) => new T.Vector2(x, -z)))
  const middle = new T.Path()
  middle.absarc(0, 0, 0.373, 0, tau, false)
  lower.holes.push(middle)
  const floor = p.mesh(
    g,
    'open-deck',
    new T.ExtrudeGeometry(lower, { depth: 0.03, bevelEnabled: false, curveSegments: 24 }),
    [0, base, 0],
    alloy,
  )
  floor.rotation.x = -Math.PI / 2
  const walls: [Pt, Pt][] = []
  for (let i = 0; i < 8; i++) {
    const a = outline[i],
      b = outline[(i + 1) % 8]
    const dir: Pt = unit([a[0] + b[0], 0, a[1] + b[1]])
    const width = Math.hypot(b[0] - a[0], b[1] - a[1])
    const centre: Pt = [(a[0] + b[0]) * 0.5, (top + base) * 0.5, (a[1] + b[1]) * 0.5]
    const q = new T.Quaternion().setFromUnitVectors(vec(Z), vec(dir))
    p.orient(g, 'wall', off(centre, dir, -0.016), [width, 1.19, 0.032], q, copper)
    if (i % 2 === 0) {
      for (const s of sides) {
        const at = off(centre, [-dir[2], 0, dir[0]], s * 0.45)
        p.blanket(g, at, dir, 0.88, 1.16, i === 0 ? amber : foil)
      }
    } else {
      p.blanket(g, centre, dir, width - 0.028, 1.155, i < 3 ? amber : copper)
    }
    for (const y of [base + 0.02, top - 0.02])
      walls.push([
        [a[0], y, a[1]],
        [b[0], y, b[1]],
      ])
    walls.push([
      [a[0], base, a[1]],
      [a[0], top, a[1]],
    ])
  }
  p.spars(g, 'reinforced-corners', walls, 0.017, tape)
  for (const i of [-1, 0, 1])
    for (const j of [-1, 0, 1]) {
      const side = i * j ? 0.698 : 0.753
      p.blanket(g, [i * 0.773, top, j * 0.773], Y, side, side, i === 0 ? amber : foil)
    }
  // The wider, sloped thermal cover and the opening of the telescope
  // bay are independent of the wing rotation. Position follows the
  // overall arrangement in Sun et al. fig. 1(c), without hidden hinges.
  const bank = new T.Quaternion().setFromAxisAngle(vec(Z), 0.412)
  const panel = (u: number, v: number, z: number): Pt =>
    new T.Vector3(u, v, z)
      .applyQuaternion(bank)
      .add(vec([-1.436, 1.968, 0]))
      .toArray()
  for (const s of sides) {
    p.orient(g, 'side-radiator', panel(0, 0, 0.4 * s), [0.659, 0.042, 0.788], bank, white)
    for (const z of [0.012, 0.79])
      p.rod(
        g,
        'cooling-rim',
        panel(-0.321, 0.015, s * z),
        panel(0.321, 0.015, s * z),
        0.011,
        alloy,
      )
    for (const u of [-0.28, -0.137, 0, 0.137, 0.28])
      p.rod(
        g,
        'cooling-seam',
        panel(u, 0.022, s * 0.04),
        panel(u, 0.022, s * 0.76),
        0.0025,
        silver,
      )
    p.rod(
      g,
      'thermal-stay',
      [-1.49, 1.738, s * 0.69],
      panel(0.217, -0.019, s * 0.69),
      0.017,
      bronze,
    )
    p.cable(
      g,
      'thermal-bus',
      [[-1.348, 1.711, s * 0.623], [-1.45, 1.821, s * 0.632], panel(-0.067, -0.032, s * 0.58)],
      0.015,
      copper,
    )
    for (const x of [0.67, 1.112])
      p.rod(
        g,
        'deck-seam',
        [s * x, top + 0.028, -0.811],
        [s * x, top + 0.028, 0.84],
        0.008,
        bronze,
      )
  }
  for (const s of sides) {
    p.box(g, 'equipment-pod', [s * 1.433, 1.515, 0], [0.366, 0.445, 1.58], ochre)
    p.blanket(g, [s * 1.62, 1.515, 0], [s, 0, 0], 1.55, 0.42, copper)
    for (const a of sides) {
      p.box(g, 'pod-bulkhead', [s * 1.43, 1.518, a * 0.79], [0.38, 0.49, 0.032], silver)
      p.axis(g, 'heater-port', [s * 1.45, 1.57, a * 0.824], [0, 0, a], 0.08, 0.053, alloy)
      p.axis(g, 'heater-rim', [s * 1.45, 1.57, a * 0.853], [0, 0, a], 0.056, 0.01, black)
    }
    p.axis(g, 'deck-latch', [s * 0.7, top + 0.039, -0.885], Y, 0.058, 0.052, silver)
    p.box(g, 'roof-aft-tie', [s * 0.84, top + 0.04, -0.53], [0.036, 0.041, 0.64], bronze)
  }
  // Earth-facing electronics pod and insulation.
  p.box(g, 'forward-pod', [0, 1.633, -1.395], [1.46, 0.694, 0.28], carbon)
  for (const s of sides) p.blanket(g, [0.365 * s, 1.635, -1.539], neg(Z), 0.7, 0.652, '#262f42')
  p.box(g, 'front-pod-sill', [0, 1.982, -1.38], [1.49, 0.029, 0.316], silver)
  for (const y of [1.39, 1.51, 1.63, 1.75, 1.87])
    p.box(g, 'thermal-lip', [-0.32, y, -1.557], [0.52, 0.009, 0.018], steel)
  p.box(g, 'front-pod-tag', [0.366, 1.765, -1.568], [0.389, 0.259, 0.014], copper)
  p.box(g, 'front-pod-rail', [0.366, 1.628, -1.566], [0.437, 0.018, 0.02], bronze)

  // Structural centre fitting and four radial shear webs. Each tank's
  // lower foot loads the ring, not the thin top deck.
  const h = 1.705
  p.box(frame, 'central-joint', [0, 1.823, 0], [0.19, 0.288, 0.19], alloy, false)
  const webProfile: [
    [number, number],
    [number, number],
    [number, number],
    [number, number],
    [number, number],
  ] = [
    [0.088, 1.7],
    [0.403, base + 0.033],
    [1.238, base + 0.033],
    [1.238, top - 0.03],
    [0.088, top - 0.03],
  ]
  for (let i = 0; i < 4; i++) {
    const r = radial((i * tau) / 4),
      t = radial(((i + 1) * tau) / 4)
    const at = (u: number, y: number, w = 0): Pt => off(off([0, y, 0], r, u), t, w)
    const web = p.c.loft(
      frame,
      sides.map((s) => webProfile.map(([u, y]) => at(u, y, s * 0.021))),
      steel,
      false,
    )
    web.name = 'load-web'
    for (const side of sides) {
      const atSide = (d: number, y: number) => at(d, y, side * 0.025)
      for (const [u, y] of [
        [0.116, h],
        [1.164, 1.84],
        [1.14, base + 0.096],
      ])
        p.rod(
          frame,
          'buried-spar',
          atSide(0.45, base + 0.076),
          atSide(u, y),
          0.016,
          alloy,
          false,
        )
      p.box(
        frame,
        'upper-angle',
        at(1.13, 1.925, side * 0.043),
        [0.079, 0.078, 0.079],
        bronze,
        false,
      )
    }
  }
  // Dedicated interface ring OD and axial height in Chai section 3.4.1.
  const bottom = base - 0.2
  p.profile(
    frame,
    'interface-ring',
    [0, bottom, 0],
    Y,
    [
      [0.818, 0],
      [0.955, 0],
      [0.955, 0.024],
      [0.886, 0.024],
      [0.886, 0.165],
      [0.955, 0.165],
      [0.955, 0.2],
      [0.805, 0.2],
      [0.805, 0.168],
      [0.853, 0.168],
      [0.853, 0.019],
      [0.818, 0.019],
      [0.818, 0],
    ],
    alloy,
    72,
  )
  const ribs: [Pt, Pt][] = []
  for (let i = 0; i < 40; i++) {
    const a = radial((i * tau) / 40)
    const at = off([0, bottom, 0], a, 0.915)
    ribs.push([off(at, Y, 0.026), off(at, Y, 0.166)])
    p.axis(frame, 'ring-lock', off(at, Y, -0.004), Y, 0.014, 0.01, silver, 0.014, true, 6)
  }
  p.spars(frame, 'interface-ring-webs', ribs, 0.013, bronze)
  for (const y of [bottom + 0.025, base - 0.028])
    p.ring(frame, 'ring-lip', [0, y, 0], Y, 0.944, 0.009, silver)
}

export function storage(p: Lander) {
  const g = p.assembly('tank', [-0.82, 0.51, 0.14]),
    b = p.assembly('pressurant', [0.28, 0.18, 1.35])
  // A 570 L volume-equivalent sphere. Tank shape, mount and wall details
  // are schematic. No remaining propellant level is inferred.
  const radius = Math.cbrt((0.57 * 3) / (4 * Math.PI)),
    d = 0.621
  for (const sx of sides)
    for (const sz of sides) {
      const c: Pt = [sx * d, 1.365, sz * d],
        r = unit([sx, 0, sz])
      const shell = p.mesh(
        g,
        'capacity-570L',
        new T.SphereGeometry(radius, 32, 20),
        c,
        sx === sz ? '#758da1' : '#c79a69',
        false,
      )
      p.internal(shell)
      for (const lat of [0, 0.64, -0.64]) {
        const band = p.ring(
          g,
          'tank-splice',
          off(c, Y, radius * Math.sin(lat)),
          Y,
          radius * Math.cos(lat),
          0.009,
          silver,
        )
        p.internal(band)
      }
      const crown = off(c, Y, 0.539)
      p.axis(g, 'top-flange', crown, Y, 0.09, 0.052, silver, 0.09, false)
      p.axis(g, 'lower-flange', [c[0], 0.807, c[2]], Y, 0.126, 0.093, alloy, 0.094, false)
      for (const end of [
        [sx * 0.104, 1.9, sz * 0.1],
        [sx * 1.16, 1.916, sz * 0.029],
        [sx * 0.029, 1.916, sz * 1.16],
      ] as Pt[])
        p.rod(g, 'tank-tie', crown, end, 0.013, bronze, false)
      p.internal(
        p.cable(
          g,
          'feed-line',
          [
            [c[0], 0.795, c[2]],
            off([0, 0.49, 0], r, 0.71),
            off([0, 0.53, 0], r, 0.53),
            off([0, 0.713, 0], r, 0.31),
          ],
          0.012,
          bronze,
        ),
      )
    }
  // Nominal 100 L capsule, represented to its equivalent volume.
  const r = 0.174,
    length = (0.1 - (4 * Math.PI * r * r * r) / 3) / (Math.PI * r * r)
  for (const s of sides) {
    const at = (h: number): Pt => [0.756 * s, 1.445 + h, 1.467]
    p.axis(b, 'bottle-100L', at(0), Y, r, length, silver, r, true, 28)
    for (const side of sides) {
      p.ball(b, 'bottle-end', at((side * length) / 2), r, silver)
      p.axis(b, 'bottle-cradle', at(side * 0.258), Y, 0.184, 0.044, alloy)
      p.box(
        b,
        'bottle-backstay',
        [0.756 * s, 1.445 + side * 0.258, 1.285],
        [0.19, 0.077, 0.116],
        bronze,
      )
      p.axis(
        b,
        'pressure-fitting',
        at(side * (length / 2 + r + 0.012)),
        Y,
        0.043,
        0.042,
        bronze,
      )
    }
    p.cable(
      b,
      'pressurant-line',
      [
        at(-0.55),
        [s * 0.754, 0.808, 1.468],
        [s * 0.615, 0.784, 1.339],
        [s * 0.55, 0.777, 1.17],
      ],
      0.014,
      copper,
    )
  }
}
