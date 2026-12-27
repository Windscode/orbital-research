import * as T from 'three'
import frames from '../research/esa-probe-frames-v26.json'
import type { ModelBuilderContext } from './modelTypes'
import { Probe, type Pt, X, Y, Z, vec, off, mid, neg, unit, silver, carbon, alloy,
  black, foil, bronze, white, lens, blue } from './esaProbeParts'

const ros = frames.rosetta
const sides = [-1, 1]

/** Rosetta at the pre-release reference epoch. See docs/ESA_PROBES_V26.md.
 * Local coordinates are relative to -226000 in ROS_SPACECRAFT, not the COM. */
export function buildRosetta(c: ModelBuilderContext) {
  const p = new Probe(c, ros.arrayElevation)
  const [inner, outer, other] = ros.cornersPlus
  p.arrays(true, ros.gimbal as Pt, outer[1], inner[1], vec(outer).distanceTo(vec(other)))
  platform(p)
  antenna(p)
  propulsion(p)
  remoteSensing(p)
  plasma(p)
  lander(p)
}

function platform(p: Probe) {
  const g = p.part('body', [-0.68, 0.32, 0.5])
  const [top, base] = ros.bus
  const halfX = base[0], halfY = top[1], h = top[2] - base[2], center = (base[2] + top[2]) / 2
  for (const s of sides) {
    p.box(g, 'X-skin', [s * (halfX - 0.013), 0, center], [0.026, halfY * 2, h], carbon)
    p.box(g, 'Y-skin', [0, s * (halfY - 0.013), center], [halfX * 2 - 0.054, 0.026, h], carbon)
    for (const k of sides) {
      const z = center + h / 4 * k
      p.blanket(g, [s * halfX, 0, z], [s, 0, 0], h / 2 - 0.04, 1.962, s < 0 ? '#333a43' : '#28303b')
      p.blanket(g, [0, s * halfY, z], [0, s, 0], 2.06, h / 2 - 0.04, '#2c3543')
      p.rod(g, 'corner-cap', [s * halfX, k, 0.08], [s * halfX, k, 2.655], 0.016, alloy)
      p.box(g, 'side-radiator', [k * 0.63, s * 1.032, 0.84], [0.44, 0.045, 0.92], alloy)
      p.tiles(g, 'radiator-louvres', [k * 0.63, s * 1.056, 0.84], 0.414, 0.88, 2, 12,
        0.965, 0.76, silver).rotation.x = -s * Math.PI / 2
    }
    p.box(g, 'integral-seam', [0, s * 1.021, center], [2.09, 0.017, 0.027], alloy)
    p.box(g, 'module-seam', [s * 1.079, 0, center], [0.015, 1.962, 0.024], alloy)
    p.box(g, 'blanket-binding', [1.076, s * 0.81, 1.387], [0.021, 0.034, 2.469], '#646d77')
    p.tiles(g, 'insulation-ties', [1.092, s * 0.81, 1.397], 2.437, 0.041, 13, 1, 0.12, 1,
      silver).rotation.y = Math.PI / 2
    p.box(g, 'upper-seam', [s * 0.024, 0, 2.663], [0.018, 1.94, 0.018], alloy)
    p.cable(g, 'payload-cable', [[s * 1.021, -0.852, 2.665], [s * 0.174, -0.862, 2.675],
      [s * 0.136, -0.607, 2.687], [s * 0.146, 0.564, 2.68], [s * 0.244, 0.901, 2.68]], 0.012, bronze)
    p.cable(g, 'deck-harness', [[-0.96, s * 1.042, 0.44], [-0.96, s * 1.051, 1.43],
      [-0.66, s * 1.051, 1.58], [0.65, s * 1.051, 1.59], [0.86, s * 1.051, 2.38]], 0.014, foil)
  }
  p.box(g, 'payload-deck', [0, 0, top[2] - 0.018], [2.1, 2, 0.036], '#36414b')
  p.box(g, 'bus-deck', [0, 0, base[2] + 0.018], [2.1, 2, 0.036], '#404e5c')
  p.ring(g, 'launcher-interface', [0, 0, 0.04], Z, 0.69, 0.04, silver)
  p.box(g, 'service-deck', [0, 0, 1.31], [2, 1.94, 0.032], alloy, false)
  for (const x of sides) for (const y of sides) {
    p.box(g, 'avionics-tray', [0.765 * x, 0.73 * y, 1.72], [0.31, 0.35, 0.57], bronze, false)
    p.axis(g, 'reaction-wheel', [0.74 * x, 0.72 * y, 0.96], [x, y, 1], 0.193, 0.12, silver, 0.193, false)
  }
  for (const side of sides) {
    p.box(g, 'star-tracker-housing', [-1.11, side * 0.79, 1.72], [0.16, 0.185, 0.185], carbon)
    p.axis(g, 'star-tracker-baffle', [-1.22, side * 0.79, 1.72], [-1, 0, 0], 0.08, 0.12, black)
  }
}

