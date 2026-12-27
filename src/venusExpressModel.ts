import frames from '../research/esa-probe-frames-v26.json'
import type { ModelBuilderContext } from './modelTypes'
import { Probe, type Pt, X, Y, Z, off, unit, neg, silver, alloy,
  carbon, black, foil, bronze, white, lens } from './esaProbeParts'

const sides = [-1, 1]
const vex = frames.venusExpress

/** Venus Express. Zero wing incidence faces +Xsc in both VEX_SA±Y_ZERO frames.
 * Rotate toward +Zsc by 36° for inspection, with opposite local drive signs.
 * The draft VEX_STRUCT_V01 SPK has inconsistent units. See docs/ESA_PROBES_V26.md. */
export function buildVenusExpress(c: ModelBuilderContext) {
  const p = new Probe(c, 36)
  const width = 1.4, combined = 5.7, gap = 0.022
  p.arrays(false, [0.094, 0.90, 1.15], 4, 4 - combined / (2 * width) - gap, width)
  platform(p)
  dishes(p)
  thermal(p)
  controls(p)
  science(p)
}

function platform(p: Probe) {
  const g = p.part('bus', [-0.64, -0.6, 0.49])
  // 1.5 x 1.8 x 1.4 m exterior reference, represented as removable skins.
  for (const s of sides) {
    p.box(g, 'bus-X-wall', [s * 0.738, 0, 0.85], [0.024, 1.8, 1.4], bronze)
    p.box(g, 'bus-Y-wall', [0, s * 0.888, 0.85], [1.45, 0.024, 1.4], bronze)
    p.box(g, s > 0 ? 'science-deck' : 'launcher-deck', [0, 0, 0.85 + s * 0.688], [1.45, 1.75, 0.024], foil)
    for (const k of sides) {
      p.blanket(g, [s * 0.75, k * 0.45, 0.85], [s, 0, 0], 1.386, 0.888, k > 0 ? foil : '#dca44d')
      p.blanket(g, [k * 0.375, s * 0.90, 0.85], [0, s, 0], 0.738, 1.383, s < 0 ? '#c69641' : foil)
      p.rod(g, 'corner-angle', [s * 0.752, k * 0.901, 0.17], [s * 0.752, k * 0.901, 1.552], 0.019, bronze)
      p.box(g, 'upper-bond', [s * 0.681, k * 0.636, 1.585], [0.088, 0.078, 0.025], alloy)
    }
    p.blanket(g, [0, s * 0.45, 1.55], Z, 1.454, 0.875, '#d2a34e')
    p.box(g, 'foil-binding', [0, s * 0.81, 1.581], [1.366, 0.013, 0.012], bronze)
    p.box(g, 'deck-binding', [s * 0.082, 0, 1.578], [0.021, 1.758, 0.014], bronze)
    p.tiles(g, 'deck-fasteners', [s * 0.082, 0, 1.587], 0.023, 1.743, 1, 9, 1, 0.12,
      silver)
    p.cable(g, 'science-deck-harness', [[-0.72, -0.321 + 0.032 * s, 1.592], [-0.527, -0.194 + 0.032 * s, 1.601],
      [-0.267, -0.181 + 0.032 * s, 1.604], [0.238, -0.331 + 0.032 * s, 1.602],
      [0.552, -0.312 + 0.032 * s, 1.603], [0.604, -0.143 + 0.032 * s, 1.59]], 0.011, s > 0 ? carbon : bronze)
    p.cable(g, 'HGA-side-cable', [[0.781, s * 0.722, 1.471], [0.794, s * 0.761, 1.019],
      [0.82, s * 0.676, 0.541], [0.814, s * 0.38, 0.454]], 0.011, bronze)
    p.cable(g, 'array-drive-harness', [[0.54, s * 0.939, 0.287], [0.41, s * 0.959, 0.386],
      [0.34, s * 0.962, 0.77], [0.23, s * 0.948, 0.932], [0.132, s * 0.966, 1.074]], 0.012, black)
  }
  p.axis(g, 'adapter-band', [0, 0, 0.09], Z, 0.53, 0.136, bronze, 0.63, true, 40)
  p.ring(g, 'launch-ring', [0, 0, 0.016], Z, 0.53, 0.021, alloy)
  p.ring(g, 'interface-seal', [0, 0, 0.137], Z, 0.618, 0.024, silver)
  for (let k = 0; k < 3; k++) {
    p.box(g, 'Li-ion-battery', [k * 0.28 - 0.28, -0.604, 1.257], [0.236, 0.319, 0.316], alloy, false)
    p.tiles(g, 'battery-fins', [k * 0.28 - 0.28, -0.604, 1.416], 0.226, 0.294, 7, 1, 0.72, 0.92, carbon, false)
  }
}

