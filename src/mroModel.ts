import * as T from 'three'
import anchors from '../research/mro-assembly-v26.json'
import type { ModelBuilderContext as Builder, Point3 as P } from './modelTypes'

// Mars Reconnaissance Orbiter. The coordinates below use MRO_SPACECRAFT,
// metres, with the origin at separation. The display rotates the assembly
// 180 degrees about +Z, matching the +Z drawing in mro_v17.tf. The replay
// removes that display rotation and drives three nested frames independently.
// Only positions read from the kernel and named dimensions have metric claims.
const { sin, cos, PI } = Math
const V = (...p: P) => new T.Vector3(...p)
const dark = '#243141',
  carbon = '#172331',
  metal = '#c2cbd1',
  alloy = '#83929b',
  white = '#f0ede2'
const foil = '#cf9239',
  edge = '#efbb60',
  ochre = '#95561d',
  glass = '#6692a5',
  black = '#090f1a'
const X: P = [1, 0, 0],
  Y: P = [0, 1, 0],
  Z: P = [0, 0, 1]
const basis = (q: number[][]) =>
  new T.Matrix4().set(
    ...(q[0] as P),
    0,
    ...(q[1] as P),
    0,
    ...(q[2] as P),
    0,
    0,
    0,
    0,
    1,
  )

class Part {
  group: T.Group
  frame: T.Group
  constructor(
    readonly c: Builder,
    readonly id: string,
    direction: P,
  ) {
    this.group = c.group(id, V(...direction))
    this.group.rotation.z = PI
    this.frame = this.group
  }
  reference(name: string, rotation: number[][], xyz: number[]) {
    const child = new T.Group()
    child.name = name
    child.position.fromArray(xyz)
    child.setRotationFromMatrix(basis(rotation))
    this.group.add(child)
    this.frame = child
  }
  finish(obj: T.Mesh, name: string) {
    obj.name = name
    if (this.frame !== this.group) this.frame.add(obj)
    const mat = obj.material as T.MeshStandardMaterial
    const color = mat.color.getHexString()
    if ([foil, edge, ochre].includes('#' + color)) {
      mat.metalness = 0.71
      mat.roughness = 0.45
    }
    if ([alloy, metal].includes('#' + color)) {
      mat.metalness = 0.5
      mat.roughness = 0.41
    }
    return obj
  }
  mesh(
    name: string,
    geometry: T.BufferGeometry,
    color: string,
    at: P = [0, 0, 0],
    skin = true,
  ) {
    return this.finish(this.c.mesh(this.group, geometry, color, at, skin), name)
  }
  box(name: string, at: P, size: P, color = dark, skin = true) {
    return this.finish(this.c.box(this.group, size, at, color, skin), name)
  }
  bar(name: string, from: P, to: P, r: number, color = metal, skin = true) {
    return this.finish(
      this.c.detailRod(this.group, from, to, r, color, skin),
      name,
    )
  }
  barrel(
    name: string,
    at: P,
    axis: P,
    r: number,
    h: number,
    color: string,
    end = r,
    skin = true,
    steps = 28,
  ) {
    const obj = this.mesh(
      name,
      new T.CylinderGeometry(end, r, h, steps),
      color,
      at,
      skin,
    )
    obj.quaternion.setFromUnitVectors(V(...Y), V(...axis).normalize())
    return obj
  }
  lip(
    name: string,
    at: P,
    axis: P,
    r: number,
    t: number,
    color: string,
    skin = true,
  ) {
    const obj = this.mesh(
      name,
      new T.TorusGeometry(r, t, 6, 52),
      color,
      at,
      skin,
    )
    obj.quaternion.setFromUnitVectors(V(...Z), V(...axis).normalize())
    return obj
  }
}

