import * as T from 'three'
import { sides, tau } from '../outerProbeParts'
import {
  type Pt,
  X,
  Y,
  Z,
  vec,
  off,
  neg,
  unit,
  alloy,
  bronze,
  silver,
  white,
  carbon,
  black,
} from '../esaProbeParts'
import { Lander, earth, top, amber, copper, tape, steel } from './platform'

function arrays(p: Lander) {
  const g = p.assembly('solar', [-1.13, 0.75, 0.34])
  for (const s of sides) {
    const slope = ((s > 0 ? -12 : -4) * Math.PI) / 180
    const far: Pt = [s * Math.cos(slope), Math.sin(slope), 0],
      normal: Pt = [-s * Math.sin(slope), Math.cos(slope), 0]
    const hinge: Pt = [1.81 * s, 1.71, 0]
    const span = 1.24,
      width = 2.146
    const at = (u: number, v: number, h = 0): Pt =>
      off(off(off(hinge, far, u), Z, v), normal, h)
    const shape = (z: number, l = 0, d = span, b = width / 2, k = 0.263): Pt[] =>
      [
        [l, -b + k],
        [l + k, -b],
        [d, -b],
        [d, b],
        [l + k, b],
        [l, b - k],
      ].map(([x, y]) => at(x, y, z))
    const panel = p.c.loft(g, [shape(-0.022), shape(0.021)], alloy, true)
    panel.name = 'azimuth-wing'
    p.triangle(
      g,
      'cell-substrate',
      shape(0.022, 0.024, span - 0.024, width / 2 - 0.024),
      carbon,
    )
    // Keep the cover glass clear of chamfered inboard corners.
    const n = 14,
      m = 24,
      w = 1.178 / n,
      h = 2.07 / m
    const xyz: number[] = [],
      faces: number[] = []
    for (let j = 0; j < m; j++)
      for (let i = 0; i < n; i++) {
        const u = 0.031 + (i + 0.5) * w,
          v = (j - 11.5) * h
        if (Math.abs(v) + h / 2 > width / 2 - 0.291 + u - w / 2) continue
        const b = xyz.length / 3
        for (const [x, y] of [
          [-1, -1],
          [-1, 1],
          [1, 1],
          [1, -1],
        ])
          xyz.push(...at(u + x * w * 0.46, v + y * h * 0.465, 0.0237))
        if (s === 1) faces.push(b, b + 1, b + 2, b, b + 2, b + 3)
        else faces.push(b, b + 2, b + 1, b, b + 3, b + 2)
      }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    geo.setIndex(faces)
    geo.computeVertexNormals()
    p.mesh(g, 'cut-corner-cells', geo, [0, 0, 0], s === 1 ? '#234c78' : '#23446a')
    const pairs: [Pt, Pt][] = []
    const vertices = shape(0.024)
    for (const [i, v] of vertices.entries()) pairs.push([v, vertices[(i + 1) % 6]])
    p.spars(g, 'panel-rim', pairs, 0.01, silver)
    for (const v of [-0.515, 0, 0.515])
      p.rod(g, 'cell-rail', at(0.02, v, 0.023), at(1.215, v, 0.023), 0.004, tape)
    for (const v of [-0.66, 0.66]) {
      p.rod(g, 'wing-yoke', [1.603 * s, 1.687, v], at(0.027, v), 0.041, steel)
      p.axis(g, 'array-hinge', at(0.003, v), Z, 0.067, 0.21, bronze)
      p.axis(g, 'hinge-sleeve', at(0.003, v), Z, 0.071, 0.117, silver)
      p.rod(g, 'panel-brace', at(0.018, v, -0.05), at(0.923, v * 0.48, -0.04), 0.016, steel)
    }
    p.cable(
      g,
      'array-harness',
      [
        [1.602 * s, 1.65, 0.49],
        [1.74 * s, 1.536, 0.502],
        at(0.067, 0.5, -0.085),
        at(0.29, 0.508, -0.034),
      ],
      0.015,
      copper,
    )
  }
  // Fixed deck cells shown separately from the two side panels.
  p.box(g, 'dorsal-solar-insert', [0, top + 0.025, -0.778], [0.992, 0.02, 0.405], carbon)
  const tiles = p.tiles(
    g,
    'deck-cells',
    [0, top + 0.036, -0.778],
    0.975,
    0.395,
    14,
    6,
    0.938,
    0.936,
    '#214571',
  )
  tiles.rotation.x = -Math.PI / 2
}