function dishes(p: Probe) {
  const m = p.part('hga-1', [0, 0.78, 0.97])
  const aux = p.part('hga-2', [-0.1, 0.37, -1.12])
  // Rim-centre positions are schematic, unlike the independent nominal beam axes.
  const main: Pt = [1.199, 0, 1.083], secondary: Pt = [0.398, 0.068, 1.907]
  const [n, a] = vex.nominal
  p.dish(m, 'main-dish', main, n, 0.65, '#596674')
  p.axis(m, 'Cassegrain-hub', off(main, n, -0.232), n, 0.22, 0.187, bronze, 0.15)
  p.box(m, 'HGA1-X-mount', [0.787, 0, 1.051], [0.079, 0.435, 0.422], carbon)
  for (const s of sides) for (const y of sides) {
    p.rod(m, 'HGA1-strut', [0.764, s * 0.209, 1.051 + y * 0.209],
      [1.113 - y * 0.036, s * 0.336, 1.083 + y * 0.318], 0.017, bronze)
  }
  p.cable(m, 'dual-band-waveguide', [[0.779, -0.525, 0.681], [0.845, -0.462, 0.658],
    [0.905, -0.321, 0.69], [0.947, -0.203, 1.034]], 0.021, foil)
  p.dish(aux, 'secondary-dish', secondary, a, 0.15, silver, true)
  p.box(aux, 'HGA2-Z-mount', [0.499, 0.068, 1.592], [0.264, 0.25, 0.065], carbon)
  for (const s of sides) {
    p.rod(aux, 'HGA2-strut', [0.588, 0.068 + s * 0.066, 1.622], [0.438, 0.068 + s * 0.079, 1.899], 0.015, bronze)
    p.rod(aux, 'HGA2-bracket', [0.374, 0.068 + s * 0.066, 1.622], [0.438, 0.068 + s * 0.079, 1.899], 0.012, silver)
  }
}

function thermal(p: Probe) {
  const g = p.part('radiators', [0.35, -0.89, -0.85])
  // +X heat rejection below the primary, lateral radiators and the shaded -X wall.
  for (const s of sides) {
    p.box(g, 'warm-panel', [0.781, s * 0.261, 0.305], [0.024, 0.514, 0.24], alloy)
    p.tiles(g, 'warm-OSR', [0.796, s * 0.261, 0.305], 0.221, 0.506, 3, 7, 0.962, 0.965, white).rotation.y = Math.PI / 2
    for (const x of [-0.496, -0.12, 0.487]) {
      const h = x < -0.3 ? 1.017 : x > 0 ? 0.764 : 0.599
      p.box(g, 'thermal-panel', [x, s * 0.931, 0.391 + h / 2], [0.327, 0.022, h], alloy)
      p.tiles(g, 'side-OSR', [x, s * 0.946, 0.391 + h / 2], 0.306, h - 0.013, 4, Math.round(h / 0.078),
        0.971, 0.974, x < 0 ? '#d5dfdd' : '#b6cbd2').rotation.x = -s * Math.PI / 2
    }
    const y = s * 0.411
    p.box(g, s < 0 ? 'VIRTIS-radiator' : 'PFS-radiator', [-0.811, y, 1.194], [0.081, 0.644, 0.652], silver)
    p.tiles(g, 'cold-zone-tiles', [-0.856, y, 1.194], 0.592, 0.58, 7, 6, 0.963, 0.963,
      s < 0 ? '#a0b6bf' : white).rotation.y = -Math.PI / 2
    for (const k of sides) p.box(g, 'radiator-shield', [-0.916, y + k * 0.318, 1.198], [0.198, 0.014, 0.653], alloy)
  }
}

