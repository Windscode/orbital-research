import { Part, X, add, move, reference, type Detail } from '../modelDetail'
import { type P } from '../modelAssembly'
import { alloy, iron, silver, sides } from './structure'

// ESA's view through the transfer hatch in its TMA training mock-up
// constrains the two displays, central optical head and paired grips.
// The MS-18 switch map, indications and individual settings are unknown.
export function consoleAssembly(p: Part) {
  const frame = p.add('console-rails', alloy, true),
    white = p.add('Neptune-console', '#d3d3c1', true)
  const trim = p.add('panel-bezel', '#6a706e', true),
    black = p.add('panel-insets', '#26313d', true)
  const keys = p.add('switches', '#c5c7b9', true),
    glass = p.add('instrument-glass', '#173957', true)
  const rim = p.add('protective-rails', silver, true),
    stop = p.add('caps', '#ac6135', true)
  const brass = p.add('fastening-rings', '#ae925c', true),
    wire = p.add('flex-harness', '#454d46', true)
  const a = 0.41,
    u = X,
    v: P = [0, Math.cos(a), -Math.sin(a)],
    w: P = [0, Math.sin(a), Math.cos(a)]
  const point = reference([0, 0.324, 0.254], u, v, w)
  // w points behind the panel, away from the seats.
  function slab(
    layer: Detail,
    x: number,
    y: number,
    z: number,
    b: number,
    h: number,
    t: number,
  ) {
    layer.block(point(x, y, z), [b, h, t], u, v, w)
  }
  function dial(
    layer: Detail,
    x: number,
    y: number,
    z: number,
    r: number,
    t: number,
    n = 10,
  ) {
    layer.tube(point(x, y, z), point(x, y, z - t), r, r, n)
  }
  for (const s of sides) {
    const lower: P = [s * 0.598, -0.706, 0.118],
      hood: P = [s * 0.704, 0.115, 0.353]
    frame.tube(lower, hood, 0.021, 0.021, 10)
    frame.tube(hood, point(s * 0.49, 0.134, 0.035), 0.021, 0.021, 10)
    frame.tube(
      point(s * 0.491, -0.111, 0.048),
      [s * 0.686, -0.085, 0.292],
      0.017,
      0.017,
      10,
    )
    white.box([s * 0.726, -0.022, 0.227], [0.112, 0.217, 0.28], 0, 0.13)
    trim.box([s * 0.73, 0.076, 0.172], [0.111, 0.045, 0.17], 0, 0.13)
    for (let j = 0; j < 4; j++)
      black.box(
        [s * 0.725, 0.105 - 0.0045 * j, 0.093 + j * 0.035],
        [0.082, 0.012, 0.012],
        0,
        0.13,
      )
    wire.cable(
      [
        point(s * 0.462, 0.103, 0.037),
        [s * 0.591, 0.413, 0.273],
        [s * 0.67, 0.212, 0.302],
        hood,
      ],
      0.015,
      8,
    )
  }
  // Main display modules in the commander's and one adjacent field of view.
  // No invented digits or live flight values. Only the inactive glass,
  // recessed bezel and neighbouring controls are drawn.
  for (const x of [0.329, -0.003]) {
    slab(white, x, 0.014, 0, 0.319, 0.304, 0.071)
    slab(trim, x, 0.036, -0.038, 0.255, 0.199, 0.012)
    slab(black, x, 0.036, -0.046, 0.238, 0.177, 0.008)
    slab(glass, x, 0.036, -0.052, 0.219, 0.162, 0.007)
    for (const s of sides) {
      for (const r of sides)
        dial(
          ironLayer(),
          x + s * 0.143,
          0.015 + r * 0.13,
          -0.035,
          0.006,
          0.003,
          8,
        )
      for (let i = 0; i < 4; i++)
        slab(
          trim,
          x + s * 0.141,
          0.086 - i * 0.031,
          -0.043,
          0.014,
          0.018,
          0.015,
        )
    }
    for (let row = 0; row < 2; row++) {
      const y = -0.073 - row * 0.033
      slab(black, x, y, -0.037, 0.268, 0.029, 0.008)
      for (let j = 0; j < 10; j++) {
        slab(keys, x + (j - 4.5) * 0.026, y, -0.045, 0.02, 0.019, 0.009)
      }
    }
    slab(trim, x, 0.148, -0.036, 0.253, 0.013, 0.006)
    frame.tube(
      point(x - 0.111, 0.17, 0.019),
      point(x + 0.111, 0.17, 0.019),
      0.006,
      0.006,
      8,
    )
  }
  function ironLayer() {
    return p.add('panel-studs', iron, true)
  }
  // Shallow fascia and separate button banks.
  slab(white, -0.344, 0.001, 0.005, 0.347, 0.332, 0.077)
  slab(trim, -0.346, 0.008, -0.038, 0.298, 0.304, 0.012)
  for (let k = 0; k < 4; k++) {
    const x = -0.229 - k * 0.054
    slab(black, x, 0.01, -0.045, 0.046, 0.26, 0.01)
    for (let j = 0; j < 7; j++)
      slab(keys, x, 0.119 - 0.036 * j, -0.052, 0.034, 0.022, 0.012)
  }
  for (let j = 0; j < 5; j++) {
    dial(black, -0.454, 0.115 - 0.055 * j, -0.041, 0.018, 0.021, 12)
    dial(
      j === 0 ? stop : trim,
      -0.454,
      0.115 - 0.055 * j,
      -0.062,
      0.014,
      0.01,
      10,
    )
  }
  for (const s of sides) {
    const x = 0.481 * s
    rim.cable(
      [
        point(x, 0.149, -0.004),
        point(x, 0.148, -0.073),
        point(x, -0.131, -0.073),
        point(x, -0.136, -0.011),
      ],
      0.006,
      7,
    )
  }
  // Circular VSK optics and concentric retaining rings. The external tube
  // and SC centreline are the same as in the pressure compartment.
  const eyepiece = p.add('VSK-eyepiece', '#496254', true)
  const view = (z: number): P => [0, 0.023, z]
  eyepiece.tube(view(0.115), view(0.795), 0.112, 0.078, 32)
  for (const z of [0.15, 0.24, 0.393, 0.671]) {
    const r = 0.112 - (z - 0.115) * 0.05
    trim.tube(view(z), view(z + 0.023), r + 0.006, r + 0.006, 24)
  }
  white.tube(view(0.12), view(0.104), 0.126, 0.124, 32)
  brass.tube(view(0.104), view(0.094), 0.104, 0.103, 32)
  black.tube(view(0.094), view(0.078), 0.093, 0.093, 32)
  glass.tube(view(0.078), view(0.076), 0.081, 0.081, 32)
  for (let i = 0; i < 8; i++) {
    const t = (i * Math.PI) / 4
    const c: P = [Math.cos(t) * 0.114, 0.023 + Math.sin(t) * 0.114, 0.104]
    black.tube(c, add(c, [0, 0, -0.007]), 0.005, 0.005, 6)
  }
  for (const s of sides) {
    const q: P = [s * 0.068, 0.152, 0.168]
    white.tube(q, add(q, [0, 0, 0.109]), 0.046, 0.041, 16)
    stop.tube(q, add(q, [0, 0, -0.028]), 0.035, 0.034, 12)
    glass.tube(add(q, [0, 0, -0.028]), add(q, [0, 0, -0.033]), 0.021, 0.02, 12)
    // Side hand controllers on brackets, below the direct sight line.
    const base: P = [s * 0.221, -0.176, 0.069],
      grip: P = [s * 0.209, 0.036, -0.012]
    rim.tube([s * 0.303, -0.357, 0.241], base, 0.021, 0.019)
    frame.tube([s * 0.257, -0.708, 0.137], base, 0.017, 0.017)
    black.tube(base, move(base, X, 0.029 * s), 0.045, 0.045, 12)
    trim.tube(base, grip, 0.014, 0.014)
    black.tube([s * 0.213, -0.067, 0.019], grip, 0.031, 0.027, 12)
    keys.tube(grip, add(grip, [0, 0.022, -0.014]), 0.029, 0.023, 12)
    stop.tube(
      add(grip, [0, 0.018, -0.014]),
      add(grip, [0, 0.028, -0.018]),
      0.012,
      0.011,
      9,
    )
    frame.tube(point(s * 0.184, -0.112, 0.031), [s * 0.088, 0.064, 0.24], 0.015)
  }
}