function relay(p: Lander) {
  const g = p.assembly('antenna', [0.345, 0.618, -1.54])
  const pivot: Pt = [0.419, 2.221, -1.403]
  p.axis(g, 'HGA-az-motor', [0.419, 2.054, -1.403], Y, 0.088, 0.137, silver)
  p.axis(g, 'HGA-az-cap', [0.419, 2.127, -1.403], Y, 0.092, 0.022, bronze)
  p.axis(g, 'HGA-pitch', pivot, X, 0.053, 0.219, silver)
  for (const s of sides) {
    p.box(g, 'HGA-fork', off(off(pivot, Y, -0.056), X, s * 0.081), [0.025, 0.116, 0.062], steel)
    p.axis(g, 'HGA-axle', off(pivot, X, 0.104 * s), X, 0.047, 0.021, bronze)
  }
  const rim = off(pivot, earth, 0.153)
  p.rod(g, 'HGA-mount', pivot, rim, 0.044, steel)
  const axis = unit(vec(X).addScaledVector(vec(earth), -earth[0]).toArray())
  const lateral = vec(earth).cross(vec(axis)).normalize().toArray()
  const at = (u: number, v: number, w: number): Pt =>
    off(off(off(rim, axis, u), lateral, v), earth, w)
  const path: [number, number][] = Array.from({ length: 16 }, (_, i) => {
    const r = (i * 0.213) / 15
    return [r, 0.05 * ((r / 0.213) ** 2 - 1)]
  })
  p.profile(g, 'Earth-link', rim, earth, path, white, 42)
  p.ring(g, 'dish-rim', rim, earth, 0.214, 0.005, alloy)
  for (let i = 0; i < 3; i++) {
    const a = (i * tau) / 3
    p.rod(
      g,
      'feed-leg',
      at(0.2 * Math.cos(a), 0.2 * Math.sin(a), -0.003),
      at(0, 0, 0.161),
      0.0045,
      alloy,
    )
  }
  p.axis(g, 'HGA-feed', at(0, 0, 0.158), earth, 0.019, 0.042, copper, 0.014)
  p.cable(
    g,
    'dish-lead',
    [
      [0.29, 2.003, -1.381],
      [0.296, 2.156, -1.42],
      [0.314, 2.217, -1.4],
      off(pivot, earth, 0.06),
    ],
    0.009,
    amber,
  )
  for (const s of sides) {
    const ant: Pt = [s * 0.84, top + 0.123, -0.72]
    p.axis(g, 'mast-base', off(ant, Y, -0.041), Y, 0.044, 0.132, white)
    p.axis(g, 'short-antenna', off(ant, Y, 0.089), Y, 0.006, 0.253, silver)
    p.axis(g, 'top-cap', off(ant, Y, 0.214), Y, 0.01, 0.014, alloy)
  }
}

