import { detectorArray } from './polar/detector'
import { cabinBay } from './cabinDetails'
import * as T from 'three'
import { cabins } from './cabinPath'
import type { ModelBuilderContext, Point3 } from './modelTypes'

const cotton = '#e7e9e8',
  ice = '#d6dee4',
  lip = '#a1b1bd',
  shadow = '#324356',
  space = '#101c2b'
const alloy = '#788996',
  brass = '#c69450',
  ceramic = '#f7f0e3',
  copper = '#9e5735'
const pi = Math.PI,
  step = pi * 2
const polar = (a: number, y: number, r: number): Point3 => [
  r * Math.sin(a),
  y,
  r * Math.cos(a),
]
const vec = (...p: Point3) => new T.Vector3(...p)

/**
 * +Y points to the mating plane. Three independent constraints per vehicle
 * (length, widest barrel diameter, wing span) come from the 2016 and 2017
 * CMSA flight accounts. Axial stations, sections and all local fittings are
 * illustrations, including the gap left between cargo bags and the axis.
 */
export function buildFerry(c: ModelBuilderContext): boolean {
  const ship = c.vehicle.id === 'tianzhou'
  if (!ship && c.vehicle.id !== 'tiangong-2') return false
  const { box, mesh, detailRod: tie } = c
  const nose = ship ? 5.3 : 5.205,
    aft = -nose,
    tip = ship ? 7.45 : 9.205
  const { shoulder, fore, part } = ship ? cabins.tianzhou : cabins['tiangong-2']
  const aftDeck = aft + 0.54
  const can = 1.675,
    service = ship ? 1.4 : 1.37
  const cabin = c.group(ship ? 'payload' : 'body', vec(-1.9, 0.52, -0.4))
  const cargo = c.group(part, vec(1.54, 0.52, 0.87))
  const base = c.group('service', vec(-1.22, -1.7, -0.9))
  const fuel = c.group('tank', vec(1.6, -1.33, 1.43))
  const jet = c.group('propulsion', vec(0, -2.5, 0.45))
  const solar = c.group('solar', vec(0.8, -0.88, -1.35))
  const dock = c.group('docking', vec(0, 2.1, 0))
  const avionics = c.group('avionics', vec(-1.85, 1.4, 0.86))
  const relay = c.group('antenna', vec(1, 0, 1.6))
  type G = T.Group
  function drum(
    g: G,
    y: number,
    end: number,
    r: number,
    color: string,
    top = r,
    outer = false,
    open = false,
  ) {
    return mesh(
      g,
      new T.CylinderGeometry(top, r, end - y, 80, 1, open),
      color,
      [0, (end + y) / 2, 0],
      outer,
    )
  }
  function round(
    g: G,
    point: Point3,
    r: number,
    h: number,
    color: string,
    outer = false,
  ) {
    return mesh(g, new T.CylinderGeometry(r, r, h, 20), color, point, outer)
  }
  function tab(
    g: G,
    a: number,
    y: number,
    r: number,
    size: Point3,
    color: string,
    outer = false,
  ) {
    const b = box(g, size, polar(a, y, r), color, outer)
    b.rotation.y = a
    return b
  }
  function gasket(
    g: G,
    y: number,
    r: number,
    t: number,
    color = lip,
    outer = false,
  ) {
    const ring = mesh(
      g,
      new T.TorusGeometry(r, t, 6, 64),
      color,
      [0, y, 0],
      outer,
    )
    ring.rotation.x = pi / 2
    return ring
  }
  function skin(
    g: G,
    r: number,
    y0: number,
    y1: number,
    n: number,
    baseColor: string,
  ) {
    drum(g, y0, y1, r, baseColor, r, true, true).name =
      g === cabin ? 'cabin-envelope' : 'service-envelope'
    // Raised edges of adjacent thermal blankets.
    const count = 20
    for (let i = 0; i < count; ++i) {
      const a = (step / count) * (i + 0.5)
      tab(
        g,
        a,
        (y0 + y1) / 2,
        r - 0.003,
        [0.011, y1 - y0, 0.012],
        i % 5 ? ice : lip,
        true,
      )
    }
    for (let i = 0; i <= n; i++) {
      const y = y0 + ((y1 - y0) * i) / n
      drum(
        g,
        y - 0.012,
        y + 0.012,
        r + 0.005,
        i > 0 && i < n ? ice : lip,
        r + 0.005,
        true,
        true,
      )
      if (i % 2 === 0) gasket(g, y - 0.018, r, 0.005, alloy, true)
    }
  }
  skin(cabin, can, shoulder, fore, ship ? 5 : 4, ship ? cotton : ice)
  drum(cabin, shoulder - 0.33, shoulder, service, ice, can, true, true)
  drum(cabin, shoulder - 0.35, shoulder - 0.32, service, shadow, service, true)
  const crown = nose - 0.65
  drum(cabin, fore, crown, can, ship ? alloy : shadow, 0.857, true, true).name =
    'forward-cone'
  drum(cabin, crown - 0.04, crown, 0.855, alloy, 0.855, true)
  for (let i = 0; i < 16; ++i) {
    const a = (step * i) / 16
    tie(
      cabin,
      polar(a, fore + 0.018, can - 0.014),
      polar(a, crown - 0.01, 0.868),
      0.009,
      ship ? ice : alloy,
      true,
    )
    tab(cabin, a, fore - 0.09, can, [0.072, 0.116, 0.034], lip, true)
  }
  for (const r of [can - 0.027, can - 0.085])
    gasket(cabin, fore + 0.04, r, 0.018, lip, true)
  for (const sign of [-1, 1]) {
    const a = sign * 0.7
    for (const y of [shoulder + 0.4, fore - 0.58]) {
      tie(
        cabin,
        polar(a, y - 0.32, can + 0.051),
        polar(a, y + 0.32, can + 0.051),
        0.018,
        alloy,
        true,
      )
      for (const t of [-0.32, 0.32])
        tie(
          cabin,
          polar(a, y + t, can),
          polar(a, y + t, can + 0.06),
          0.024,
          lip,
          true,
        )
    }
  }
  // Common aisle with different demonstration loads. The number of
  // packages and workstations is intentionally not a manifest.
  const low = shoulder + 0.1
  const mid = (low + fore) / 2,
    run = fore - low
  for (let i = 0; i < 4; ++i) {
    const a = (i * pi) / 2
    const rail = tab(cargo, a, mid, 1.423, [1.28, run, 0.047], shadow)
    rail.name = ship ? 'shelf-structure' : 'experiment-bay'
    for (const side of [-1, 1]) {
      tab(cargo, a + side * 0.464, mid, 1.32, [0.056, run, 0.4], lip)
      tab(cargo, a + side * 0.558, mid, 1.052, [0.038, run, 0.065], ceramic)
    }
    const n = ship ? 6 : 4
    for (let j = 0; j < n; ++j) {
      const y = low + (run / n) * (j + 0.5)
      tab(cargo, a, y - (run / n) * 0.5, 1.177, [1.16, 0.048, 0.527], ice)
      cabinBay(c, cargo, i * n + j, a, y, run / n, ship)
    }
  }
  drum(cargo, shoulder + 0.024, shoulder + 0.09, 1.532, shadow)
  gasket(cargo, shoulder + 0.095, 0.968, 0.045, brass)
  // The forward partition belongs to the shell. Keep the tunnel open in
  // front of the central aisle, even when the rack is isolated.
  for (const [station, radius] of [
    [fore, 1.514],
    [crown - 0.036, 0.603],
  ]) {
    const plate = mesh(
      cabin,
      new T.RingGeometry(0.562, radius, 64),
      ice,
      [0, station, 0],
      true,
    )
    plate.rotation.x = -pi / 2
    gasket(cabin, station - 0.018, 0.58, 0.026, lip, true)
  }
  drum(cabin, fore, crown - 0.035, 0.565, alloy, 0.566, true, true)
  for (const a of [pi * 0.25, pi * 0.75, pi * 1.25, pi * 1.75]) {
    tab(cargo, a, mid, 1.29, [0.62, run, 0.09], alloy)
    tab(cargo, a, mid, 1.219, [0.458, run, 0.058], ice)
    tab(cargo, a, mid, 1.167, [0.199, run, 0.049], shadow)
    for (let j = 0; j < 4; j++) {
      const y = low + (run / 4) * (j + 0.5)
      tab(cargo, a, y, 1.137, [0.135, run / 4 - 0.14, 0.015], ceramic).name =
        'light-strip'
    }
    for (const side of [-0.158, 0.158]) {
      tie(
        cargo,
        polar(a + side, low, 1.129),
        polar(a + side, fore, 1.129),
        0.023,
        lip,
      )
      for (const y of [low + 0.03, mid, fore - 0.03])
        tie(
          cargo,
          polar(a + side, y, 1.129),
          polar(a + side, y, 1.224),
          0.024,
          alloy,
        )
    }
  }
  // Distinguish the blank aft end from the circular access tunnel.
  drum(cargo, shoulder + 0.09, shoulder + 0.137, 0.806, ice)
  for (let i = 0; i < 8; i++)
    tab(
      cargo,
      (pi * i) / 4,
      shoulder + 0.143,
      0.69,
      [0.083, 0.041, 0.094],
      alloy,
    )
  for (const z of [-0.147, 0.147])
    box(cargo, [0.63, 0.034, 0.038], [0, shoulder + 0.16, z], shadow)
  box(cargo, [0.274, 0.047, 0.11], [0, shoulder + 0.163, 0], brass)
  // Active / passive docking adapter. Collar, seal, guide faces and
  // umbilical pads are separated so the opening stays visible head-on.
  drum(dock, crown - 0.03, crown + 0.155, 0.845, lip, 0.86, false, true)
  drum(dock, crown + 0.15, nose - 0.19, 0.847, shadow, 0.782, false, true)
  drum(dock, nose - 0.22, nose - 0.055, 0.765, alloy, 0.779, false, true)
  drum(dock, crown + 0.018, nose - 0.013, 0.593, lip, 0.59, false, true)
  drum(dock, crown + 0.01, crown + 0.095, 0.6, ice)
  round(dock, [0, crown + 0.114, 0], 0.154, 0.04, shadow)
  round(dock, [0, crown + 0.14, 0], 0.112, 0.022, space)
  for (const [y, r, t, color] of [
    [crown + 0.17, 0.862, 0.027, ice],
    [nose - 0.169, 0.768, 0.025, brass],
    [nose - 0.074, 0.782, 0.044, cotton],
    [nose - 0.045, 0.614, 0.026, alloy],
  ] as const)
    gasket(dock, y, r, t, color)
  const face = mesh(dock, new T.RingGeometry(0.596, 0.795, 64), ice, [
    0,
    nose - 0.031,
    0,
  ])
  face.rotation.x = -pi / 2
  for (let i = 0; i < 12; i++) {
    const a = (step * i) / 12
    tab(
      dock,
      a,
      crown + 0.275,
      0.829,
      [0.164, 0.264, 0.068],
      i % 3 === 0 ? brass : ice,
    )
    tab(dock, a, nose - 0.055, 0.692, [0.114, 0.068, 0.103], shadow)
    if (i % 4 === 0) {
      const guide = tab(
        dock,
        a + (ship ? 0 : pi / 3),
        nose - 0.08,
        0.579,
        [0.406, 0.16, 0.054],
        cotton,
      )
      guide.name = ship ? 'active-guide' : 'passive-guide'
    }
  }
  for (const side of [-1, 1]) {
    const a = side * 1.94
    tab(dock, a, crown + 0.022, 0.935, [0.32, 0.257, 0.275], alloy)
    for (const q of [-0.072, 0.072]) {
      round(dock, polar(a + q, crown + 0.18, 0.97), 0.06, 0.117, brass).name =
        'coupler-symbol'
      round(dock, polar(a + q, crown + 0.248, 0.97), 0.037, 0.02, space)
    }
  }
  // Represent measurement heads as distinct apertures. No calibrated
  // sensor directions or relative navigation frames have been assumed.
  for (const [i, a] of [0, 0.85, pi, 4.62].entries()) {
    const y = crown - (ship ? 0.09 : 0.115)
    tab(
      avionics,
      a,
      y - 0.07,
      1.132,
      [0.353, 0.351, 0.32],
      i % 2 ? lip : cotton,
    )
    round(avionics, polar(a, y + 0.155, 1.139), 0.152, 0.143, shadow)
    round(avionics, polar(a, y + 0.241, 1.139), 0.121, 0.034, brass)
    round(
      avionics,
      polar(a, y + 0.265, 1.139),
      0.103,
      0.023,
      i % 2 ? space : '#204264',
    )
  }
  // Part IDs are semantic. These navigation heads are outside the hull
  // even though "avionics" is internal on most of the older models.
  for (const node of avionics.children) node.userData.layer = 'equipment'
  skin(base, service, aftDeck, shoulder - 0.35, 3, ship ? cotton : ice)
  drum(base, aftDeck - 0.065, aftDeck + 0.03, service, alloy, service, true)
  gasket(base, aftDeck - 0.07, service - 0.027, 0.032, lip, true)
  drum(base, aftDeck - 0.076, aftDeck - 0.06, 1.252, shadow)
  gasket(base, aftDeck - 0.084, 1.078, 0.022, brass)
  drum(base, aftDeck - 0.102, aftDeck - 0.075, 0.34, alloy)
  const sy = (shoulder - 0.35 + aftDeck) / 2
  for (let i = 0; i < 8; i++) {
    const a = (i * step) / 8
    tab(
      base,
      a,
      aftDeck + 0.157,
      service + 0.004,
      [0.13, 0.185, 0.039],
      alloy,
      true,
    )
    tab(
      base,
      a,
      aftDeck + 0.165,
      service + 0.029,
      [0.067, 0.064, 0.018],
      shadow,
      true,
    )
    tab(base, a, shoulder - 0.58, service, [0.06, 0.21, 0.04], lip, true)
  }
  // Four representative tanks. No real capacities, fill levels or
  // plumbing can be inferred from the volumes or colours.
  for (let i = 0; i < 4; ++i) {
    const a = ((i + 0.5) * pi) / 2
    const [x, , z] = polar(a, sy, 0.778)
    const r = 0.483
    const midline = round(fuel, [x, sy, z], r, 1.26, i % 2 ? brass : alloy)
    midline.name = 'transfer-volume'
    for (const s of [-1, 1]) {
      const cap = mesh(
        fuel,
        new T.SphereGeometry(r, 24, 12),
        i % 2 ? brass : alloy,
        [x, sy + 0.63 * s, z],
      )
      cap.scale.y = 0.68
      round(fuel, [x, sy + 0.522 * s, z], r + 0.024, 0.063, ice)
      round(fuel, [x, sy + 0.965 * s, z], 0.107, 0.096, copper)
      tie(
        fuel,
        [x, sy + 0.99 * s, z],
        [x * 0.4, sy + 1.15 * s, z * 0.4],
        0.037,
        copper,
      )
    }
  }
  drum(fuel, sy - 1.21, sy + 1.21, 0.203, lip)
  // Main bells are open at the aft plane, with separate throat inserts.
  const profile = [
    [0.058, -0.08],
    [0.058, -0.137],
    [0.073, -0.19],
    [0.112, -0.255],
    [0.157, -0.341],
    [0.191, -0.445],
    [0.209, -0.522],
  ]
  for (let i = 0; i < 4; ++i) {
    const a = ((i + 0.5) * pi) / 2
    const [x, , z] = polar(a, 0, 0.616)
    const bell = mesh(
      jet,
      new T.LatheGeometry(
        profile.map(([r, y]) => new T.Vector2(r, y)),
        32,
      ),
      shadow,
      [x, aftDeck, z],
    )
    bell.name = 'aft-bell'
    round(jet, [x, aftDeck - 0.117, z], 0.112, 0.12, copper)
    const rim = mesh(jet, new T.TorusGeometry(0.21, 0.018, 8, 32), lip, [
      x,
      aft + 0.018,
      z,
    ])
    rim.rotation.x = pi / 2
    for (const d of [-1, 1]) {
      const h = a + d * 0.067
      tie(
        jet,
        polar(h, aftDeck - 0.05, 1.225),
        polar(h, aftDeck - 0.201, 1.258),
        0.044,
        alloy,
      )
    }
  }
  // The frame endpoints constrain the total horizontal span. The thin
  // cell grid is batched, with no implied cell or string count.
  const n = ship ? 3 : 4,
    h = ship ? 2.36 : 2.28,
    y = sy - (ship ? 0.18 : 0.035)
  const begin = service + 0.933,
    gap = 0.041,
    pitch = (tip - begin + gap) / n,
    w = pitch - gap
  for (const sign of [-1, 1]) {
    tie(
      solar,
      [sign * (service - 0.03), y, 0],
      [sign * (service + 0.34), y, 0],
      0.16,
      alloy,
    )
    for (const d of [-1, 1]) {
      tie(
        solar,
        [sign * (service + 0.137), y, 0],
        [sign * begin, y + d * 0.912, 0],
        0.04,
        lip,
      )
      tie(
        solar,
        [sign * (service + 0.27), y, 0],
        [sign * begin, y + d * 0.415, 0],
        0.029,
        alloy,
      )
    }
    for (let i = 0; i < n; ++i) {
      const x = sign * (begin + w / 2 + pitch * i)
      box(solar, [w, h, 0.046], [x, y, 0], lip, true).name = 'rigid-panel'
      box(solar, [w - 0.048, h - 0.058, 0.01], [x, y, -0.028], alloy, true)
      box(
        solar,
        [w - 0.067, h - 0.075, 0.014],
        [x, y, 0.03],
        i % 2 ? '#173768' : '#1c3965',
        true,
      )
      for (const d of [-1, 1]) {
        box(
          solar,
          [w - 0.023, 0.019, 0.023],
          [x, y + h * d * 0.372, -0.042],
          ice,
        )
        box(
          solar,
          [0.13, 0.069, 0.079],
          [sign * (begin + pitch * i), y + h * d * 0.396, 0],
          brass,
        )
        box(
          solar,
          [0.016, h - 0.082, 0.013],
          [x + d * (w - 0.091) * 0.492, y, 0.043],
          lip,
        )
      }
      const vertices: number[] = []
      function stripe(l: number, b: number, r: number, t: number) {
        vertices.push(l, b, 0, r, b, 0, r, t, 0, l, b, 0, r, t, 0, l, t, 0)
      }
      const a = (w - 0.08) / 2,
        b = (h - 0.093) / 2
      for (let k = 1; k < 12; k++) {
        const p = a * (k / 6 - 1),
          t = k % 3 === 0 ? 0.0034 : 0.00155
        stripe(p - t, -b, p + t, b)
      }
      for (let k = 1; k < 20; k++) {
        const p = b * (k / 10 - 1),
          t = k % 5 === 0 ? 0.004 : 0.002
        stripe(-a, p - t, a, p + t)
      }
      const traces = new T.BufferGeometry()
      traces.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
      traces.computeVertexNormals()
      mesh(solar, traces, '#7391ac', [x, y, 0.0377], true)
    }
  }
  // Relay reflector on a short external boom. TG-2 carries Earth
  // observation hardware on its experiment module.
  const station = ship ? sy + 0.704 : shoulder + 0.81
  const standoff = ship ? service : can
  const a = ship ? 0.144 : -0.312
  tab(relay, a, station, standoff, [0.28, 0.44, 0.161], alloy)
  const v1 = polar(a, station, standoff + 0.045),
    v2 = polar(a, station + 0.244, standoff + 0.499)
  tie(relay, v1, v2, 0.066, lip)
  tie(relay, polar(a, station + 0.173, standoff + 0.033), v2, 0.027, brass)
  const beam = vec(0.184, 0.344, 0.92).normalize()
  const q = new T.Quaternion().setFromUnitVectors(vec(0, 1, 0), beam)
  const dish = mesh(
    relay,
    new T.LatheGeometry(
      Array.from(
        { length: 17 },
        (_, i) => new T.Vector2(i / 38, 0.146 * (i / 16) ** 2),
      ),
      40,
    ),
    ice,
    v2,
  )
  dish.quaternion.copy(q)
  dish.name = 'relay-dish'
  const point = (p: Point3) =>
    vec(...p)
      .applyQuaternion(q)
      .add(vec(...v2))
      .toArray() as Point3
  for (let i = 0; i < 3; i++)
    tie(
      relay,
      point(polar((i * step) / 3, 0.132, 0.392)),
      point([0, 0.255, 0]),
      0.008,
      lip,
    )
  tie(relay, point([0, 0.218, 0]), point([0, 0.269, 0]), 0.031, brass)
  if (!ship) {
    // POLAR's zenith detector and WBS are shown on opposite sides, not at
    // surveyed mount points. The 5×5 modules are underneath their cover.
    const obox = c.group('polar', vec(-0.52, 0.46, 1.08))
    const bars = c.group('scintillator', vec(0.54, 0.6, 1.58))
    const py = fore - 0.83
    tab(obox, 0, py, can + 0.034, [0.456, 0.43, 0.102], brass)
    tab(obox, 0, py, can + 0.125, [0.365, 0.37, 0.104], alloy)
    tab(obox, 0, py, can + 0.328, [0.339, 0.339, 0.357], cotton, true).name =
      'polar-housing'
    tab(obox, 0, py, can + 0.513, [0.348, 0.348, 0.019], ice, true)
    for (const sign of [-1, 1]) {
      box(
        obox,
        [0.018, 0.28, 0.244],
        [sign * 0.196, py, can + 0.27],
        shadow,
        true,
      )
      tie(
        obox,
        [sign * 0.187, py - 0.107, can + 0.066],
        [sign * 0.195, py - 0.092, can + 0.226],
        0.012,
        brass,
        true,
      )
    }
    detectorArray(c, bars, py, can)
    const nadir = c.group('payload', vec(0, 0.2, -1.7))
    for (const az of [pi - 0.14, pi + 0.14]) {
      tab(nadir, az, shoulder + 1.91, 1.707, [0.466, 0.744, 0.294], cotton)
      const hood = tab(
        nadir,
        az,
        shoulder + 1.95,
        1.903,
        [0.388, 0.518, 0.155],
        alloy,
      )
      hood.name = 'earth-observation-symbol'
      tab(nadir, az, shoulder + 1.95, 1.983, [0.312, 0.364, 0.013], space)
    }
    for (const node of nadir.children) node.userData.layer = 'equipment'
  }
  for (const node of cargo.children) node.userData.layer = 'internal'
  return true
}