function antenna(p: Probe) {
  const g = p.part('antenna', [0.23, 0.1, 1.51])
  const origin = ros.hgaCenter, axis = ros.hgaAxis, pivot = ros.hgaPivot
  p.dish(g, 'rosetta-HGA', origin, axis, 1.1, white)
  p.axis(g, 'HGA-elevation-drive', pivot, Y, 0.12, 0.31, alloy)
  p.axis(g, 'HGA-azimuth-drive', pivot, ros.hgaCross, 0.1, 0.38, foil)
  const hub = off(origin, axis, -0.278)
  p.axis(g, 'HGA-backplane', hub, axis, 0.234, 0.088, carbon)
  for (const s of sides) {
    p.box(g, 'HGA-mast-bracket', [1.114, 0.48 * s, 0.242], [0.148, 0.163, 0.254], alloy)
    p.box(g, 'HGA-upper-clevis', [1.092, 0.48 * s, 1.02], [0.095, 0.112, 0.127], silver)
    p.rod(g, 'HGA-mast', [1.05, s * 0.48, 0.21], off(pivot, Y, s * 0.11), 0.044, alloy)
    p.rod(g, 'HGA-mast-brace', [1.05, s * 0.48, 1.02], off(pivot, Y, s * 0.11), 0.021, silver)
    p.rod(g, 'HGA-moving-strut', off(pivot, Y, s * 0.114), off(hub, Y, s * 0.168), 0.024, alloy)
  }
  p.rod(g, 'HGA-fixed-brace', [1.106, 0.48, 0.242], [1.11, -0.48, 1.02], 0.018, alloy)
  p.rod(g, 'HGA-fixed-brace', [1.106, -0.48, 0.242], [1.11, 0.48, 1.02], 0.018, alloy)
  p.cable(g, 'HGA-side-harness', [[1.087, 0.47, 2.18], [1.105, 0.426, 2.094], [1.115, 0.59, 1.914],
    [1.106, 0.609, 0.973], [1.142, 0.476, 0.267]], 0.017, bronze)
  p.cable(g, 'HGA-feed-line', [[1.048, 0, 0.45], [1.77, 0, 0.21], off(pivot, Z, -0.093),
    off(mid(pivot, hub), Z, -0.084), hub], 0.019, bronze)
  p.box(g, 'MGA-mount', [1.082, 0.47, 2.37], [0.115, 0.22, 0.23], foil)
  p.axis(g, 'medium-gain-horn', [1.23, 0.47, 2.37], X, 0.065, 0.205, alloy, 0.142)
  p.axis(g, 'medium-gain-aperture', [1.337, 0.47, 2.37], X, 0.132, 0.011, black)
  for (const s of sides) {
    const foot: Pt = s > 0 ? [0.884, 0, 2.655] : [-1.03, 0, 0.08]
    p.rod(g, 'LGA-stem', foot, off(foot, Z, s * 0.19), 0.027)
    p.axis(g, 'low-gain-antenna', off(foot, Z, s * 0.214), [0, 0, s], 0.074, 0.113, white, 0.022)
  }
}

function propulsion(p: Probe) {
  const g = p.part('propulsion', [-0.67, -1.1, 0.01])
  const core = p.part('tank', [0.04, 1.04, 0.87])
  for (const s of sides) {
    const z = s < 0 ? 0.714 : 1.92
    p.ball(core, s < 0 ? 'oxidiser-vessel' : 'fuel-vessel', [0, 0, z], 0.625,
      s < 0 ? alloy : bronze, false).scale.z = 0.9
    p.axis(core, 'vessel-band', [0, 0, z], Z, 0.63, 0.038, silver, 0.63, false)
  }
  for (let j = 0; j < 8; j++) {
    const x = 0.681 * Math.cos(j * Math.PI / 4), y = 0.681 * Math.sin(j * Math.PI / 4)
    p.rod(core, 'thrust-structure', [x, y, 0.08], [x, y, 2.53], 0.02, silver, false)
  }
  // 12 A/B pairs, 8 oblique and 4 axial. Positions rounded from RO-DSS-TN-1081 §9.2.
  for (const x of sides) for (const y of sides) {
    for (const h of sides) {
      const z = h > 0 ? 2.14 : -0.047
      p.box(g, 'thruster-base', [x * 1.09, y * 1.005, h > 0 ? z : 0.05], [0.18, 0.15, 0.225], carbon)
      for (const s of sides) p.thruster(g, [x * 1.235, y * 1.145, z + s * 0.038],
        unit([x * 0.47, y * 0.866, h * 0.171]), 'rosetta-10N-oblique')
    }
    p.box(g, 'axial-thruster-base', [1.107 * x, 0.865 * y, 0.026], [0.182, 0.195, 0.156], alloy)
    for (const d of sides) p.thruster(g, [1.16 * x, 0.865 * y + d * 0.038, -0.199], neg(Z), 'rosetta-10N-axial')
  }
}

