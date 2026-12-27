import * as T from 'three'
import { Part, type Detail, span, unit, move, X } from '../modelDetail'
import { type P } from '../modelAssembly'
import { alloy, bronze, iron, silver, sides } from './structure'

// Reference silhouette only. NASA describes a detachable, individually
// fitted liner. The museum seat supplies a visual reference for the deep
// shoulder rim, the separate head support and the two soft foot pockets.
// These are not body scans or crew anthropometry.
type Section = [z: number, y: number, half: number, rise: number, thick: number]
const back: Section[] = [
  [-0.537, -0.255, 0.139, 0.018, 0.034],
  [-0.512, -0.274, 0.182, 0.036, 0.045],
  [-0.475, -0.301, 0.194, 0.046, 0.052],
  [-0.403, -0.339, 0.198, 0.055, 0.056],
  [-0.288, -0.377, 0.184, 0.047, 0.051],
  [-0.222, -0.403, 0.158, 0.048, 0.043],
  [-0.166, -0.426, 0.156, 0.063, 0.045],
  [-0.103, -0.437, 0.174, 0.072, 0.046],
  [-0.035, -0.429, 0.177, 0.074, 0.049],
  [0.029, -0.404, 0.172, 0.06, 0.05],
  [0.068, -0.365, 0.154, 0.034, 0.046],
  [0.084, -0.35, 0.144, 0.026, 0.036],
]
const head: Section[] = [
  [-0.739, -0.139, 0.036, 0.006, 0.033],
  [-0.724, -0.147, 0.075, 0.023, 0.041],
  [-0.696, -0.163, 0.109, 0.039, 0.044],
  [-0.651, -0.181, 0.124, 0.049, 0.048],
  [-0.614, -0.204, 0.122, 0.051, 0.048],
  [-0.571, -0.218, 0.104, 0.034, 0.05],
  [-0.543, -0.239, 0.081, 0.016, 0.046],
  [-0.523, -0.261, 0.073, 0.012, 0.035],
]
/** The top surface is a trough. The ring returns underneath it and
 * both end stations are closed, preserving the depression at the rim. */
function liner(target: Detail, origin: P, sections: Section[]) {
  const vertices: number[] = [],
    triangles: number[] = []
  const width = 15,
    step = width * 2
  for (const [z, y, b, lift, depth] of sections) {
    for (let j = 0; j < step; j++) {
      const top = j < width
      const u = (2 * (top ? j : step - 1 - j)) / (width - 1) - 1
      const high = lift * (0.35 * u * u + 0.65 * u ** 4)
      const h = top ? high : high * 0.33 - depth + 0.006 * u * u
      vertices.push(
        origin[0] + u * b * (top ? 1 : 0.987),
        origin[1] + y + h,
        origin[2] + z,
      )
    }
  }
  for (let i = 0; i < sections.length - 1; i++)
    for (let j = 0; j < step; j++) {
      const a = i * step + j,
        b = i * step + ((j + 1) % step)
      triangles.push(a, a + step, b, b, a + step, b + step)
    }
  for (let k = 0; k < width - 1; k++) {
    const edge = step - 1 - k,
      last = step * (sections.length - 1)
    triangles.push(k, k + 1, edge, edge, k + 1, edge - 1)
    triangles.push(
      last + k,
      last + edge,
      last + k + 1,
      last + edge,
      last + edge - 1,
      last + k + 1,
    )
  }
  const mesh = new T.BufferGeometry()
  mesh.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  mesh.setIndex(triangles)
  mesh.computeVertexNormals()
  target.put(mesh)
}

