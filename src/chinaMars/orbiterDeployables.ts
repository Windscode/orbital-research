import * as T from 'three'
import {
  type Pt,
  X,
  Y,
  Z,
  vec,
  off,
  unit,
  alloy,
  silver,
  foil,
  bronze,
  carbon,
  white,
  black,
} from '../esaProbeParts'
import { OuterProbe, sides, tau } from '../outerProbeParts'

// Deployment follows the two three-panel wings in the MOMAG boom team's
// spacecraft drawing. Yoke length, span, rotation and bus pattern are visual.
export function arrays(p: OuterProbe) {
  const g = p.c.group('solar', vec([1.01, -0.67, -0.72]))
  const angle = -0.414
  const a: Pt = [0, Math.cos(angle), Math.sin(angle)]
  const b: Pt = [0, -Math.sin(angle), Math.cos(angle)]
  for (const s of sides) {
    const at = (x: number, y = 0, z = 0): Pt => off(off([s * x, -0.013, -0.051], a, y), b, z)
    p.axis(g, 'wing-drive', at(1.715), X, 0.158, 0.192, alloy)
    p.axis(g, 'wing-rotor', at(1.841), X, 0.124, 0.076, bronze)
    p.axis(g, 'wing-axis', at(1.934), X, 0.051, 0.135, carbon)
    for (const v of sides) {
      p.rod(g, 'wing-yoke', at(1.904), at(2.291, v * 0.763), 0.026, silver)
      p.rod(g, 'wing-yoke-strut', at(2.106, v * 0.398), at(2.29, v * 0.105), 0.017, carbon)
      p.cable(
        g,
        'wing-drive-harness',
        [
          at(1.658, 0.11 * v, 0.135),
          at(1.872, 0.064 * v, 0.145),
          at(2.053, 0.309 * v, 0.038),
          at(2.278, 0.568 * v, 0.017),
        ],
        0.014,
        foil,
      )
    }
    const w = 1.197,
      h = 1.738
    for (let i = 0; i < 3; i++) {
      const l = 2.298 + i * (w + 0.028)
      const x = l + w * 0.5
      const box = (tag: string, point: Pt, size: Pt, color: string) =>
        (p.box(g, tag, point, size, color).rotation.x = angle)
      const tile = (
        tag: string,
        y: number,
        z: number,
        h2: number,
        nx: number,
        ny: number,
        dx: number,
        dy: number,
        col: string,
      ) => (p.tiles(g, tag, at(x, y, z), w - 0.054, h2, nx, ny, dx, dy, col).rotation.x = angle)
      box('Tianwen-wing-leaf', at(x), [w, h, 0.024], alloy)
      for (const d of sides) {
        tile(
          'cell-matrix',
          d * 0.424,
          0.0129,
          0.824,
          12,
          12,
          0.972,
          0.963,
          i === 1 ? '#1b3b69' : '#1d4275',
        )
        tile('cell-contacts', d * 0.424, 0.0134, 0.812, 4, 1, 0.014, 1, '#c1bbc0')
        box('reverse-wing-brace', at(x, d * 0.38, -0.023), [w - 0.046, 0.022, 0.022], carbon)
        box('blade-wall', at(x, d * (h / 2 - 0.008)), [w, 0.016, 0.041], silver)
        box('blade-edge', at(x + d * (w / 2 - 0.011)), [0.022, h, 0.037], foil)
        p.axis(g, 'blade-hinge', at(l - 0.014, 0.715 * d), a, 0.029, 0.135, bronze)
        p.cable(
          g,
          'string-interconnect',
          [
            at(l - 0.061, d * 0.501, -0.024),
            at(l - 0.024, d * 0.508, -0.045),
            at(l + 0.042, d * 0.501, -0.024),
          ],
          0.009,
          foil,
        )
      }
      box('cell-bus', at(x, 0, 0.015), [w, 0.016, 0.004], silver)
    }
  }
}

