import * as T from 'three'
import { OuterProbe, radial, sides, tau } from '../outerProbeParts'
import {
  type Pt,
  X,
  Y,
  Z,
  vec,
  neg,
  off,
  unit,
  alloy,
  silver,
  white,
  bronze,
  foil,
  black,
  carbon,
  blue,
} from '../esaProbeParts'

const zero: Pt = [0, 0, 0]
const gold = '#c09a53',
  umber = '#806039',
  cloth = '#a99e85',
  enamel = '#d3d0bd'
const point = (a: number, r: number, y: number): Pt => [
  r * Math.cos(a),
  y,
  r * Math.sin(a),
]
const y0 = -0.386 // nose relative to the bottom face of the experiment platform
const height = 0.985
const tail = y0 + height
const angle = ((90 - 59.8) * Math.PI) / 180
const nose = 1.25,
  shoulder = 0.05
const center = 1.35 - shoulder
const tangentR = nose * Math.sin(angle)
const rimY =
  y0 + nose - (nose - shoulder) / Math.cos(angle) + center * Math.tan(angle)
const noseY = (r: number) => y0 + nose - Math.sqrt(nose * nose - r * r)
const shieldY = (r: number) =>
  r <= tangentR ? noseY(r) : noseY(tangentR) + (r - tangentR) * Math.tan(angle)

type Profile = [number, number][]
function blanket(
  p: OuterProbe,
  g: T.Group,
  name: string,
  profile: Profile,
  amplitude: number,
  color: string,
) {
  const segments = 84,
    data: number[] = []
  function at(j: number, i: number) {
    const a = (i * tau) / segments
    const [r, y] = profile[j]
    const f =
      j === 0 || j === profile.length - 1
        ? 0
        : amplitude *
          (Math.sin(29 * a + j * 4.1) * 0.42 +
            Math.sin(19 * a - j * 0.19) * 0.42 +
            Math.cos(7 * a + j * 3.73) * 0.23)
    return point(a, r + f * 0.57, y + f)
  }
  for (let i = 0; i < segments; i++)
    for (let j = 0; j < profile.length - 1; j++) {
      const a = at(j, i),
        b = at(j, i + 1),
        c = at(j + 1, i),
        d = at(j + 1, i + 1)
      data.push(...a, ...c, ...b, ...b, ...c, ...d)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(data, 3))
  geo.computeVertexNormals()
  const m = p.mesh(g, name, geo, zero, color)
  const mat = m.material as T.MeshStandardMaterial
  mat.roughness = 0.4
  mat.metalness = 0.54
}

/** NASA/TM-2009-215732 fig. B-1. The 1.25 m spherical nose is tangent to
 * the 59.8° half cone. The 50 mm shoulder is tangent to the same line.
 * The smaller aft cover is recessed inside the lip of the forebody. */