// Width across the strap in the seat plane. A bowed strip instead of a
// taut straight chord keeps the unoccupied harness clear of the cushion.
function belt(web: Detail, stitch: Detail, points: P[], width: number) {
  const ends = points.map((a, i) => {
    const b = points[Math.max(0, i - 1)],
      c = points[Math.min(i + 1, points.length - 1)]
    const u = unit([0, 0, 0], [c[2] - b[2], 0, b[0] - c[0]])
    return [move(a, u, -width / 2), move(a, u, width / 2)]
  })
  for (let j = 1; j < points.length; j++) {
    const [a, b] = ends[j - 1],
      [c, d] = ends[j]
    web.face(a, c, d, b)
    stitch.tube(span(a, b, 0.18), span(c, d, 0.18), 0.0018, 0.0018, 4)
  }
}
export function seats(p: Part) {
  const rail = p.add('seat-cradles', '#d8d6c9', true),
    cap = p.add('seat-fittings', iron, true)
  const brackets = p.add('seat-brackets', alloy, true),
    pins = p.add('seat-anchors', bronze, true)
  const pistons = p.add('attenuator-rods', silver, true),
    barrel = p.add('attenuator-sleeves', '#696b64', true)
  const trim = p.add('liner-piping', '#74849d', true),
    sling = p.add('restraints', '#c5baa3', true)
  const fastener = p.add('belt-edge', '#776d61', true),
    tag = p.add('belt-release', '#e87632', true)
  const blue = p.add('communication-lever', '#2672a8', true)
  const heel = p.add('foot-pocket', '#dadcd6', true),
    loop = p.add('ankle-web', '#234680', true)
  p.add('lower-deck', '#969f99', true).disc(-0.713, 0.032, 0.671)
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.459,
      z = i === 1 ? -0.059 : 0.052
    const pt = (u: number, y: number, w: number): P => [x + u, y, z + w]
    liner(p.add('Kazbek-' + i, '#324461', true), pt(0, 0, 0), back)
    liner(p.add('head-pad-' + i, '#2b3b56', true), pt(0, 0, 0), head)
    const webbingHead = pt(0, -0.275, -0.516)
    tag.box(webbingHead, [0.035, 0.006, 0.037], 0, 0.48)
    for (const s of sides) {
      const q = (u: number, y: number, w: number) => pt(s * u, y, w)
      for (const section of [head, back]) {
        const edge = section.map(([w, y, b, r]) => q(b, y + r, w))
        trim.cable(edge, 0.0033, 6)
      }
      const seatRail = back.map(([w, y, b]) => q(b, y - 0.02, w))
      rail.cable(seatRail, 0.0145, 8)
      brackets.cable(
        [
          q(0.048, -0.186, -0.727),
          q(0.09, -0.256, -0.593),
          q(0.139, -0.279, -0.534),
        ],
        0.014,
        8,
      )
      for (const j of [2, 5, 7, 9]) {
        const t = seatRail[j]
        pins.tube(
          move(t, X, -s * 0.013),
          move(t, X, s * 0.021),
          0.012,
          0.012,
          8,
        )
      }
      // Hinge shoes and telescoping members are static references only.
      for (const [base, top] of [
        [q(0.105, -0.691, -0.226), q(0.164, -0.337, -0.46)],
        [q(0.103, -0.69, 0.179), q(0.152, -0.4, 0.043)],
      ] as const) {
        const m = span(base, top, 0.55)
        barrel.tube(base, m, 0.025, 0.025, 10)
        pistons.tube(m, top, 0.015, 0.015, 10)
        cap.tube(span(base, top, 0.48), span(base, top, 0.58), 0.029, 0.029, 10)
        brackets.tube(
          move(top, X, -0.026),
          move(top, X, 0.026),
          0.024,
          0.024,
          10,
        )
        brackets.tube(
          move(base, X, -0.023),
          move(base, X, 0.023),
          0.024,
          0.024,
          10,
        )
      }
      // Shoulder pair, lap straps, fittings and central release.
      belt(
        sling,
        fastener,
        [
          q(0.154, -0.244, -0.495),
          q(0.135, -0.252, -0.451),
          q(0.091, -0.296, -0.339),
          q(0.031, -0.345, -0.141),
        ],
        0.033,
      )
      belt(
        sling,
        fastener,
        [
          q(0.175, -0.372, -0.053),
          q(0.162, -0.33, -0.065),
          q(0.103, -0.327, -0.092),
          q(0.019, -0.344, -0.137),
        ],
        0.036,
      )
      cap.box(q(0.116, -0.264, -0.401), [0.049, 0.016, 0.028], -0.37 * s, 0.35)
      rail.tube(
        q(0.18, -0.26, -0.501),
        q(0.126, -0.26, -0.501),
        0.015,
        0.015,
        9,
      )
      tag.box(q(0.186, -0.25, -0.504), [0.014, 0.026, 0.031])
      // The seat folds upward at the hips. The feet rest in two separate
      // cloth pockets, with open space between them and a communication lever.
      const cradle = [
        q(0.158, -0.417, 0.007),
        q(0.169, -0.399, 0.091),
        q(0.154, -0.357, 0.185),
        q(0.156, -0.374, 0.332),
        q(0.163, -0.408, 0.403),
      ]
      rail.cable(cradle, 0.015, 8)
      const pocket: Section[] = [
        [0.184, -0.362, 0.046, 0.02, 0.02],
        [0.204, -0.392, 0.069, 0.039, 0.024],
        [0.241, -0.407, 0.076, 0.061, 0.024],
        [0.3, -0.42, 0.078, 0.08, 0.024],
        [0.36, -0.399, 0.076, 0.066, 0.022],
        [0.398, -0.362, 0.069, 0.044, 0.021],
        [0.417, -0.334, 0.047, 0.02, 0.017],
      ]
      liner(heel, q(0.097, 0, 0), pocket)
      for (let j = 0; j < 2; j++) {
        const u = 0.23 + j * 0.099
        belt(
          loop,
          loop,
          [
            q(0.024, -0.361, u - 0.031),
            q(0.051, -0.305, u - 0.011),
            q(0.111, -0.286, u + 0.009),
            q(0.159, -0.31, u + 0.014),
            q(0.171, -0.366, u + 0.024),
          ],
          0.028,
        )
      }
      brackets.cable(
        [
          q(0.152, -0.361, 0.25),
          q(0.173, -0.31, 0.25),
          q(0.165, -0.317, 0.127),
          q(0.164, -0.36, 0.012),
        ],
        0.012,
        7,
      )
      pins.tube(
        q(0.148, -0.39, 0.081),
        q(0.188, -0.39, 0.081),
        0.024,
        0.024,
        12,
      )
    }
    cap.tube(pt(0, -0.378, -0.135), pt(0, -0.328, -0.135), 0.041, 0.039, 16)
    tag.tube(pt(0, -0.33, -0.135), pt(0, -0.317, -0.135), 0.022, 0.023, 12)
    rail.tube(
      pt(-0.156, -0.404, 0.397),
      pt(0.156, -0.404, 0.397),
      0.017,
      0.017,
      9,
    )
    brackets.tube(
      pt(-0.172, -0.4, 0.083),
      pt(0.172, -0.4, 0.083),
      0.019,
      0.019,
      10,
    )
    const end = pt(0, -0.111, 0.198)
    blue.tube(pt(0, -0.396, 0.084), end, 0.01, 0.012, 8)
    blue.tube(end, pt(0, -0.098, 0.138), 0.019, 0.02, 9)
    cap.tube(pt(0, -0.098, 0.139), pt(0, -0.097, 0.127), 0.016, 0.013, 9)
  }
  for (const z of [-0.219, 0.167])
    rail.tube([-0.557, -0.696, z], [0.557, -0.696, z], 0.023, 0.023, 10)
}