// Keep each tapered corner at the exact location from the structure SPK.
// Normalized u runs from the inboard edge out to the tip, v towards +Y
// in each solar array's local coordinates.
function solarWing(c: Builder, plus: boolean) {
  const side = plus ? 1 : -1
  const data = plus ? anchors.px : anchors.mx
  const g = new Part(c, plus ? 'solar' : 'solar-mx', [-side * 1.64, 0.12, 0.29])
  const origin = data.pivot as P
  const base = V(...origin)
  const out = new T.Vector3(side * cos(PI / 12), 0, sin(PI / 12))
  const pivot = (d: number) => base.clone().addScaledVector(out, d).toArray()
  g.bar('solar-gimbal-support', pivot(-0.32), pivot(-0.085), 0.089, foil)
  g.barrel('solar-pivot', origin, out.toArray(), 0.11, 0.216, alloy)
  g.reference(data.frame, data.rest, data.pivot)
  const [tl, tr, br, bl] = data.corners.map((p) => new T.Vector3().fromArray(p))
  function panel(u: number, v: number, h = 0): P {
    return bl
      .clone()
      .lerp(br, u)
      .lerp(tl.clone().lerp(tr, u), v)
      .setZ(h)
      .toArray()
  }
  g.barrel('solar-inner-axis', [0, 0, 0], Y, 0.077, 0.298, metal)
  for (const n of [-1, 1]) {
    const p: P = [-0.062, n * 0.12, 0],
      v = n < 0 ? 0.09 : 0.91
    g.bar('array-yoke', p, panel(0.005, v, -0.026), 0.039, foil)
    g.bar(
      'array-yoke-brace',
      p,
      panel(0.005, n < 0 ? 0.38 : 0.62, -0.026),
      0.019,
      metal,
    )
    g.barrel('yoke-bearing', [0, n * 0.154, 0], Y, 0.053, 0.039, dark)
  }
  g.bar(
    'array-umbilical',
    [-0.08, 0, 0],
    panel(0.002, 0.51, -0.032),
    0.023,
    dark,
  )
  // 39 x 48 cells per panel is an illustrative packing. Each wing carries
  // the reported total count and summed front area, not a wiring diagram.
  const sideLength = Math.sqrt(9.5 / 3744),
    half = sideLength * 0.5
  const fields = [[], [], []] as number[][]
  for (const b of [0, 1]) {
    const u0 = b === 0 ? 0 : 0.505,
      u1 = b === 0 ? 0.495 : 1
    const rim = (h: number) => [
      panel(u0, 0, h),
      panel(u0, 1, h),
      panel(u1, 1, h),
      panel(u1, 0, h),
    ]
    g.finish(
      c.loft(g.group, [rim(-0.051), rim(0)], '#405370', true),
      'array-substrate',
    )
    for (const u of [u0, u1]) {
      g.bar(
        'panel-side-rail',
        panel(u, 0.002, -0.019),
        panel(u, 0.998, -0.019),
        0.018,
        metal,
      )
    }
    for (const v of [0.003, 0.997]) {
      g.bar(
        'panel-side-rail',
        panel(u0, v, -0.019),
        panel(u1, v, -0.019),
        0.018,
        alloy,
      )
    }
    for (let i = 0; i < 39; i++)
      for (let j = 0; j < 48; j++) {
        const u = u0 + 0.002 + ((u1 - u0 - 0.004) * (i + 0.5)) / 39
        const v = 0.002 + (0.996 * (j + 0.5)) / 48
        const [x, y, z] = panel(u, v, 0.003)
        const layer = fields[(((i / 6) | 0) + 2 * ((j / 8) | 0) + b) % 3]
        layer.push(
          x - half,
          y - half,
          z,
          x + half,
          y - half,
          z,
          x + half,
          y + half,
          z,
          x - half,
          y + half,
          z,
        )
      }
    for (const v of [0.125, 0.375, 0.625, 0.875]) {
      g.bar(
        'panel-rear-batten',
        panel(u0, v, -0.058),
        panel(u1, v, -0.058),
        0.012,
        alloy,
      )
    }
  }
  fields.forEach((pts, i) => {
    const geom = new T.BufferGeometry(),
      idx: number[] = []
    for (let j = 0; j < pts.length / 3; j += 4)
      idx.push(j, j + 1, j + 2, j, j + 2, j + 3)
    geom.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
    geom.setIndex(idx)
    geom.computeVertexNormals()
    const mesh = g.mesh(
      'mro-pv-cells',
      geom,
      ['#142a52', '#223761', '#182349'][i],
    )
    const mat = mesh.material as T.MeshStandardMaterial
    mat.side = T.FrontSide
    mat.roughness = 0.3
    mat.metalness = 0.14
    mat.polygonOffset = true
    mat.polygonOffsetFactor = -1
  })
  for (const v of [0.025, 0.23, 0.77, 0.975]) {
    g.bar(
      'panel-hinge',
      panel(0.5, v - 0.023, -0.022),
      panel(0.5, v + 0.023, -0.022),
      0.034,
      foil,
    )
  }
}