// Nominal 2.50 m aperture, flat cut edges visible in onboard drawings.
// The cut height, illustrative focus, and deployed arm/pointing are not FK.
function reflector(p: OuterProbe) {
  const g = p.c.group('antenna', vec([0.97, 1.02, -1.28]))
  const frame: Pt = [0.588, 1.345, -2.108]
  const n = unit([-0.412, 0.372, -1])
  const x = vec(Y).cross(vec(n)).normalize().toArray()
  const y = vec(n).cross(vec(x)).normalize().toArray()
  const point = (u: number, v: number, w: number): Pt => off(off(off(frame, x, u), y, v), n, w)
  const radius = 1.25,
    cut = 0.903
  const f = 1.259
  const surface = (u: number, v: number, d = 0) => point(u, v, (u * u + v * v) / (4 * f) + d)
  const grid = (i: number, j: number, d: number) => {
    const v = (j / 12 - 1) * cut
    const u = Math.sqrt(radius ** 2 - v * v) * (i / 16 - 1)
    return surface(u, v, d)
  }
  const rim: [Pt, Pt][] = []
  for (const [d, col] of [
    [0, '#dbe1e0'],
    [-0.021, '#717f88'],
  ] as const) {
    const verts: number[] = [],
      idx: number[] = []
    for (let i = 0; i <= 32; i++)
      for (let j = 0; j <= 24; j++) {
        const id = verts.length / 3
        verts.push(...grid(i, j, d))
        if (i < 32 && j < 24) {
          if (d === 0) idx.push(id, id + 25, id + 1, id + 1, id + 25, id + 26)
          else idx.push(id, id + 1, id + 25, id + 1, id + 26, id + 25)
        }
      }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    p.mesh(g, d === 0 ? 'TW1-HGA-reflector' : 'TW1-HGA-back', geo, [0, 0, 0], col)
  }
  for (const i of [0, 32])
    for (let j = 0; j < 24; j++) rim.push([grid(i, j, -0.011), grid(i, j + 1, -0.011)])
  for (const j of [0, 24])
    for (let i = 0; i < 32; i++) rim.push([grid(i, j, -0.011), grid(i + 1, j, -0.011)])
  p.spars(g, 'rim-strips', rim, 0.019, silver)
  p.axis(g, 'feed-shell', point(0, 0, 0.122), n, 0.112, 0.248, alloy, 0.156, true, 28)
  p.axis(g, 'feed-throat', point(0, 0, 0.248), n, 0.138, 0.006, black)
  p.axis(g, 'subreflector', point(0, 0, 0.737), n, 0.196, 0.095, alloy, 0.144, true, 28)
  p.ring(g, 'subreflector-band', point(0, 0, 0.693), n, 0.192, 0.014, silver)
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12
    const span = Math.min(radius, cut / Math.max(Math.abs(Math.sin(a)), 0.001))
    const tip = (r: number, d = 0) => surface(Math.cos(a) * r, Math.sin(a) * r, d)
    p.cable(
      g,
      'reflector-rib',
      [tip(0.107, -0.044), tip(0.5 * span, -0.045), tip(span, -0.029)],
      0.021,
      carbon,
    )
    if (i % 4 === 0) {
      const top = point(0.143 * Math.cos(a), 0.143 * Math.sin(a), 0.733)
      p.rod(g, 'subreflector-support', tip(span - 0.031, 0.012), top, 0.016, silver)
      p.ball(g, 'strut-foot', tip(span - 0.031, 0.012), 0.039, bronze)
    }
  }
  p.axis(g, 'dish-bearing', point(0, 0, -0.176), n, 0.194, 0.327, bronze)
  const root: Pt = [0.781, 0.538, -1.464]
  const elbow: Pt = [0.88, 0.93, -1.773]
  p.axis(g, 'HGA-root', root, X, 0.134, 0.353, silver)
  p.axis(g, 'HGA-elbow', elbow, X, 0.12, 0.272, alloy)
  for (const s of sides) {
    p.rod(g, 'HGA-deploy-link', off(root, X, 0.118 * s), off(elbow, X, 0.104 * s), 0.05, foil)
    p.rod(g, 'HGA-gimbal', off(elbow, X, 0.105 * s), point(0.121 * s, 0, -0.273), 0.045, silver)
  }
  p.cable(
    g,
    'HGA-waveguide',
    [off(root, Y, -0.133), off(root, X, 0.175), off(elbow, X, 0.187), point(0, -0.159, -0.209)],
    0.028,
    bronze,
  )
}

export function communications(p: OuterProbe) {
  reflector(p)
  const g = p.c.group('relay', vec([-1.48, 0.887, -0.67]))
  const start: Pt = [-0.33, 0.697, 0.917]
  const stem: Pt = [-0.435, 0.958, 0.857]
  const base: Pt = [-0.683, 1.094, 0.848]
  p.axis(g, 'relay-pivot', start, Y, 0.097, 0.12, alloy)
  p.rod(g, 'relay-arm', start, stem, 0.043, silver)
  p.rod(g, 'relay-boom', stem, base, 0.039, foil)
  p.axis(g, 'relay-drive', stem, X, 0.081, 0.157, bronze)
  p.box(g, 'X-relay-case', base, [0.321, 0.207, 0.111], alloy)
  p.box(g, 'X-relay-panel', off(base, Z, 0.065), [0.311, 0.197, 0.024], white)
  p.tiles(g, 'X-relay-face', off(base, Z, 0.078), 0.286, 0.172, 4, 3, 0.804, 0.782, '#babdc1')
}