function lander(p: Probe) {
  // MSS stays with Rosetta. Every part of Philae follows a single tilted local frame.
  const mount = p.part('payload', [-0.1, -0.26, -0.62])
  p.box(mount, 'rosetta-retained-interface', [-1.104, 0, 0.982], [0.103, 0.93, 0.798], alloy)
  p.box(mount, 'rosetta-mount-surface', [-1.168, 0, 0.982], [0.027, 0.856, 0.71], carbon)
  for (const s of sides) {
    p.box(mount, 'MSS-slide-rail', [-1.206, s * 0.301, 0.99], [0.062, 0.041, 0.628], silver)
    for (const k of sides) {
      p.axis(mount, 'MSS-latch', [-1.206, s * 0.31, 0.99 + 0.30 * k], X, 0.062, 0.085, foil)
      p.rod(mount, 'mount-strut', [-1.19, s * 0.36, 0.99 + k * 0.27],
        [-1.052, s * 0.6, 0.99 + k * 0.4], 0.022)
    }
  }
  p.axis(mount, 'separation-contact', [-1.216, 0, 0.986], X, 0.103, 0.059, bronze)
  p.axis(mount, 'separation-bore', [-1.249, 0, 0.986], X, 0.068, 0.012, black)

  const g = p.part('philae', [0.05, -0.83, -1.3])
  // The attitude is from the pre-separation CK. The support clearance is illustrative:
  // the lander SPK and the structural SPK do not define offsets from the same origin.
  g.position.copy(vec([-1.253, 0, 0.666]).multiplyScalar(g.scale.x).applyQuaternion(p.orientation))
  const top = vec(ros.landerTop).normalize()
  const localY = vec(neg(Y))
  g.quaternion.multiply(new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(
    localY.clone().cross(top), localY, top,
  )))
  const footprint = [[0.075, -0.405], [0.538, -0.405], [0.802, -0.208], [0.848, 0],
    [0.802, 0.208], [0.538, 0.405], [0.075, 0.405]]
  const shape = (z: number) => footprint.map(([x, y]): Pt => [x, y, z])
  p.c.loft(g, [shape(-0.04), shape(0)], silver, true).name = 'philae-baseplate'
  p.c.loft(g, [shape(0), shape(0.667)], '#374454', true).name = 'philae-hood'
  for (let i = 0; i + 1 < footprint.length; i++) {
    const [x, y] = footprint[i], [xx, yy] = footprint[i + 1]
    const a = Math.atan2(yy - y, xx - x)
    const center: Pt = [(x + xx) / 2, (y + yy) / 2, 0.315]
    const normal: Pt = [Math.sin(a), -Math.cos(a), 0]
    const width = Math.hypot(x - xx, y - yy) - 0.027
    const sheet = p.tiles(g, 'philae-solar-face', off(center, normal, 0.004), width, 0.516, i === 0 || i === 5 ? 6 : 3, 7, 0.96, 0.95, blue)
    sheet.rotation.order = 'ZXY'
    sheet.rotation.set(Math.PI / 2, 0, a)
    p.rod(g, 'philae-edge', [xx, yy, 0], [xx, yy, 0.667], 0.009, silver)
    p.rod(g, 'philae-top-rail', [x, y, 0.667], [xx, yy, 0.667], 0.009, silver)
  }
  p.tiles(g, 'philae-top-solar-face', [0.309, 0, 0.669], 0.441, 0.708, 6, 7, 0.95, 0.96, blue)
  for (const { center, normal } of ros.civa) {
    p.axis(g, 'CIVA-P-head', center, normal, 0.039, 0.063, carbon)
    p.axis(g, 'CIVA-P-port', off(center, normal, 0.034), normal, 0.025, 0.008, lens)
  }
  p.axis(g, 'philae-top-port', [0.644, 0, 0.676], Z, 0.087, 0.042, carbon)
  p.ring(g, 'top-port-ring', [0.644, 0, 0.701], Z, 0.078, 0.008, silver)
  for (const s of sides) {
    p.box(g, 'philae-carrier-contact', [0.038, 0.3 * s, 0.342], [0.078, 0.073, 0.428], alloy)
    p.box(g, 'philae-blanket-seam', [0.44, s * 0.409, 0.284], [0.041, 0.012, 0.56], bronze)
    p.rod(g, 'folded-probe', [0.09, s * 0.429, 0.034], [0.52, s * 0.429, 0.034], 0.016, silver)
  }
  p.axis(g, 'landing-gear-hub', [0.408, 0, -0.105], Z, 0.109, 0.113, carbon)
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3
    const foot: Pt = [0.408 + Math.cos(a) * 0.348, Math.sin(a) * 0.348, -0.12]
    p.rod(g, 'philae-stowed-leg', [0.408, 0, -0.148], foot, 0.021, alloy)
    p.rod(g, 'folded-brace', [0.408, 0, -0.058], foot, 0.011, silver)
    p.axis(g, 'philae-stowed-foot', off(foot, Z, -0.026), Z, 0.064, 0.026, silver, 0.044)
    p.rod(g, 'foot-ice-screw', off(foot, Z, -0.06), off(foot, Z, 0.035), 0.008, bronze)
  }
}