function antenna(c: Builder) {
  const h = anchors.hga
  const g = new Part(c, 'antenna', [0, 1.44, -0.83])
  const pivot = h.pivot as P
  const base: P = [0, -2.65, -1.02]
  for (const x of [-0.24, 0.24])
    g.bar('hga-pedestal', [x, base[1], base[2]], pivot, 0.058, alloy)
  g.barrel(
    'hga-base-drive',
    [0, -2.89, -1.266],
    [0, -1, -1],
    0.145,
    0.5,
    dark,
    0.114,
  )
  g.barrel('hga-gimbal', pivot, Y, 0.16, 0.276, foil)
  g.reference(h.frame, h.rest, pivot)
  const [x0, y0, z0] = h.centre,
    r = h.diameter / 2
  g.barrel('hga-elevation-motor', [0, 0, 0.05], Y, 0.12, 0.48, metal)
  g.box('twta-panel', [1.1, 0, 0.08], [1.58, 0.94, 0.104], alloy)
  g.bar('hga-trunnion', [0, 0, 0.09], [1.43, 0, 0.09], 0.074, foil)
  for (const s of [-1, 1]) {
    g.bar('hga-yoke', [0, 0.18 * s, 0.04], [1.7, 0.38 * s, 0.106], 0.042, metal)
    for (let i = 0; i < 3; i++) {
      g.box(
        'amplifier',
        [0.67 + i * 0.42, s * 0.213, -0.023],
        [0.324, 0.33, 0.125],
        i % 2 === 0 ? metal : foil,
      )
    }
  }
  // Projected diameter and reference points are supplied by NAIF. Focus,
  // parent paraboloid, offset and supporting structure are illustrative.
  const dish = new T.BufferGeometry()
  const positions: number[] = [],
    faces: number[] = []
  const f = 2.75,
    off = 1.63
  const profile = (a: number, k: number): P => {
    const u = k * r * cos(a),
      v = k * r * sin(a)
    return [x0 + u, y0 + v, z0 - 0.22 + (k * k * r * r + 2 * off * u) / (4 * f)]
  }
  positions.push(...profile(0, 0))
  const N = 96
  for (let j = 1; j <= 18; j++) {
    for (let i = 0; i < N; i++) {
      positions.push(...profile((i * 2 * PI) / N, j / 18))
      const a = (j - 1) * N + 1 + i,
        b = (j - 1) * N + 1 + ((i + 1) % N)
      if (j === 1) faces.push(0, a, b)
      else faces.push(a - N, a, b, b, b - N, a - N)
    }
  }
  dish.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  dish.setIndex(faces)
  dish.computeVertexNormals()
  g.mesh('hga-offset-reflector', dish, '#dedfd9')
  const rim = new T.CatmullRomCurve3(
    Array.from({ length: N }, (_, i) => V(...profile((i * 2 * PI) / N, 1))),
    true,
  )
  g.mesh('hga-rim', new T.TubeGeometry(rim, N, 0.022, 6, true), metal)
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6,
      outer = profile(a, 0.89),
      inner = profile(a, 0.26)
    g.bar(
      'dish-back-rib',
      [inner[0], inner[1], inner[2] - 0.045],
      [outer[0], outer[1], outer[2] - 0.023],
      0.014,
      alloy,
    )
    if (i % 2 === 1)
      g.bar(
        'dish-truss',
        [x0 + 0.55 * cos(a), 0.39 * sin(a), 0.123],
        inner,
        0.035,
        alloy,
      )
  }
  const sub: P = [x0 - off, 0, 1.675],
    feed: P = [0.24, 0, 0.484]
  g.barrel('x-band-feed', feed, [-0.51, 0, 0.86], 0.075, 0.31, foil, 0.123)
  g.bar('feed-support', [0.46, 0, 0.137], feed, 0.065, alloy)
  for (const s of [-1, 1]) {
    g.bar('secondary-tripod', [0.71, 0.39 * s, 0.12], sub, 0.022, alloy)
    g.bar('secondary-tripod', profile(s * PI * 0.78, 0.98), sub, 0.018, metal)
  }
  const secondary = g.mesh(
    'hga-ellipsoidal-secondary',
    new T.SphereGeometry(0.225, 40, 20),
    white,
    sub,
  )
  secondary.scale.z = 0.238
  secondary.rotation.y = -0.34
  for (const key of ['lga1', 'lga2'] as const) {
    const p = h[key] as P
    const start: P = key === 'lga1' ? profile(1.19, 1) : [1.71, 0, 0.061]
    g.bar('lga-bracket', start, p, 0.025, alloy)
    const axis = (key === 'lga1' ? h.lga1Axis : h.lga2Axis) as P
    const support = V(...p)
      .addScaledVector(V(...axis), -0.0565)
      .toArray()
    g.barrel('hga-' + key, support, axis, 0.068, 0.113, foil)
    g.barrel(key + '-patch', p, axis, 0.057, 0.0048, white)
  }
  const relay = new Part(c, 'relay', [-1.03, -0.21, 1.02])
  const pos = anchors.uhf as P
  relay.box('electra-mount', [pos[0], pos[1], 1.158], [0.31, 0.38, 0.162], foil)
  relay.bar('electra-stem', [pos[0], pos[1], 1.2], pos, 0.053, metal)
  relay.barrel('uhf-antenna', pos, Z, 0.117, 0.16, white, 0.081)
  relay.lip('uhf-band', pos, Z, 0.116, 0.014, alloy)
}