function controls(p: Probe) {
  const g = p.part('propulsion', [0, -1.05, 0.93])
  p.profile(g, 'main-engine', [0, 0, 0.079], neg(Z), [
    [0.064, 0], [0.042, 0.078], [0.069, 0.148], [0.116, 0.215], [0.186, 0.278], [0.224, 0.326],
  ], carbon)
  p.ring(g, 'engine-lip', [0, 0, -0.247], Z, 0.224, 0.009, silver)
  p.axis(g, 'combustion-chamber', [0, 0, 0.195], Z, 0.066, 0.245, foil, 0.115, false)
  for (const s of sides) for (const k of sides) {
    p.rod(g, 'main-engine-brace', [s * 0.23, k * 0.22, 0.059], [s * 0.056, k * 0.056, -0.041], 0.018)
    p.box(g, 'thruster-pair', [s * 0.687, k * 0.871, 0.284], [0.165, 0.169, 0.181], carbon)
    for (const dy of sides) p.thruster(g, [s * 0.834, k * 0.923 + dy * 0.048, 0.191],
      unit([s * 0.757, k * 0.362, -0.586]), 'VEX-10N')
  }
  const t = p.part('tank', [-0.72, -0.41, -1.25])
  for (const side of sides) {
    p.ball(t, 'propellant-tank', [0, side * 0.421, 0.662], 0.398, side > 0 ? alloy : bronze, false)
    p.axis(t, 'tank-strap', [0, side * 0.421, 0.662], Z, 0.403, 0.02, silver, 0.403, false)
    p.rod(t, 'propellant-line', [0, side * 0.421, 0.312], [0, 0, 0.24], 0.021, alloy, false)
  }
  p.ball(t, 'pressurant-tank', [0.4, 0.19, 1.252], 0.204, silver, false)

  const a = p.part('attitude', [-1.08, -0.4, 0.42])
  for (const s of sides) {
    // VEX_V11.TF: star trackers look into -X/-Z, splayed ±15° about their bisector.
    const v: Pt = [-Math.cos(Math.PI / 12) / Math.SQRT2, s * Math.sin(Math.PI / 12), -Math.cos(Math.PI / 12) / Math.SQRT2]
    const point: Pt = [-0.816, s * 0.239, 0.617]
    p.box(a, 'STR-base', point, [0.112, 0.166, 0.177], bronze)
    p.axis(a, 'star-tracker-hood', off(point, v, 0.109), v, 0.069, 0.198, carbon, 0.101)
    p.axis(a, 'star-tracker-aperture', off(point, v, 0.211), v, 0.082, 0.012, black)
    const lga: Pt = s > 0 ? [0.666, -0.812, 1.56] : [0.607, 0.012, 0.15]
    p.rod(a, 'S-band-mast', lga, off(lga, Z, s * 0.24), 0.019)
    p.axis(a, 'LGA', off(lga, Z, s * 0.243), [0, 0, s], 0.055, 0.101, white, 0.029)
    for (const y of sides) p.axis(a, 'reaction-wheel', [s * 0.568, y * 0.427, 0.725], X,
      0.175, 0.129, alloy, 0.175, false)
  }
}