export function entryShell(p: OuterProbe, front: T.Group, cover: T.Group) {
  const patch = Math.sqrt(0.17 / Math.PI)
  const edge = center + shoulder * Math.sin(angle)
  const shield: Profile = []
  for (let j = 0; j <= 14; j++)
    shield.push([(j * edge) / 14, shieldY((j * edge) / 14)])
  for (let j = 1; j <= 8; j++) {
    const t = angle + ((Math.PI / 2 - angle) * j) / 8
    shield.push([
      center + shoulder * Math.sin(t),
      rimY - shoulder * Math.cos(t),
    ])
  }
  shield.push([1.34, rimY + 0.012], [1.308, rimY + 0.012], [1.29, rimY + 0.004])
  for (let i = 12; i >= 0; i--) shield.push([i * 0.1, shieldY(i * 0.1) + 0.039])
  p.profile(front, 'entry-front-shield', zero, Y, shield, '#624231', 72)
  const thermal: Profile = [[0, y0]]
  for (let j = 1; j <= 5; j++) {
    const r = (patch * j) / 5
    thermal.push([r, noseY(r) - 0.001])
  }
  p.profile(front, 'thermal-window', zero, Y, thermal, white, 56)
  p.ring(front, 'window-seam', [0, noseY(patch), 0], Y, patch, 0.005, alloy)
  const outside: Profile = [],
    inside: Profile = []
  for (let i = 0; i <= 10; i++) {
    const r = patch + ((edge - patch) * i) / 10
    outside.push([r, shieldY(r) - 0.009])
    const ri = 0.78 + (0.51 * i) / 10
    inside.push([ri, shieldY(ri) + 0.046])
  }
  blanket(p, front, 'fore-blanket', outside, 0.009, '#cea65f')
  blanket(p, front, 'inner-blanket', inside, 0.009, gold)
  p.ring(
    front,
    'forebody-edge',
    [0, rimY + 0.002, 0],
    Y,
    1.334,
    0.011,
    '#c3b188',
  )
  p.ring(
    front,
    'shield-retaining-ring',
    [0, rimY - 0.012, 0],
    Y,
    1.335,
    0.009,
    umber,
  )
  const seams: [Pt, Pt][] = []
  for (let i = 0; i < 24; i++) {
    const a = (tau * i) / 24
    for (let j = 1; j < outside.length; j++) {
      const [r1, h1] = outside[j - 1],
        [r2, h2] = outside[j]
      seams.push([point(a, r1, h1 - 0.002), point(a, r2, h2 - 0.002)])
    }
    seams.push([
      point(a, 0.79, shieldY(0.79) + 0.049),
      point(a, 1.287, shieldY(1.287) + 0.049),
    ])
  }
  p.spars(front, 'forebody-blanket-seams', seams, 0.0033, bronze)
  p.profile(
    front,
    'entry-shield-inner-ring',
    zero,
    Y,
    [
      [0.737, -0.056],
      [0.737, 0.036],
      [0.803, 0.038],
      [0.806, -0.044],
    ],
    carbon,
    56,
  )
  p.ring(front, 'entry-shield-interface', [0, 0.038, 0], Y, 0.782, 0.014, alloy)
  for (let i = 0; i < 3; i++) {
    const a = (tau * i) / 3 + 0.32
    p.tangent(
      front,
      'shield-latch',
      point(a, 0.778, 0.063),
      a,
      [0.075, 0.058, 0.12],
      silver,
    )
    p.axis(
      front,
      'latch-socket',
      point(a, 0.778, 0.095),
      Y,
      0.023,
      0.012,
      carbon,
    )
  }

  const top: Profile = [
    [0.79, 0.048],
    [0.79, 0.092],
    [0.784, 0.14],
    [0.759, 0.211],
    [0.722, 0.27],
    [0.672, 0.33],
    [0.612, 0.392],
    [0.554, 0.448],
    [0.484, 0.509],
    [0.36, 0.551],
    [0.225, 0.591],
    [0.16, tail],
  ]
  p.profile(
    cover,
    'entry-back-cover',
    zero,
    Y,
    [
      [0.765, 0.047],
      [0.755, 0.166],
      [0.7, 0.267],
      [0.474, 0.485],
      [0.158, tail - 0.016],
      [0.16, tail],
    ],
    cloth,
    56,
  )
  blanket(p, cover, 'folded-thermal-blanket', top, 0.01, '#deae57')
  const coverSeams: [Pt, Pt][] = []
  for (let i = 0; i < 12; i++) {
    const a = (tau * i) / 12
    for (let j = 1; j < top.length; j++) {
      const [ra, ya] = top[j - 1],
        [rb, yb] = top[j]
      coverSeams.push([
        point(a, ra + 0.003, ya + 0.003),
        point(a, rb + 0.003, yb + 0.003),
      ])
    }
  }
  p.spars(cover, 'aft-blanket-seams', coverSeams, 0.003, umber)
  for (let i = 0; i < 3; i++) {
    const a = (tau * i) / 3 + 0.32
    const at = (r: number, y: number, t: number): Pt =>
      off(point(a, r, y), radial(a + Math.PI / 2), t)
    p.tangent(
      cover,
      'release-bracket',
      point(a, 0.8, 0.103),
      a,
      [0.047, 0.075, 0.107],
      alloy,
    )
    for (const s of sides) {
      p.rod(
        cover,
        'cover-retainer',
        at(0.818, 0.091, s * 0.043),
        at(0.749, 0.251, s * 0.033),
        0.011,
        silver,
      )
      p.axis(
        cover,
        'bolt-head',
        at(0.826, 0.112, s * 0.029),
        radial(a),
        0.01,
        0.013,
        carbon,
      )
    }
  }
  p.ring(cover, 'aft-lower-band', [0, 0.068, 0], Y, 0.788, 0.009, bronze)
  p.ring(cover, 'aft-middle-band', [0, 0.27, 0], Y, 0.722, 0.006, bronze)
  p.ring(
    cover,
    'parachute-aperture',
    [0, tail - 0.009, 0],
    Y,
    0.154,
    0.009,
    alloy,
  )
  p.axis(
    cover,
    'rear-cover-parachute-membrane',
    [0, tail - 0.009, 0],
    Y,
    0.15,
    0.011,
    enamel,
    0.15,
    true,
    40,
  )
  for (let j = 0; j < 12; j++) {
    const a = (tau * j) / 12
    p.axis(
      cover,
      'membrane-retainer',
      point(a, 0.152, tail - 0.0016),
      Y,
      0.004,
      0.002,
      carbon,
    )
  }
}

export { zero, gold, cloth, enamel, point, blanket, type Profile }