function bus(c: Builder) {
  const b = new Part(c, 'body', [-1.24, 0.45, -0.08])
  const face: P[] = [
    [-1.02, -2.47, -0.89],
    [1.02, -2.47, -0.89],
    [1.16, -1.45, -0.89],
    [1.14, -0.54, -0.89],
    [0.78, -0.16, -0.89],
    [-0.78, -0.16, -0.89],
    [-1.14, -0.54, -0.89],
    [-1.16, -1.45, -0.89],
  ]
  const section = (z: number) => face.map(([x, y]) => [x, y, z] as P)
  // Foil-covered enclosure. Leave the top optical bench free for HiRISE.
  const shell = section(0)
  for (let i = 0; i < shell.length; i++) {
    const [x, y] = shell[i],
      [u, v] = shell[(i + 1) % shell.length]
    const length = Math.hypot(x - u, y - v)
    const top = i === 0 || i === 1 || i === 7 ? 0.405 : 0.89
    const segment = b.box(
      'bus-side',
      [(x + u) / 2, (y + v) / 2, (top - 1.024) / 2],
      [length, 0.04, top + 1.024],
      i % 2 ? foil : '#dca84e',
    )
    segment.rotation.z = Math.atan2(v - y, u - x)
    b.bar('side-foil-seam', [x, y, top], [x, y, -1.03], 0.016, edge)
    for (const k of [0.07, 0.52, 0.93]) {
      b.bar(
        'blanket-tape',
        [x, y, (top + 1.024) * k - 1.024],
        [u, v, (top + 1.024) * k - 1.024],
        0.013,
        ochre,
      )
    }
  }
  const close = (z: number) =>
    b.finish(c.face(b.group, section(z), foil, true), 'aft-blanket')
  close(-1.028)
  // Multi-layer blanket joins and harnesses on the face opposite the cameras.
  // These are visual guides, not harness routing or an insulation cut plan.
  for (const s of [-1, 1]) {
    b.box(
      'aft-blanket-cover',
      [s * 0.626, -1.967, -1.049],
      [0.71, 0.862, 0.032],
      s > 0 ? foil : '#ae742d',
    )
    if (s > 0)
      for (const z of [-1.212, -0.731]) {
        b.bar('aft-join', [-1.117, z, -1.035], [1.117, z, -1.035], 0.012, edge)
      }
    for (const x of [0.274, 0.976]) {
      b.bar(
        'aft-cover-edge',
        [s * x, -2.399, -1.066],
        [s * x, -1.534, -1.066],
        0.012,
        ochre,
      )
    }
    b.bar(
      'aft-join',
      [s * 0.126, -2.449, -1.04],
      [s * 0.126, -0.173, -1.04],
      0.014,
      edge,
    )
    b.bar(
      'aft-join',
      [s * 0.739, -1.496, -1.04],
      [s * 0.739, -0.195, -1.04],
      0.012,
      ochre,
    )
    b.bar(
      'aft-brace',
      [s * 0.272, -1.475, -1.043],
      [s * 0.701, -0.851, -1.043],
      0.022,
      edge,
    )
    for (let i = 0; i < 3; i++) {
      b.box(
        'blanket-tab',
        [s * 0.765, -0.887 - 0.215 * i, -1.046],
        [0.134, 0.04, 0.014],
        alloy,
      )
      b.box(
        'blanket-tab',
        [s * 0.14, -0.856 - 0.568 * i, -1.05],
        [0.087, 0.034, 0.018],
        alloy,
      )
    }
    b.bar(
      'rear-harness',
      [s * 0.292, -0.472, -1.069],
      [s * 0.66, -1.272, -1.07],
      0.024,
      carbon,
    )
    b.bar(
      'rear-harness',
      [s * 0.66, -1.272, -1.07],
      [s * 1.061, -1.423, -1.057],
      0.024,
      dark,
    )
  }
  const deck = (z: number, ...pts: number[][]) =>
    b.finish(
      c.face(
        b.group,
        pts.map(([x, y]) => [x, y, z] as P),
        foil,
        true,
      ),
      'forward-blanket',
    )
  deck(
    0.89,
    [-1.16, -1.45],
    [1.16, -1.45],
    [1.14, -0.54],
    [0.78, -0.16],
    [-0.78, -0.16],
    [-1.14, -0.54],
  )
  deck(0.405, [-1.02, -2.47], [1.02, -2.47], [1.16, -1.45], [-1.16, -1.45])
  b.box('equipment-bay-step', [0, -1.45, 0.647], [2.32, 0.015, 0.487], ochre)
  b.box('optical-bench', [0, -2.005, 0.423], [1.33, 0.929, 0.052], alloy)
  for (const x of [-1, 1]) {
    b.box(
      'avionics-bay-cover',
      [x * 0.81, -1.989, 0.768],
      [0.54, 0.97, 0.72],
      foil,
    )
    b.box(
      'instrument-mount',
      [x * 0.889, -1.644, 1.134],
      [0.299, 0.259, 0.031],
      alloy,
    )
    for (let i = 0; i < 3; i++) {
      b.box(
        'thermal-blanket',
        [x * 1.15, -0.751 - 0.262 * i, -0.089],
        [0.033, 0.249, 1.38],
        i === 1 ? ochre : foil,
      )
      b.box(
        'blanket-clasp',
        [x * 1.17, -0.751 - 0.262 * i, 0.13],
        [0.022, 0.039, 0.063],
        metal,
      )
    }
    for (const z of [-0.61, 0.6]) {
      b.box('thermal-louvre', [x * 1.167, -1.98, z], [0.05, 0.85, 0.7], dark)
      for (let i = 0; i < 7; i++) {
        b.box(
          'louvre-slat',
          [x * 1.201, -2.317 + i * 0.112, z],
          [0.035, 0.098, 0.647],
          i % 2 ? white : metal,
        ).rotation.z = x * 0.18
      }
    }
  }
  const frame = new Part(c, 'frame', [0.71, -0.72, 0.38])
  for (const y of [-2.49, -1.47, -0.157])
    frame.box(
      'honeycomb-deck',
      [0, y, -0.05],
      [y === -0.157 ? 1.56 : 2.13, 0.0628, 1.87],
      alloy,
      false,
    )
  for (const x of [-0.972, 0.972]) {
    for (const z of [-0.85, 0.374]) {
      frame.bar(
        'bus-longeron',
        [x, -2.52, z],
        [x, -0.38, z],
        0.044,
        alloy,
        false,
      )
      frame.bar(
        'bus-bracing',
        [x, -2.51, z],
        [-x, -1.48, z],
        0.026,
        metal,
        false,
      )
    }
    frame.box(
      'sada-seat',
      [x, -2.5354, 0.113],
      [0.276, 0.176, 0.247],
      metal,
      false,
    )
    frame.bar(
      'rear-hga-truss',
      [x, -2.453, -0.891],
      [0, -2.722, -1.22],
      0.053,
      metal,
      false,
    )
  }
  frame.barrel(
    'separation-ring',
    [0, -0.062, 0],
    Y,
    0.79,
    0.125,
    alloy,
    0.706,
    false,
    54,
  )
  frame.lip('separation-plane', [0, 0, 0], Y, 0.707, 0.032, metal)

  const t = new Part(c, 'tank', [-0.62, 0.08, -1.08])
  const tank = t.mesh(
    'hydrazine-envelope',
    new T.SphereGeometry(0.636, 40, 25),
    alloy,
    [0, -0.827, -0.084],
    false,
  )
  tank.scale.set(1.197, 0.995, 1.232)
  for (const y of [-0.98, -0.675]) {
    t.lip('tank-saddle', [0, y, -0.084], Y, 0.75, 0.022, dark, false)
  }
  // The launch press kit describes one separate pressurant tank.
  {
    const x = -0.811
    t.barrel(
      'helium-envelope',
      [x, -1.966, -0.21],
      Y,
      0.175,
      0.531,
      metal,
      0.175,
      false,
    )
    for (const y of [-2.238, -1.694])
      t.mesh(
        'pressure-dome',
        new T.SphereGeometry(0.175, 28, 14),
        alloy,
        [x, y, -0.21],
        false,
      )
    t.bar('tank-line', [x, -1.71, -0.21], [0, -1.276, -0.2], 0.018, edge, false)
  }
  const av = new Part(c, 'avionics', [1.25, -0.48, -1.19])
  for (const x of [-1, 1]) {
    if (x > 0)
      av.box(
        'radio-bay',
        [0.79, -2.041, -0.305],
        [0.319, 0.662, 0.649],
        dark,
        false,
      )
    av.box(
      'ni-h-battery',
      [0.926 * x, -0.77, 0.18],
      [0.21, 0.691, 0.81],
      alloy,
      false,
    )
    for (let j = 0; j < 6; j++)
      av.box(
        'battery-slot',
        [x * 0.926, -1.05 + 0.11 * j, 0.599],
        [0.192, 0.082, 0.023],
        dark,
        false,
      )
    for (let i = 0; i < 3; i++) {
      av.box(
        'equipment-box',
        [x * 0.31, -1.69 - i * 0.284, -0.396],
        [0.489, 0.236, 0.731],
        i % 2 ? metal : dark,
        false,
      )
      av.box(
        'avionics-connector',
        [x * 0.31, -1.69 - i * 0.284, -0.771],
        [0.27, 0.098, 0.032],
        edge,
        false,
      )
    }
  }
}