function science(p: Probe) {
  const camera = p.part('vmc', [0.92, 0.94, -0.41])
  p.box(camera, 'VMC-housing', [-0.126, 0.727, 1.628], [0.176, 0.187, 0.168], carbon)
  p.box(camera, 'VMC-shared-CCD', [-0.126, 0.727, 1.58], [0.106, 0.106, 0.01], '#d18e5e', false)
  for (const i of sides) for (const j of sides) {
    const point: Pt = [-0.126 + i * 0.038, 0.727 + j * 0.039, 1.729]
    p.axis(camera, 'VMC-foreoptics', point, Z, 0.034, 0.057, alloy)
    p.axis(camera, 'VMC-channel', off(point, Z, 0.031), Z, 0.026, 0.009,
      i > 0 ? (j > 0 ? lens : '#3b727c') : (j > 0 ? '#695e95' : '#765350'), 0.026, false)
  }
  const virtis = p.part('virtis', [-0.9, 0.88, -0.6])
  p.box(virtis, 'VIRTIS-optics', [-0.501, -0.553, 1.623], [0.363, 0.449, 0.212], carbon)
  for (const [y, r] of [[-0.648, 0.07], [-0.44, 0.047]]) {
    const q: Pt = [-0.521, y, 1.749]
    p.axis(virtis, 'VIRTIS-barrel', q, Z, r * 1.21, 0.103, bronze)
    p.axis(virtis, 'VIRTIS-channel', off(q, Z, 0.054), Z, r, 0.011, black, r, false)
    p.ring(virtis, 'VIRTIS-rim', off(q, Z, 0.061), Z, r, 0.007, silver)
  }
  p.rod(virtis, 'thermal-coupling', [-0.64, -0.503, 1.612], [-0.813, -0.503, 1.511], 0.053)
  const uv = p.part('spicav', [0.16, 1.12, -0.88])
  p.box(uv, 'SPICAV-unit', [-0.414, 0.548, 1.651], [0.303, 0.238, 0.189], bronze)
  for (const s of sides) {
    p.box(uv, 'SPICAV-window', [-0.414 + 0.062 * s, 0.549, 1.772], [0.087, 0.131, 0.061], black)
    p.box(uv, 'optical-cover', [-0.414 + 0.062 * s, 0.549, 1.806], [0.062, 0.112, 0.009], lens)
  }
  p.box(uv, 'SOIR-unit', [-0.194, 0.436, 1.662], [0.113, 0.278, 0.176], alloy)
  p.axis(uv, 'SOIR-port', [-0.146, 0.442, 1.676], X, 0.045, 0.043, black)
  // The PFS scanner failed. Only its mechanical bay and the cold-side radiator are shown.
  p.box(uv, 'PFS-bay', [-0.523, 0.116, 1.609], [0.262, 0.364, 0.129], carbon)
  p.box(uv, 'PFS-scanner-housing', [-0.526, 0.128, 1.696], [0.225, 0.249, 0.065], alloy)
  p.rod(uv, 'PFS-thermal-link', [-0.623, 0.236, 1.643], [-0.817, 0.29, 1.478], 0.046, silver)
  const mag = p.part('mag', [0.84, 1.21, 0.38])
  const hinge: Pt = [0.591, 0.587, 1.636], tip = off(hinge, vex.magAxis, 1)
  p.axis(mag, 'MAG-hinge', hinge, Y, 0.074, 0.14, alloy)
  p.box(mag, 'MAG-bracket', off(hinge, Z, -0.041), [0.164, 0.16, 0.094], foil)
  p.rod(mag, 'MAG-one-meter-boom', hinge, tip, 0.021, carbon)
  p.box(mag, 'MAG-outboard', tip, [0.093, 0.099, 0.084], silver)
  p.box(mag, 'MAG-inboard', [0.43, 0.587, 1.65], [0.093, 0.099, 0.084], silver)
  p.rod(mag, 'MAG-inboard-post', [0.43, 0.587, 1.58], [0.43, 0.587, 1.64], 0.027, carbon)
  for (const d of [0.18, 0.42, 0.68, 0.91]) p.axis(mag, 'MAG-strap', off(hinge, Z, d), Z, 0.028, 0.032, foil)
  const asp = p.part('aspera', [-1.1, 0.2, 0.6])
  p.box(asp, 'ASPERA-base', [0.622, -0.957, 0.643], [0.237, 0.142, 0.213], foil)
  p.axis(asp, 'ASPERA-scanner', [0.622, -1.067, 0.643], neg(Y), 0.084, 0.164, alloy)
  p.box(asp, 'ASPERA-head', [0.622, -1.192, 0.643], [0.231, 0.156, 0.159], carbon)
  for (const s of sides) p.axis(asp, 'ASPERA-port', [0.622 + s * 0.133, -1.194, 0.643], X,
    0.063, 0.058, bronze)
  p.box(asp, 'IMA-base', [0.382, 0.644, 0.097], [0.208, 0.287, 0.126], alloy)
  p.axis(asp, 'IMA-head', [0.382, 0.794, 0.034], Y, 0.104, 0.091, carbon)
  p.axis(asp, 'IMA-entrance', [0.382, 0.849, 0.034], Y, 0.086, 0.027, bronze)
}
