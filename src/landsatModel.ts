import { Assembly, X, Y, vec, type Context, type P } from './modelAssembly'

// See docs/LANDSAT_1_V29.md. ERTS-1, deployed. Model +Y points away
// from Earth. The envelope and the equipment ring are metre anchors.
// The 1970 design establishes the section order and a possible bay layout.
// Angles, colours, mounting points and equipment sizes are illustrative.
const span = 4, height = 3, radius = 0.75, depth = 0.30
const cap = height / 2, deck = -0.89, lower = deck - depth / 2
const hub = 1.19, wingRoot = 0.81, chord = 1.87, tilt = 0.29
const pale = '#e8e7d9', edge = '#aabac0', alloy = '#71838a'
const dark = '#2c343c', black = '#101821', copper = '#cba16b', gold = '#dfbe81'
const cell = '#15365d', bus = '#587595', glass = '#5086a8'
const nadir: P = [0, -1, 0]
const sides = [-1, 1]

export function buildLandsat(c: Context) {
  const part = (id: string, dir: P) => new Assembly(c, 1, id, c.group(id, vec(dir)))
  platform(part('body', [-1.32, 0.26, 0]))
  wings(part('solar', [1.53, 0.36, 0.42]))
  payload(part('instruments', [0, -1.4, 1.15]))
  radio(part('antenna', [1.1, -0.5, 0.45]))
  jets(part('propulsion', [-0.4, -1.43, -0.51]))
  control(part('avionics', [0.74, 0.65, -1.08]))
  structure(part('frame', [-0.85, 0.73, 1.11]))
}

function platform(p: Assembly) {
  // The rectangular attitude-control section carries the array shaft.
  p.box('acs-housing', [0.93, 0.56, 0.78], [0, hub, 0], pale)
  p.box('acs-lid', [0.96, 0.03, 0.81], [0, cap - 0.015, 0], edge)
  p.box('acs-base', [0.96, 0.04, 0.81], [0, 0.89, 0], alloy)
  for (const s of sides) {
    p.box('acs-radiator', [0.71, 0.37, 0.016], [0, hub, 0.398 * s], dark)
    for (let j = 0; j < 7; j++)
      p.box('acs-louvre', [0.68, 0.026, 0.014], [0, hub + (j - 3) * 0.05, 0.411 * s], edge)
    p.tube('acs-hub', 0.143, 0.055, [s * 0.49, hub, 0], X, alloy)
    p.tube('acs-hub-rim', 0.11, 0.016, [s * 0.525, hub, 0], X, copper)
  }

  // 1.5 m x 0.30 m per USGS Circular 693. The rims, not the rectangular
  // doors or their decorative lines, mark the outer diameter.
  for (const s of sides)
    p.tube('instrument-ring-rim', radius, 0.018, [0, deck + s * (depth - 0.018) / 2, 0], Y, edge, radius, true, 72)
  p.tube('instrument-ring-wall', 0.70, depth - 0.036, [0, deck, 0], Y, dark, 0.70, true, 72)
  for (let i = 0; i < 18; i++) {
    const a = 2 * Math.PI * i / 18
    const bay = p.joint('ring-bay-' + (i + 1), [0, deck, 0])
    bay.root.rotation.y = a
    bay.box('equipment-bay', [0.241, 0.25, 0.039], [0, 0, 0.708], i % 3 ? pale : alloy)
    bay.box('bay-panel', [0.211, 0.217, 0.006], [0, 0, 0.73], i % 3 ? edge : copper)
    for (const s of sides)
      bay.box('bay-tab', [0.046, 0.018, 0.004], [0, s * 0.079, 0.735], dark)
  }
}