function plasma(p: Probe) {
  const g = p.part('rpc-lap', [1.09, 0.92, -0.34])
  const m = p.part('rpc-mag', [0.5, -1.26, -0.44])
  for (const [part, hinge, tip, label] of [
    [g, ros.boom1, ros.lap1, 'LAP1'], [m, ros.boom2, ros.lap2, 'LAP2'],
  ] as const) {
    const axis = vec(tip).sub(vec(hinge)).normalize().toArray()
    const pole = off(tip, axis, -0.15)
    p.box(part, 'RPC-bracket', mid([-1.044, hinge[1], hinge[2]], hinge), [0.191, 0.134, 0.136], alloy)
    p.axis(part, 'RPC-hinge', hinge, X, 0.085, 0.128, bronze)
    p.rod(part, 'RPC-boom', hinge, pole, 0.033, '#555e67')
    p.rod(part, 'LAP-stub', pole, tip, 0.008, silver)
    p.ball(part, label, tip, 0.025, foil)
    for (const u of [0.08, 0.29, 0.53, 0.74, 0.96]) p.axis(part, 'boom-band', mid(hinge, pole, u), axis, 0.038, 0.041, silver)
  }
  for (const [k, sensor] of ros.mip.entries()) {
    p.rod(g, 'MIP-stem', [ros.boom1[0], sensor[1], sensor[2]], sensor, 0.011, bronze)
    p.axis(g, ['MIP-R1', 'MIP-T1', 'MIP-T2', 'MIP-R2'][k], sensor, X, 0.014, 0.135, silver)
  }
  for (const [name, sensor] of [['MAG-inboard', ros.magIn], ['MAG-outboard', ros.magOut]] as const) {
    p.box(m, name, sensor, [0.093, 0.085, 0.091], foil)
  }
}