function cameras(p: Lander) {
  const mast = p.assembly('tcam', [-0.91, 1.184, 0.54])
  const origin: Pt = [-0.042, top + 0.043, 0.937]
  const pos = (u: number, v: number, w = 0): Pt => off(off(off(origin, X, u), Y, v), Z, w)
  p.box(mast, 'TCAM-platform', origin, [0.248, 0.045, 0.253], silver)
  p.axis(mast, 'TCAM-mast', pos(0, 0.217), Y, 0.053, 0.425, bronze)
  for (const h of [0.046, 0.354]) {
    p.axis(mast, 'TCAM-collar', pos(0, h), Y, 0.069, 0.046, silver)
  }
  p.axis(mast, 'TCAM-pan', pos(0, 0.431), Y, 0.098, 0.079, steel)
  p.axis(mast, 'TCAM-tilt', pos(0, 0.553), X, 0.064, 0.36, silver)
  for (const s of sides) {
    p.box(mast, 'TCAM-yoke', pos(s * 0.141, 0.498), [0.042, 0.146, 0.129], alloy)
    p.axis(mast, 'TCAM-pin', pos(s * 0.182, 0.553), X, 0.038, 0.036, bronze)
  }
  p.box(mast, 'TCAM-camera', pos(0, 0.557), [0.221, 0.181, 0.2], white)
  p.telescope(mast, 'TCAM', pos(0, 0.552, 0.081), Z, 0.062, 0.113, alloy)
  p.cable(
    mast,
    'TCAM-line',
    [pos(0.061, 0.037), pos(0.072, 0.395), pos(0.156, 0.413), pos(0.164, 0.545)],
    0.008,
    copper,
  )
  const d = p.assembly('instruments', [1.162, -0.709, -0.753])
  const l: Pt = [-0.689, 0.665, -0.863]
  p.box(d, 'descent-head', l, [0.178, 0.208, 0.196], alloy)
  p.telescope(d, 'descent', off(l, Y, -0.077), neg(Y), 0.061, 0.085, bronze)
  p.box(d, 'descent-strap', off(l, X, 0.106), [0.032, 0.19, 0.199], steel)
  for (const x of [-0.196, 0.196]) {
    const centre: Pt = [x, 1.73, 1.259]
    p.box(d, 'monitor-box', centre, [0.13, 0.14, 0.117], silver)
    p.telescope(
      d,
      'monitor',
      off(centre, Z, 0.056),
      unit([0.13 * Math.sign(x), -0.716, 1]),
      0.034,
      0.078,
      alloy,
    )
  }
  const gnc = p.assembly('gnc', [0.43, -1.1, 0.931])
  for (const s of sides) {
    const z = s * 0.958
    p.box(gnc, 'range-bracket', [0.565, 0.713, z], [0.334, 0.095, 0.229], alloy)
    for (const a of sides) {
      p.axis(gnc, 'range-rim', [0.565 + a * 0.079, 0.642, z], Y, 0.061, 0.099, steel)
      p.axis(
        gnc,
        'range-window',
        [0.565 + a * 0.079, 0.59, z],
        Y,
        0.046,
        0.009,
        a === 1 ? '#608596' : black,
      )
    }
  }
  const v: Pt = unit([-0.34, -0.942, 0.22])
  p.box(gnc, 'avoidance-head', [-0.781, 0.706, 0.74], [0.244, 0.102, 0.247], carbon)
  p.telescope(gnc, 'avoidance', [-0.785, 0.68, 0.742], v, 0.067, 0.156, silver)
}

function extremeUV(p: Lander) {
  const g = p.assembly('euv', [0.1, 1.075, -1.287])
  const centre: Pt = [-0.485, 2.213, -1.39]
  const at = (d: number) => off(centre, earth, d)
  p.box(g, 'EUV-pedestal', [-0.485, 2.082, -1.39], [0.22, 0.167, 0.224], steel)
  p.axis(g, 'EUV-platform', [-0.485, 2.155, -1.39], X, 0.046, 0.304, alloy)
  const q = new T.Quaternion().setFromUnitVectors(vec(Y), vec(earth))
  const tube = p.mesh(
    g,
    'EUVC-cowl',
    new T.CylinderGeometry(0.121, 0.123, 0.321, 32, 1, true),
    centre,
    white,
  )
  tube.quaternion.copy(q)
  p.axis(g, 'EUV-endcap', at(-0.159), earth, 0.125, 0.021, alloy)
  for (const u of [-0.132, 0.136]) p.ring(g, 'EUV-retainer', at(u), earth, 0.121, 0.008, steel)
  const mirror: [number, number][] = Array.from({ length: 14 }, (_, i) => {
    const r = (0.103 * i) / 13
    return [r, 0.24 - Math.sqrt(0.24 * 0.24 - r * r)]
  })
  p.internal(p.profile(g, 'EUV-spherical-mirror', at(-0.143), earth, mirror, '#c2d5de', 36))
  p.axis(g, 'EUV-MCP', at(0.013), earth, 0.027, 0.034, carbon, 0.027, false)
  p.axis(g, 'EUV-thin-filter', at(-0.006), earth, 0.022, 0.002, '#587e9c', 0.022, false)
  for (let i = 0; i < 3; i++) {
    const a = (tau * i) / 3,
      arm: Pt = new T.Vector3(0.119 * Math.cos(a), 0, 0.119 * Math.sin(a))
        .applyQuaternion(q)
        .toArray()
    p.rod(g, 'EUV-MCP-brace', at(0.022), off(at(0.022), arm, 1), 0.0031, bronze, false)
  }
  p.box(g, 'EUV-service', [-0.632, 2.058, -1.422], [0.102, 0.121, 0.174], alloy)
  p.cable(
    g,
    'EUV-wiring',
    [[-0.63, 2.067, -1.45], [-0.68, 2.124, -1.318], [-0.553, 2.222, -1.274], at(-0.171)],
    0.008,
    copper,
  )
}

export function instruments(p: Lander) {
  arrays(p)
  relay(p)
  cameras(p)
  extremeUV(p)
}
