import * as THREE from 'three'
import type { ModelBuilderContext, Point3 } from './modelTypes'

// Keep the historic, individually documented variants together. There is no
// shape fallback. A new archive entry must register its own builder.
export function historicVehicle(c: ModelBuilderContext) {
  const {
    vehicle,
    model,
    group,
    mesh,
    box,
    cylinder,
    sphere,
    rod,
    ring,
    electronics,
    engine,
    solar,
    antenna,
    detailRod,
    face,
    loft,
    SILVER,
    DARK,
    GOLD,
    BLUE,
    GREEN,
  } = c
  const id = vehicle.id
  if (id === 'tiros-1') {
    // NASA TIROS: 18-sided flat drum. Exterior ratio follows 42 × 19 inches;
    // camera/electronics placement and antenna lengths remain schematic.
    const r = 1.2,
      h = (2 * r * model.height) / model.diameter
    const body = group('body', new THREE.Vector3(-1.5, 0, 0))
    mesh(body, new THREE.CylinderGeometry(r, r, h, 18), SILVER, [0, 0, 0], true)
    const power = group('service', new THREE.Vector3(1.5, 0.3, 0))
    for (let i = 0; i < 18; i++) {
      const a = (i * Math.PI) / 9
      const p = box(
        power,
        [0.35, h * 0.72, 0.025],
        [Math.sin(a) * r * 0.99, 0, Math.cos(a) * r * 0.99],
        BLUE,
        true,
      )
      p.rotation.y = a
      for (let j = 0; j < 3; j++) {
        const q = box(
          power,
          [0.35, 0.008, 0.03],
          [Math.sin(a) * r, 0.25 - j * 0.25, Math.cos(a) * r],
          '#7c9bb4',
          true,
        )
        q.rotation.y = a
      }
    }
    cylinder(power, 0.83, 0.04, [0, h / 2 + 0.025, 0], BLUE, 0.83, true)
    for (const x of [-0.38, 0.38])
      cylinder(power, 0.19, 0.35, [x, -0.05, 0], GOLD)
    const ant = group('antenna', new THREE.Vector3(0, -1.4, 0))
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2
      detailRod(
        ant,
        [Math.cos(a) * 0.7, -h / 2, Math.sin(a) * 0.7],
        [Math.cos(a) * 1.35, -h / 2 - 1.1, Math.sin(a) * 1.35],
        0.015,
        SILVER,
        true,
      )
    }
    detailRod(ant, [0, h / 2, 0], [0, h / 2 + 0.8, 0], 0.017, SILVER, true)
    const ins = group('instruments', new THREE.Vector3(0, 1.4, 1))
    for (const x of [-0.35, 0.35]) {
      cylinder(ins, 0.22, 0.45, [x, -h / 2 + 0.08, 0], DARK, 0.22)
      cylinder(ins, 0.16, 0.035, [x, -h / 2 - 0.16, 0], '#6f96b6')
    }
    const av = group('avionics', new THREE.Vector3(1, 1, 0))
    for (const z of [-0.38, 0.38]) box(av, [0.65, 0.2, 0.3], [0, 0.12, z], GOLD)
    electronics(av, -0.12, 4, 0.6)
    const frame = group('frame', new THREE.Vector3(0, -1, 1))
    mesh(
      frame,
      new THREE.CylinderGeometry(r * 0.94, r * 0.94, 0.06, 18),
      DARK,
      [0, -h * 0.4, 0],
    )
  } else if (id === 'telstar-1') {
    // Faceted body, body-mounted photovoltaics and equatorial antenna band.
    // No Sputnik-style whip antennas. Tiles are a visual layout, not cell CAD.
    const body = group('body', new THREE.Vector3(-1.6, 0, 0))
    mesh(body, new THREE.IcosahedronGeometry(1.1, 1), SILVER, [0, 0, 0], true)
    const power = group('service', new THREE.Vector3(1.6, 0, 0))
    for (const lat of [-0.9, -0.5, 0.5, 0.9]) {
      const r = Math.sqrt(1.13 ** 2 - lat ** 2),
        n = Math.round(r * 18)
      for (let i = 0; i < n; i++) {
        const a = (i * Math.PI * 2) / n
        const p = mesh(
          power,
          new THREE.CircleGeometry(0.105, 6),
          BLUE,
          [Math.sin(a) * r, lat, Math.cos(a) * r],
          true,
        )
        p.quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 0, 1),
          p.position.clone().normalize(),
        )
      }
    }
    const ant = group('antenna', new THREE.Vector3(0, 0.8, 1.3))
    for (const y of [-0.18, 0.18]) ring(ant, 1.105, y, DARK)
    for (let i = 0; i < 48; i++) {
      const a = (i * Math.PI) / 24
      const tile = box(
        ant,
        [0.045, 0.1, 0.015],
        [Math.sin(a) * 1.115, 0, Math.cos(a) * 1.115],
        GOLD,
        true,
      )
      tile.rotation.y = a
    }
    const av = group('avionics', new THREE.Vector3(0, 1.5, 0))
    electronics(av, 0.05, 8, 0.55)
    cylinder(av, 0.28, 0.5, [0, 0, 0], GOLD)
    const ins = group('instruments', new THREE.Vector3(1.2, 0.5, 1))
    box(ins, [0.3, 0.25, 0.3], [0, 0.7, 0], DARK)
    sphere(ins, 0.07, [0, 0.94, 0], '#8fa8bd')
    const frame = group('frame', new THREE.Vector3(0, -1.4, 0))
    cylinder(frame, 0.8, 0.055, [0, -0.4, 0], DARK)
  } else if (id === 'landsat-1') {
    // Nimbus-derived body and two deployed solar wings; nadir instrument face.
    const body = group('body', new THREE.Vector3(-1.4, 0, 0))
    box(body, [1.5, 2.2, 1.2], [0, 0.15, 0], SILVER, true)
    cylinder(body, 0.6, 0.5, [0, 1.5, 0], DARK, 0.45, true)
    const sol = group('solar', new THREE.Vector3(1.6, 0, 1))
    for (const side of [-1, 1]) {
      detailRod(sol, [side * 0.65, 0.6, 0], [side * 1.65, 0.6, 0], 0.035)
      solar(sol, side * 2.3, 0.6, 2.2, 1.2)
    }
    const ins = group('instruments', new THREE.Vector3(0, -1.3, 1.2))
    box(ins, [0.6, 0.45, 0.7], [-0.35, -1.12, 0], DARK)
    for (const x of [-0.45, 0, 0.45]) {
      cylinder(ins, 0.15, 0.35, [x, -1.1, 0.37], GOLD)
      cylinder(ins, 0.12, 0.035, [x, -1.3, 0.37], '#6688ab')
    }
    const ant = group('antenna', new THREE.Vector3(1.2, 1.3, 0))
    for (const side of [-1, 1])
      detailRod(ant, [side * 0.6, 1.3, 0], [side * 1.1, 2.05, 0], 0.014)
    antenna(ant, -0.4, 0.25, 0.8)
    const prop = group('propulsion', new THREE.Vector3(0, -1.5, 0))
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3
      engine(prop, 0.1, -1.1, Math.cos(a) * 0.5, Math.sin(a) * 0.5)
    }
    const av = group('avionics', new THREE.Vector3(1.2, 0.5, 0))
    electronics(av, 0.6, 6, 0.45)
    box(av, [0.8, 0.35, 0.6], [0, -0.3, 0], GOLD)
    const frame = group('frame', new THREE.Vector3(-1, -1, 0))
    box(frame, [1.3, 0.08, 1.05], [0, -0.8, 0], DARK)
    for (const x of [-0.6, 0.6])
      detailRod(frame, [x, -0.8, -0.45], [x, 1.2, 0.45], 0.035)
  } else if (id === 'luna-9') {
    // Landed spherical capsule with four open stabilizing petals, not landing legs.
    const body = group('body', new THREE.Vector3(-1.2, 0, 0))
    mesh(
      body,
      new THREE.SphereGeometry(0.58, 24, 16),
      '#c9cbbd',
      [0, 0, 0],
      true,
    ).name = 'luna-9-spherical-capsule'
    const seam = mesh(
      body,
      new THREE.TorusGeometry(0.58, 0.012, 6, 32),
      '#83908c',
      [0, 0, 0],
      true,
    )
    seam.rotation.x = Math.PI / 2
    seam.name = 'luna-9-shell-seam'
    const frame = group('frame', new THREE.Vector3(0, -0.7, 0))
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4,
        c = Math.cos(a),
        s = Math.sin(a)
      const point = (t: number, u: number): Point3 => {
        const r = 0.43 + 1.1 * t,
          w = 0.1 + 0.4 * Math.pow(Math.sin(Math.PI * t), 0.65)
        return [
          c * r - s * u * w,
          -0.27 - 0.27 * Math.sin(Math.PI * t) + 0.06 * t + 0.11 * u * u,
          s * r + c * u * w,
        ]
      }
      const positions: number[] = []
      for (let j = 0; j < 6; j++)
        for (let k = 0; k < 4; k++) {
          const a0 = point(j / 6, k / 2 - 1),
            b = point((j + 1) / 6, k / 2 - 1),
            c0 = point((j + 1) / 6, (k + 1) / 2 - 1),
            d = point(j / 6, (k + 1) / 2 - 1)
          positions.push(...a0, ...b, ...c0, ...a0, ...c0, ...d)
        }
      const geo = new THREE.BufferGeometry()
      geo.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(positions, 3),
      )
      geo.computeVertexNormals()
      mesh(frame, geo, i % 2 ? '#bdc5ba' : '#a4b1aa', [0, 0, 0], true).name =
        'luna-9-open-petal-' + (i + 1)
      detailRod(
        frame,
        point(0, 0),
        point(0.5, 0),
        0.012,
        '#dce1ce',
        true,
      ).name = 'luna-9-petal-inner-rib-' + (i + 1)
      detailRod(
        frame,
        point(0.5, 0),
        point(1, 0),
        0.012,
        '#dce1ce',
        true,
      ).name = 'luna-9-petal-outer-rib-' + (i + 1)
      detailRod(frame, point(0, -1), point(0, 1), 0.032, DARK, true).name =
        'luna-9-petal-hinge-' + (i + 1)
    }
    mesh(
      frame,
      new THREE.CylinderGeometry(0.43, 0.43, 0.055, 20),
      DARK,
      [0, -0.18, 0],
    ).name = 'luna-9-inner-instrument-deck-schematic'
    const ant = group('antenna', new THREE.Vector3(0, 0.9, 1))
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2,
        c = Math.cos(a),
        s = Math.sin(a)
      detailRod(
        ant,
        [c * 0.31, 0.39, s * 0.31],
        [c * 0.79, 1.24, s * 0.79],
        0.012,
        SILVER,
        true,
      ).name = 'luna-9-rod-antenna-' + (i + 1)
    }
    const ins = group('instruments', new THREE.Vector3(0, 1.25, 0))
    mesh(
      ins,
      new THREE.CylinderGeometry(0.095, 0.11, 0.27, 12),
      SILVER,
      [0, 0.65, 0],
      true,
    ).name = 'luna-9-television-scanner-column'
    mesh(
      ins,
      new THREE.CylinderGeometry(0.115, 0.115, 0.13, 12),
      DARK,
      [0, 0.85, 0],
      true,
    ).name = 'luna-9-television-scan-head'
    const scanMirror = box(
      ins,
      [0.13, 0.12, 0.018],
      [0, 0.88, 0.117],
      '#9aaba8',
      true,
    )
    scanMirror.rotation.x = -0.3
    scanMirror.name = 'luna-9-television-scan-mirror'
    const av = group('avionics', new THREE.Vector3(1, 0.4, 0))
    box(av, [0.27, 0.2, 0.25], [-0.17, 0.08, 0], GREEN).name =
      'luna-9-radio-electronics-schematic'
    box(av, [0.18, 0.17, 0.24], [0.16, 0.08, 0], DARK).name =
      'luna-9-program-timer-schematic'
    const service = group('service', new THREE.Vector3(0.8, -0.7, 0))
    for (const sign of [-1, 1])
      mesh(service, new THREE.CylinderGeometry(0.12, 0.12, 0.29, 12), GOLD, [
        sign * 0.19,
        -0.29,
        0,
      ]).name = 'luna-9-battery-schematic-' + sign
    mesh(
      service,
      new THREE.CylinderGeometry(0.11, 0.11, 0.2, 12),
      '#7e9799',
      [0, -0.03, -0.24],
    ).name = 'luna-9-thermal-service-schematic'
  } else if (id === 'venera-7') {
    // First-generation Venus sphere; no camera, landing legs or later disk brake.
    const body = group('body', new THREE.Vector3(-1, 0, 0))
    mesh(
      body,
      new THREE.SphereGeometry(0.7, 24, 16),
      SILVER,
      [0, 0, 0],
      true,
    ).name = 'venera-7-titanium-pressure-vessel'
    mesh(
      body,
      new THREE.CylinderGeometry(0.53, 0.53, 0.05, 20),
      DARK,
      [0, -0.04, 0],
    ).name = 'venera-7-internal-deck-schematic'
    const heat = group('heatshield', new THREE.Vector3(-1.3, 0.3, 0))
    mesh(
      heat,
      new THREE.SphereGeometry(0.84, 24, 16),
      '#ddd9c6',
      [0, 0, 0],
      true,
    ).name = 'venera-7-spherical-thermal-envelope'
    mesh(
      heat,
      new THREE.SphereGeometry(
        0.847,
        24,
        8,
        0,
        Math.PI * 2,
        Math.PI * 0.58,
        Math.PI * 0.42,
      ),
      '#aaa995',
      [0, 0, 0],
      true,
    ).name = 'venera-7-lower-thermal-protection'
    const seam = mesh(
      heat,
      new THREE.TorusGeometry(0.843, 0.009, 6, 32),
      '#9b9c89',
      [0, 0, 0],
      true,
    )
    seam.rotation.x = Math.PI / 2
    seam.name = 'venera-7-envelope-seam'
    const frame = group('frame', new THREE.Vector3(0, 1.15, 0))
    mesh(
      frame,
      new THREE.CylinderGeometry(0.23, 0.28, 0.12, 20),
      '#a7aca2',
      [0, 0.81, 0],
      true,
    ).name = 'venera-7-upper-parachute-compartment'
    mesh(
      frame,
      new THREE.CylinderGeometry(0.15, 0.19, 0.12, 16),
      SILVER,
      [0, 0.93, 0],
      true,
    ).name = 'venera-7-parachute-attachment-base'
    mesh(
      frame,
      new THREE.TorusGeometry(0.075, 0.014, 6, 16),
      SILVER,
      [0, 1.065, 0],
      true,
    ).name = 'venera-7-parachute-attachment-loop-schematic'
    const service = group('service', new THREE.Vector3(0.7, -0.8, 0))
    mesh(
      service,
      new THREE.CylinderGeometry(0.18, 0.18, 0.33, 12),
      GOLD,
      [-0.21, -0.22, 0],
    ).name = 'venera-7-battery-schematic'
    box(service, [0.3, 0.24, 0.27], [0.2, -0.24, 0], '#7e9799').name =
      'venera-7-thermal-accumulator-schematic'
    const ant = group('antenna', new THREE.Vector3(0.8, 0.8, 0))
    mesh(
      ant,
      new THREE.CylinderGeometry(0.06, 0.07, 0.13, 12),
      DARK,
      [0.18, 0.94, 0],
      true,
    ).name = 'venera-7-transmitting-antenna-base-schematic'
    detailRod(ant, [0.18, 1, 0], [0.18, 1.34, 0], 0.012, SILVER, true).name =
      'venera-7-top-antenna-schematic'
    const ins = group('instruments', new THREE.Vector3(1, 0.2, 0.5))
    box(ins, [0.24, 0.17, 0.21], [0.21, 0.25, 0.12], GREEN).name =
      'venera-7-temperature-pressure-instrument-envelope'
    const av = group('avionics', new THREE.Vector3(1, 0.3, -0.5))
    box(av, [0.25, 0.18, 0.22], [-0.21, 0.19, 0.1], GOLD).name =
      'venera-7-radio-telemetry-schematic'
    box(av, [0.23, 0.16, 0.18], [0, 0.14, -0.24], DARK).name =
      'venera-7-program-control-schematic'
  } else if (id === 'mariner-4') {
    // Eight-sided bus, four pinwheel solar wings, one scan-platform TV camera.
    const body = group('body', new THREE.Vector3(-1, 0, 0))
    mesh(
      body,
      new THREE.CylinderGeometry(0.635, 0.635, 0.457, 8),
      SILVER,
      [0, 0, 0],
      true,
    ).name = 'mariner-octagonal-bus'
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) * Math.PI) / 4
      const panel = box(
        body,
        [0.43, 0.31, 0.018],
        [0.591 * Math.sin(a), 0, 0.591 * Math.cos(a)],
        i % 2 ? GOLD : '#64716f',
        true,
      )
      panel.rotation.y = a
    }
    const sol = group('solar', new THREE.Vector3(1.2, 0, 0.6)),
      prop = group('propulsion', new THREE.Vector3(-0.8, -0.7, 0.5))
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2,
        c = Math.cos(a),
        s = Math.sin(a),
        p = (r: number, t: number, y: number): Point3 => [
          c * r - s * t,
          y,
          s * r + c * t,
        ]
      const panel = box(
        sol,
        [1.76, 0.045, 0.9],
        p(1.58, 0.14, 0.25),
        BLUE,
        true,
      )
      panel.rotation.y = -a
      panel.name = 'mariner-solar-wing-' + (i + 1)
      const vertices: number[] = []
      const quad = (x1: number, z1: number, x2: number, z2: number) =>
        vertices.push(
          x1,
          0,
          z1,
          x2,
          0,
          z1,
          x2,
          0,
          z2,
          x1,
          0,
          z1,
          x2,
          0,
          z2,
          x1,
          0,
          z2,
        )
      for (let k = 0; k <= 8; k++) {
        const x = -0.88 + k * 0.22
        quad(x - 0.006, -0.45, x + 0.006, 0.45)
      }
      for (let k = 0; k <= 4; k++) {
        const z = -0.45 + k * 0.225
        quad(-0.88, z - 0.006, 0.88, z + 0.006)
      }
      const grid = new THREE.BufferGeometry()
      grid.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(vertices, 3),
      )
      grid.computeVertexNormals()
      mesh(sol, grid, '#7696a3', p(1.58, 0.14, 0.275), true).rotation.y = -a
      detailRod(
        sol,
        p(0.48, 0.14, 0.22),
        p(2.48, 0.14, 0.22),
        0.022,
        SILVER,
        true,
      )
      detailRod(
        sol,
        p(2.46, 0.14, 0.25),
        p(3.06, 0.14, 0.25),
        0.013,
        SILVER,
        true,
      )
      face(
        sol,
        [
          p(2.91, -0.18, 0.25),
          p(3.43, -0.18, 0.25),
          p(3.43, 0.48, 0.25),
          p(2.91, 0.48, 0.25),
        ],
        '#b8b6a4',
        true,
      ).name = 'mariner-solar-pressure-vane'
      for (const [j, direction] of [
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(0, -1, 0),
        new THREE.Vector3(-s, 0, c),
      ].entries()) {
        const jet = mesh(
          prop,
          new THREE.CylinderGeometry(0.025, 0.01, 0.07, 8),
          DARK,
          p(2.38, -0.22 + j * 0.22, 0.23),
          true,
        )
        jet.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction)
      }
    }
    const ant = group('antenna', new THREE.Vector3(0, 1.1, 0))
    const profile = Array.from(
      { length: 11 },
      (_, i) => new THREE.Vector2((0.58 * i) / 10, 0.16 * (i / 10) ** 2),
    )
    mesh(
      ant,
      new THREE.LatheGeometry(profile, 32),
      SILVER,
      [0.1, 0.66, -0.08],
      true,
    ).name = 'mariner-high-gain-dish'
    const rim = mesh(
      ant,
      new THREE.TorusGeometry(0.58, 0.013, 6, 32),
      SILVER,
      [0.1, 0.82, -0.08],
      true,
    )
    rim.rotation.x = Math.PI / 2
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3
      detailRod(
        ant,
        [0.4 * Math.cos(a), 0.23, 0.4 * Math.sin(a)],
        [0.1, 0.66, -0.08],
        0.014,
        SILVER,
        true,
      )
    }
    detailRod(ant, [0.1, 0.66, -0.08], [0.1, 1.18, -0.08], 0.012, DARK, true)
    mesh(
      ant,
      new THREE.CylinderGeometry(0.045, 0.045, 0.09, 12),
      GOLD,
      [0.1, 1.18, -0.08],
      true,
    )
    detailRod(
      ant,
      [-0.48, 0.23, -0.2],
      [-0.48, 2.24, -0.2],
      0.021,
      SILVER,
      true,
    ).name = 'mariner-low-gain-mast'
    mesh(
      ant,
      new THREE.CylinderGeometry(0.055, 0.055, 0.045, 12),
      SILVER,
      [-0.48, 2.25, -0.2],
      true,
    )
    const ins = group('instruments', new THREE.Vector3(0, -1, 1))
    box(ins, [0.13, 0.15, 0.13], [0, -0.31, 0], SILVER, true)
    box(ins, [0.45, 0.13, 0.32], [0, -0.44, 0], GOLD, true).name =
      'mariner-single-camera-scan-platform'
    const camera = mesh(
      ins,
      new THREE.CylinderGeometry(0.11, 0.11, 0.32, 12),
      SILVER,
      [0.1, -0.52, 0.19],
      true,
    )
    camera.rotation.x = Math.PI / 2
    const lens = mesh(
      ins,
      new THREE.CylinderGeometry(0.085, 0.085, 0.012, 12),
      '#102e3b',
      [0.1, -0.52, 0.355],
      true,
    )
    lens.rotation.x = Math.PI / 2
    box(ins, [0.12, 0.15, 0.12], [-0.48, 1.72, -0.2], DARK, true).name =
      'mariner-magnetometer-on-mast'
    const nozzle = mesh(
      prop,
      new THREE.CylinderGeometry(0.1, 0.035, 0.16, 12),
      DARK,
      [0.68, -0.04, 0],
      true,
    )
    nozzle.rotation.z = -Math.PI / 2
    mesh(prop, new THREE.SphereGeometry(0.2, 12, 8), GOLD, [0.27, 0, 0])
    const av = group('avionics', new THREE.Vector3(0.8, 0.7, 0.6))
    for (let i = 0; i < 4; i++)
      box(
        av,
        [0.2, 0.2, 0.19],
        [(i % 2 ? 1 : -1) * 0.22, 0, (i < 2 ? 1 : -1) * 0.23],
        i % 2 ? GREEN : DARK,
      )
  } else if (id === 'pioneer-10') {
    // Dish axis is +Y. Four SNAP-19 units on two booms; no solar wings.
    const body = group('body', new THREE.Vector3(0, -0.8, 0))
    mesh(
      body,
      new THREE.CylinderGeometry(0.71, 0.71, 0.36, 6),
      GOLD,
      [0, -0.24, 0],
      true,
    ).name = 'pioneer-hexagonal-bus'
    box(body, [0.64, 0.36, 0.4], [0, -0.24, -0.72], GOLD, true).name =
      'pioneer-science-compartment'
    const ant = group('antenna', new THREE.Vector3(0, 1, 0))
    const profile = Array.from(
      { length: 15 },
      (_, i) => new THREE.Vector2((1.37 * i) / 14, 0.46 * (i / 14) ** 2),
    )
    mesh(
      ant,
      new THREE.LatheGeometry(profile, 40),
      '#d5d8cf',
      [0, 0.03, 0],
      true,
    ).name = 'pioneer-high-gain-dish'
    const rim = mesh(
      ant,
      new THREE.TorusGeometry(1.37, 0.018, 6, 40),
      SILVER,
      [0, 0.49, 0],
      true,
    )
    rim.rotation.x = Math.PI / 2
    const feedY = 0.03 + (1.37 * 1.37) / (4 * 0.46)
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3
      detailRod(
        ant,
        [1.08 * Math.cos(a), 0.315, 1.08 * Math.sin(a)],
        [0, feedY, 0],
        0.018,
        SILVER,
        true,
      )
    }
    mesh(
      ant,
      new THREE.CylinderGeometry(0.085, 0.085, 0.15, 12),
      DARK,
      [0, feedY, 0],
      true,
    ).name = 'pioneer-high-gain-feed'
    mesh(
      ant,
      new THREE.CylinderGeometry(0.14, 0.075, 0.18, 16),
      SILVER,
      [0, feedY + 0.15, 0],
      true,
    ).name = 'pioneer-medium-gain-antenna'
    detailRod(
      ant,
      [0.2, -0.42, 0.15],
      [0.2, -1.18, 0.15],
      0.014,
      SILVER,
      true,
    ).name = 'pioneer-aft-low-gain-antenna'
    const service = group('service', new THREE.Vector3(1.2, -0.4, 0.7))
    let rtgIndex = 0
    for (const a of [Math.PI / 6, (5 * Math.PI) / 6]) {
      const c = Math.cos(a),
        s = Math.sin(a),
        u = new THREE.Vector3(c, 0, s),
        p = (r: number, t: number, y: number): Point3 => [
          c * r - s * t,
          y,
          s * r + c * t,
        ]
      for (const [t, y] of [
        [-0.12, -0.18],
        [0.12, -0.18],
        [0, -0.43],
      ])
        detailRod(
          service,
          p(0.55, t, y),
          p(2.8, t * 0.35, -0.28 + (y + 0.18) * 0.35),
          0.019,
          SILVER,
          true,
        )
      for (const r of [2.84, 3.19]) {
        const center = new THREE.Vector3(...p(r, 0, -0.28)),
          q = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            u,
          )
        const core = mesh(
          service,
          new THREE.CylinderGeometry(0.15, 0.15, 0.3, 12),
          DARK,
          center.toArray() as Point3,
          true,
        )
        core.quaternion.copy(q)
        core.name = 'pioneer-SNAP-19-' + ++rtgIndex
        for (let j = 0; j < 6; j++) {
          const t = (j * Math.PI) / 3,
            local: Point3[] = [
              [0.13 * Math.cos(t), -0.15, 0.13 * Math.sin(t)],
              [0.28 * Math.cos(t), -0.15, 0.28 * Math.sin(t)],
              [0.28 * Math.cos(t), 0.15, 0.28 * Math.sin(t)],
              [0.13 * Math.cos(t), 0.15, 0.13 * Math.sin(t)],
            ]
          face(
            service,
            local.map(
              (v) =>
                new THREE.Vector3(...v)
                  .applyQuaternion(q)
                  .add(center)
                  .toArray() as Point3,
            ),
            '#a9b0aa',
            true,
          )
        }
      }
    }
    const ins = group('instruments', new THREE.Vector3(0, 0, -1.3))
    detailRod(
      ins,
      [0, -0.24, -0.83],
      [0, -0.24, -6.6],
      0.017,
      '#b5a56b',
      true,
    ).name = 'pioneer-independent-magnetometer-boom'
    const mag = mesh(
      ins,
      new THREE.CylinderGeometry(0.075, 0.075, 0.22, 10),
      GOLD,
      [0, -0.24, -6.6],
      true,
    )
    mag.rotation.x = Math.PI / 2
    box(ins, [0.26, 0.17, 0.21], [0.4, -0.42, -0.74], SILVER, true).name =
      'pioneer-imaging-photopolarimeter'
    box(ins, [0.15, 0.14, 0.17], [-0.36, -0.42, -0.75], DARK, true)
    box(ins, [0.29, 0.018, 0.27], [0, -0.431, -0.45], '#7f9294', true)
    const prop = group('propulsion', new THREE.Vector3(0.7, 0.2, 1))
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3,
        center = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(
          1.3,
        )
      center.y = 0.38
      for (const direction of [
        new THREE.Vector3(0, -1, 0),
        new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)),
      ]) {
        const jet = mesh(
          prop,
          new THREE.CylinderGeometry(0.038, 0.015, 0.08, 8),
          DARK,
          center.clone().addScaledVector(direction, 0.055).toArray() as Point3,
          true,
        )
        jet.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction)
      }
    }
    const av = group('avionics', new THREE.Vector3(-0.9, -0.7, 0.3))
    for (let i = 0; i < 3; i++)
      box(
        av,
        [0.23, 0.18, 0.22],
        [(i - 1) * 0.25, -0.24, 0],
        i % 2 ? GREEN : DARK,
      )
    const frame = group('frame', new THREE.Vector3(0, -1.1, 0.5))
    const attachmentRing = mesh(
      frame,
      new THREE.TorusGeometry(0.42, 0.027, 6, 24),
      SILVER,
      [0, -0.45, 0],
      true,
    )
    attachmentRing.rotation.x = Math.PI / 2
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3
      detailRod(
        frame,
        [0.43 * Math.cos(a), -0.43, 0.43 * Math.sin(a)],
        [1.2 * Math.cos(a), 0.38, 1.2 * Math.sin(a)],
        0.017,
        SILVER,
        true,
      )
    }
  } else return false
}