function remoteSensing(p: Probe) {
  const g = p.part('instruments', [-0.49, 0.39, -1.35])
  const [nac, wac] = ros.opticalPupils
  // Entrance pupils fix the transverse lines, not the lengths of the optical barrels.
  const n: Pt = [nac[0], nac[1], 2.04]
  p.box(g, 'osiris-nac-housing', n, [0.365, 0.402, 0.399], carbon)
  p.axis(g, 'NAC-primary-tube', off(n, Z, 0.318), Z, 0.151, 0.31, bronze)
  p.axis(g, 'NAC-entrance', off(n, Z, 0.48), Z, 0.118, 0.018, lens)
  p.profile(g, 'osiris-nac-baffle', off(n, Z, 0.457), Z,
    [[0.154, 0], [0.147, 0.245], [0.134, 0.245], [0.134, 0.012]], black)
  for (const dz of [0.468, 0.699]) p.ring(g, 'NAC-barrel-collar', off(n, Z, dz), Z, 0.149, 0.011, bronze)
  p.box(g, 'NAC-thermal-path', off(n, X, -0.19), [0.025, 0.33, 0.35], silver)
  p.axis(g, 'NAC-open-door', off(off(n, Z, 0.815), Y, 0.171), Y, 0.152, 0.011, alloy)

  const w: Pt = [wac[0], wac[1], 2.121]
  p.box(g, 'osiris-wac-housing', w, [0.267, 0.29, 0.49], '#4b5462')
  p.box(g, 'WAC-entrance', off(w, Z, 0.25), [0.16, 0.19, 0.012], lens)
  for (const s of sides) {
    p.box(g, s > 0 ? 'osiris-wac-baffle' : 'WAC-baffle-wall', off(off(w, Z, 0.418), X, s * 0.126),
      [0.01, 0.27, 0.346], silver)
    p.box(g, 'WAC-baffle-wall', off(off(w, Z, 0.418), Y, s * 0.132), [0.244, 0.01, 0.346], alloy)
  }
  for (let j = 0; j < 17; j++) {
    const shape = new T.Shape()
    const a = 0.079 + 0.002 * j
    shape.moveTo(-0.122, -0.128).lineTo(0.122, -0.128).lineTo(0.122, 0.128).lineTo(-0.122, 0.128).closePath()
    const cut = new T.Path()
    cut.moveTo(-a, -a).lineTo(-a, a).lineTo(a, a).lineTo(a, -a).closePath()
    shape.holes.push(cut)
    p.mesh(g, 'WAC-vane', new T.ShapeGeometry(shape), off(w, Z, 0.266 + j * 0.0194), black)
  }
  p.box(g, 'WAC-open-door', off(off(w, Z, 0.715), Y, -0.133), [0.24, 0.014, 0.254], bronze)

  const deck = p.part('remote', [-0.47, 1.2, -0.1])
  p.box(deck, 'VIRTIS-assembly', [-1.254, -0.62, 2.302], [0.393, 0.51, 0.56], carbon)
  p.box(deck, 'VIRTIS-radiator', [-1.46, -0.62, 2.325], [0.02, 0.454, 0.412], alloy)
  p.tiles(deck, 'VIRTIS-fins', [-1.475, -0.62, 2.325], 0.392, 0.436, 13, 1, 0.77, 0.95, silver).rotation.y = -Math.PI / 2
  for (const y of [-0.705, -0.518]) {
    p.axis(deck, 'VIRTIS-port', [-1.297, y, 2.63], Z, 0.078, 0.099, bronze)
    p.axis(deck, 'VIRTIS-field', [-1.297, y, 2.68], Z, 0.057, 0.016, black)
  }
  p.box(deck, 'MIRO-receiver', [-0.405, 0.754, 2.733], [0.319, 0.351, 0.154], bronze)
  const miro: Pt = [-0.405, 0.746, 2.878]
  p.profile(deck, 'MIRO-mirror', miro, Z,
    Array.from({ length: 11 }, (_, i) => [0.015 * i, 0.00055 * i * i]), silver)
  for (const s of sides) p.rod(deck, 'MIRO-feed-strut', [-0.54, 0.746 + s * 0.091, 2.9], [-0.525, 0.746, 3.04], 0.007)
  p.axis(deck, 'MIRO-offset-secondary', [-0.525, 0.746, 3.04], Z, 0.037, 0.016, bronze)
  p.box(deck, 'ALICE-aperture', [-0.855, 0.765, 2.725], [0.215, 0.235, 0.14], alloy)
  p.box(deck, 'ALICE-slit', [-0.855, 0.765, 2.797], [0.149, 0.029, 0.008], black)
  p.axis(deck, 'RPC-ICA', [0.647, 1.038, 2.734], Z, 0.174, 0.236, alloy)
  p.axis(deck, 'ICA-collar', [0.647, 1.038, 2.767], Z, 0.179, 0.064, carbon)
  p.axis(deck, 'ICA-top', [0.647, 1.038, 2.855], Z, 0.143, 0.012, foil)
  p.box(deck, 'RPC-IES', [0.967, 0.891, 2.753], [0.226, 0.256, 0.198], carbon)
  p.axis(deck, 'IES-entrance', [0.967, 0.891, 2.872], Z, 0.084, 0.044, alloy)
  for (const [x, y, w, d, h, name] of [
    [0.716, 0.431, 0.354, 0.393, 0.226, 'MIDAS'],
    [0.681, -0.296, 0.381, 0.423, 0.203, 'COSIMA'],
    [-0.49, -0.482, 0.348, 0.364, 0.141, 'GIADA'],
    [0.72, -0.763, 0.334, 0.305, 0.308, 'ROSINA'],
  ] as const) {
    p.box(deck, name + '-enclosure', [x, y, 2.655 + h / 2], [w, d, h], name === 'GIADA' ? alloy : carbon)
    p.box(deck, name + '-cover', [x, y, 2.661 + h], [w * 0.88, d * 0.88, 0.014], bronze)
    p.box(deck, name + '-window', [x, y, 2.671 + h], [w * 0.65, d * 0.68, 0.01], black)
  }
}