function structure(p: Assembly) {
  // Open truss. Keep it visible when the skins are removed.
  const top = 0.87, bottom = deck + depth / 2
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5) * Math.PI / 2
    const foot: P = [0.62 * Math.cos(a), bottom, 0.62 * Math.sin(a)]
    const end: P = [0.49 * Math.cos(a), top, 0.49 * Math.sin(a)]
    const other: P = [-end[2], top, end[0]]
    p.strut('truss-longeron', foot, end, 0.027, pale, false)
    p.strut('truss-brace', foot, other, 0.019, edge, false)
    p.tube('truss-shoe', 0.058, 0.037, [foot[0], bottom + 0.018, foot[2]], Y, alloy, 0.046, false)
    p.tube('truss-joint', 0.041, 0.042, [end[0], top - 0.021, end[2]], Y, copper, 0.053, false)
  }
  for (const side of sides) {
    const a: P = [0.41 * side, bottom, 0.36 * side], b: P = [0.32 * side, top, 0.267 * side]
    p.strut('truss-loom', a, b, 0.026, gold, false)
    for (const u of [0.17, 0.48, 0.79])
      p.tube('loom-restraint', 0.032, 0.033, vec(a).lerp(vec(b), u).toArray(), Y, alloy, 0.032, false)
  }
  p.tube('inner-mounting-plate', 0.65, 0.021, [0, lower + 0.038, 0], Y, alloy, 0.65, false)
}

function wings(p: Assembly) {
  // The width is derived from the free tips. The mast, the chord and the
  // single-axis rotation remain independent of this measured span.
  const width = span / 2 - wingRoot
  for (const side of sides) {
    p.tube('array-bearing', 0.089, 0.10, [side * 0.58, hub, 0], X, gold)
    p.strut('array-shaft', [side * 0.53, hub, 0], [side * wingRoot, hub, 0], 0.048, alloy)
    const w = p.joint('solar-wing-' + (side < 0 ? 'left' : 'right'), [side * (wingRoot + width / 2), hub, 0])
    w.root.rotation.x = tilt
    w.box('array-frame', [width, 0.036, chord], [0, 0, 0], edge)
    w.box('array-face', [width - 0.034, 0.006, chord - 0.034], [0, 0.021, 0], cell)
    const rows: P[][] = [], columns: P[][] = []
    for (let i = -5; i <= 5; i++) {
      const a = i * (width - 0.035) / 12, b = chord / 2 - 0.018
      columns.push([[a - 0.003, 0.0244, -b], [a - 0.003, 0.0244, b], [a + 0.003, 0.0244, b], [a + 0.003, 0.0244, -b]])
    }
    for (let i = -8; i <= 8; i++) {
      const a = i * (chord - 0.035) / 18, b = width / 2 - 0.018, h = i % 3 ? 0.002 : 0.004
      rows.push([[-b, 0.0248, a - h], [-b, 0.0248, a + h], [b, 0.0248, a + h], [b, 0.0248, a - h]])
    }
    w.patches('solar-grid-along', columns, bus)
    w.patches('solar-grid-across', rows, bus)
    for (const z of [0, 0.36 * chord, -0.36 * chord]) {
      w.box('array-backing', [width - 0.014, 0.02, 0.039], [0, -0.028, z], alloy)
      if (z) w.strut('array-yoke', [side * (-width / 2 - 0.19), 0, 0], [-side * width / 2, -0.022, z], 0.014, pale)
    }
  }
}