function thrusters(c: Builder) {
  const p = new Part(c, 'propulsion', [0, -1.22, -0.31])
  function engine(name: string, start: P, axis: P, r: number) {
    const at = (h: number) =>
      V(...start)
        .addScaledVector(V(...axis).normalize(), h * r)
        .toArray()
    p.barrel(
      name + '-chamber',
      at(0.52),
      axis,
      r * 0.57,
      1.17 * r,
      alloy,
      r * 0.46,
    )
    p.barrel(name, at(1.87), axis, r * 0.329, 1.62 * r, carbon, r)
    p.barrel(name + '-exit', at(2.69), axis, r * 0.909, 0.046 * r, black)
    p.lip('nozzle-brim', at(2.67), axis, r, 0.049 * r, metal)
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3
    engine('mro-maneuver', [0.336 * cos(a), -0.019, 0.336 * sin(a)], Y, 0.102)
    const b = a + PI / 6
    engine(
      'mro-correction',
      [0.572 * cos(b), -0.013, 0.572 * sin(b)],
      [0.08 * cos(b), 1, 0.08 * sin(b)],
      0.049,
    )
  }
  for (const s of [-1, 1])
    for (const n of [-1, 1]) {
      const pos: P = [s * 1.084, -0.63, n * 0.84]
      p.box('control-support', pos, [0.235, 0.215, 0.212], foil)
      for (const k of [-1, 1])
        engine(
          'mro-attitude',
          [1.175 * s, -0.63 + 0.069 * k, 0.914 * n],
          [s * 0.19, 0.8 * k, 0.62 * n],
          0.032,
        )
    }
}