function payload(p: Assembly) {
  // The polished mirror indicates the difference between one scanner
  // and three separate camera axes. This is not a ray-tracing prescription.
  p.box('mss-housing', [0.64, 0.33, 0.44], [0, lower - 0.165, -0.238], gold)
  p.box('mss-guide', [0.55, 0.052, 0.40], [0, lower - 0.356, -0.238], dark)
  p.box('mss-aperture', [0.483, 0.012, 0.29], [0, lower - 0.386, -0.238], black)
  p.box('mss-scan-mirror', [0.39, 0.012, 0.18], [0, -1.464, -0.238], glass).rotation.x = -0.225
  for (const side of sides) {
    p.box('mss-rim', [0.032, 0.078, 0.40], [side * 0.259, -1.461, -0.238], alloy)
    p.box('mss-lip', [0.486, 0.078, 0.03], [0, -1.461, -0.238 + side * 0.185], edge)
    p.tube('mss-pivot', 0.022, 0.049, [side * 0.219, -1.464, -0.238], X, copper)
  }
  p.box('rbv-deck', [0.813, 0.112, 0.327], [0, lower - 0.056, 0.225], alloy)
  for (let i = -1; i <= 1; i++) {
    const q = p.joint('rbv-' + (i + 2), [i * 0.26, lower - 0.112, 0.225])
    q.tube('rbv-barrel', 0.112, 0.196, [0, -0.098, 0], Y, pale)
    q.tube('rbv-retainer', 0.12, 0.027, [0, -0.165, 0], Y, copper)
    q.tube('rbv-objective', 0.087, 0.013, [0, -0.2, 0], Y, glass)
    q.lathe('rbv-baffle', [[0.09, 0], [0.103, 0.118], [0.111, 0.118], [0.109, 0]], [0, -0.196, 0], nadir, dark)
    q.ring('rbv-lip', 0.103, 0.112, [0, -0.315, 0], nadir, edge)
  }
}

function control(p: Assembly) {
  // Four reaction wheels. The spin axes are schematic, not a control matrix.
  for (const x of sides) for (const z of sides) {
    const at: P = [0.21 * x, hub, 0.18 * z]
    const axis: P = [x, 1, z]
    p.tube('reaction-wheel', 0.142, 0.102, at, axis, alloy, 0.142, false)
    p.tube('wheel-hub', 0.055, 0.142, at, axis, gold, 0.055, false)
    p.tube('wheel-belt', 0.149, 0.046, at, axis, copper, 0.149, false)
  }
  p.box('acs-mount', [0.79, 0.036, 0.71], [0, hub - 0.17, 0], dark, false)
  for (const s of sides) {
    p.box('video-recorder', [0.45, 0.174, 0.292], [s * 0.238, deck + 0.021, 0], gold, false)
    p.box('data-collection-receiver', [0.35, 0.174, 0.195], [0, deck + 0.021, s * 0.27], pale, false)
  }
}

function radio(p: Assembly) {
  // S and VHF indicate two functions. Neither their feed geometry nor
  // the count and orientation of the flight antennas are established.
  for (const s of sides) {
    p.tube('vhf-connector', 0.052, 0.075, [0.59 * s, lower - 0.037, 0.175], Y, copper)
    p.strut('vhf-element', [0.59 * s, lower - 0.061, 0.175], [1.05 * s, -1.416, 0.28], 0.012, edge)
    p.tube('s-band-base', 0.091, 0.095, [0.25 * s, lower - 0.047, -0.603], Y, alloy)
    p.tube('s-band-aperture', 0.058, 0.108, [0.25 * s, lower - 0.149, -0.603], nadir, pale, 0.089)
  }
}

function jets(p: Assembly) {
  // Three placeholders after the USGS inventory. No propellant tank
  // or active thrust vector inferred from conflicting historical labels.
  for (let i = 0; i < 3; i++) {
    const a = i * 2 * Math.PI / 3
    const q = p.joint('jet-' + (i + 1), [Math.sin(a) * 0.614, lower, Math.cos(a) * 0.614])
    q.root.rotation.y = a
    q.box('jet-mount', [0.148, 0.092, 0.154], [0, -0.046, 0], gold)
    q.tube('jet-neck', 0.049, 0.074, [0, -0.129, 0], Y, alloy, 0.057)
    q.lathe('jet-bell', [[0.021, 0], [0.064, 0.102], [0.072, 0.102], [0.035, 0]], [0, -0.166, 0], nadir, dark)
    q.ring('jet-rim', 0.064, 0.073, [0, -0.269, 0], nadir, edge)
  }
}