function cameras(c: Builder) {
  const h = new Part(c, 'hirise', [0, 1.12, 1.053])
  for (const s of [-1, 1])
    for (const z of [0.72, 1.36]) {
      h.bar(
        'telescope-cradle',
        [s * 0.619, -1.484, z - 0.19],
        [s * 0.311, -1.821, z],
        0.037,
        metal,
      )
    }
  h.reference('MRO_HIRISE_OPTICAL_AXIS', anchors.hirise, [0.015, -2.005, 0.44])
  h.barrel(
    'hirise-baffle',
    [0, 0, 0.642],
    Z,
    0.423,
    1.267,
    foil,
    0.422,
    true,
    48,
  )
  h.barrel('hirise-throat', [0, 0, 1.367], Z, 0.411, 0.224, metal, 0.31)
  h.barrel('hirise-lens-hood', [0, 0, 1.53], Z, 0.295, 0.12, foil, 0.286)
  for (let j = 0; j < 8; j++) {
    const a = (j * PI) / 4
    h.bar(
      'hirise-flute',
      [0.426 * cos(a), 0.426 * sin(a), 0.083],
      [0.426 * cos(a), 0.426 * sin(a), 1.247],
      0.013,
      edge,
    )
  }
  for (const z of [0.041, 0.58, 1.25])
    h.lip('hirise-band', [0, 0, z], Z, 0.43, 0.02, z === 0.58 ? ochre : alloy)
  h.lip('hirise-brim', [0, 0, 1.589], Z, 0.273, 0.011, metal)
  h.barrel('hirise-stop', [0, 0, 1.593], Z, 0.264, 0.008, black)
  h.barrel('hirise-aperture', [0, 0, 1.599], Z, 0.25, 0.002, glass)
  h.barrel('secondary-shadow', [0, 0, 1.605], Z, 0.096, 0.01, black)
  for (let j = 0; j < 3; j++) {
    const a = (j * PI * 2) / 3
    h.bar(
      'secondary-support',
      [0, 0, 1.61],
      [0.26 * cos(a), 0.26 * sin(a), 1.61],
      0.0048,
      carbon,
    )
  }
  const f = new Part(c, 'instruments', [-1.3, 0.57, 0.889])
  f.box('ctx-electronics', [0.765, -1.974, 1.29], [0.483, 0.41, 0.329], foil)
  f.reference('MRO_CTX', anchors.ctx, [0.736, -1.982, 1.453])
  f.barrel('ctx-camera', [0, 0, 0.144], Z, 0.147, 0.288, white, 0.109)
  f.barrel('ctx-lens', [0, 0, 0.292], Z, 0.086, 0.008, black)
  f.lip('ctx-hood', [0, 0, 0.286], Z, 0.095, 0.014, alloy)
  f.frame = f.group
  f.box('marci-camera', [-0.752, -1.68, 1.24], [0.202, 0.299, 0.247], edge)
  f.barrel(
    'marci-hood',
    [-0.752, -1.685, 1.412],
    Z,
    0.053,
    0.112,
    carbon,
    0.063,
  )
  f.lip('marci-lens', [-0.752, -1.685, 1.468], Z, 0.049, 0.009, metal)
  f.box('opnav-body', [0.412, -0.438, -1.128], [0.345, 0.264, 0.241], metal)
  f.barrel(
    'opnav-camera',
    [0.41, -0.347, -1.279],
    [0, 0.619, -0.785],
    0.061,
    0.202,
    white,
    0.084,
  )
  f.barrel(
    'opnav-lens',
    [0.41, -0.279, -1.367],
    [0, 0.619, -0.785],
    0.069,
    0.022,
    black,
  )

  const cr = new Part(c, 'crism', [-0.47, -0.91, 1.05])
  cr.box('crism-radiator', [-0.375, -0.622, 1.008], [0.718, 0.831, 0.15], white)
  cr.barrel('crism-body', [-0.35, -0.57, 1.269], Y, 0.193, 0.586, alloy)
  cr.barrel('crism-gimbal', [-0.35, -0.841, 1.269], Y, 0.222, 0.103, foil)
  cr.barrel(
    'crism-telescope',
    [-0.35, -0.591, 1.421],
    Z,
    0.108,
    0.257,
    foil,
    0.086,
  )
  cr.barrel('crism-aperture', [-0.35, -0.591, 1.553], Z, 0.05, 0.017, black)
  const m = new Part(c, 'mcs', [0.685, -0.805, 0.766])
  m.box('mcs-housing', [0.536, -0.75, 1.088], [0.434, 0.458, 0.326], alloy)
  m.barrel('mcs-azimuth-mount', [0.536, -0.75, 1.27], Z, 0.179, 0.155, foil)
  m.barrel('mcs-elevation-mount', [0.536, -0.75, 1.434], X, 0.128, 0.36, dark)
  for (const s of [-1, 1]) {
    m.barrel(
      'mcs-telescope',
      [0.536 + 0.069 * s, -0.75, 1.557],
      Z,
      0.053,
      0.132,
      metal,
      0.041,
    )
    m.barrel(
      'mcs-entrance',
      [0.536 + 0.069 * s, -0.75, 1.626],
      Z,
      0.02,
      0.008,
      black,
    )
  }
}

function radar(c: Builder) {
  const g = new Part(c, 'sharad', [0.11, -0.327, -1.403])
  g.box('sharad-electronics', [0, -0.462, -1.168], [0.45, 0.284, 0.266], foil)
  g.box(
    'sharad-deployment-box',
    [0, -0.479, -1.356],
    [0.557, 0.211, 0.184],
    metal,
  )
  for (const x of [-1, 1]) {
    g.bar(
      'sharad-arm',
      [0, -0.479, -1.389],
      [x * 5, -0.479, -1.389],
      0.0178,
      white,
    )
    g.barrel('sharad-base', [x * 0.257, -0.479, -1.389], X, 0.087, 0.171, alloy)
    for (const d of [0.425, 0.638, 1.421, 2.21, 3, 3.79, 4.58])
      g.barrel('arm-band', [x * d, -0.479, -1.389], X, 0.022, 0.024, dark)
  }
}

export function buildMro(c: Builder) {
  if (c.vehicle.id !== 'mro') return false
  bus(c)
  thrusters(c)
  solarWing(c, true)
  solarWing(c, false)
  antenna(c)
  cameras(c)
  radar(c)
  return true
}
