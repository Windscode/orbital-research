import * as T from 'three'
import type { ModelBuilderContext } from './modelTypes'
import { type Pt, X, Y, Z, off, mid, neg, unit, silver, carbon, alloy,
  black, foil, bronze, white } from './esaProbeParts'
import { OuterProbe, insulation, radial, sides, tau } from './outerProbeParts'

/** Galileo, after the HGA motor cycling attempt, before probe release in July 1995.
 * Display axes (+X, +Y, +Z) are (+Y, -Z, -X) of the spinning section.
 * Stator clock angle and RTG boom trim are illustrative. */
export function buildGalileo(c: ModelBuilderContext) {
  const p = new OuterProbe(c)
  rotor(p)
  antenna(p)
  power(p)
  controls(p)
  science(p)
  waves(p)
  stator(p)
  probe(p)
}

function rotor(p: OuterProbe) {
  const g = p.part('body', [-.81, .59, -.57])
  for (const y of [.092, .532]) {
    p.axis(g, 'rotor-deck', [0, y, 0], Y, .866, .041, carbon, .866, true, 12)
    p.ring(g, 'rotor-flange', [0, y, 0], Y, .832, .036, alloy)
  }
  for (let i = 0; i < 12; i++) {
    const a = i * tau / 12, v = radial(a)
    const center = off([0, .312, 0], v, .788)
    p.tangent(g, 'rotor-bay', center, a, [.126, .413, .426], insulation)
    p.tangent(g, 'bay-end', off(center, v, .072), a, [.026, .376, .392], i % 2 ? carbon : '#40454d')
    const edge = radial(a + Math.PI / 12)
    p.rod(g, 'rotor-binding', off([0, .099, 0], edge, .868), off([0, .529, 0], edge, .868), .012, silver)
    if (i % 3 === 1) {
      p.tiles(g, 'rotor-louvres', off(center, v, .086), .358, .312, 9, 1, .81, 1, alloy).rotation.y = Math.PI / 2 - a
    }
    p.tangent(g, 'command-electronics', off(center, v, -.229), a, [.271, .322, .196], bronze, false)
  }
  p.axis(g, 'star-scanner', [-.946, .309, .182], neg(X), .082, .236, bronze, .136)
  p.axis(g, 'stellar-port', [-1.067, .309, .182], neg(X), .121, .019, black)
  p.box(g, 'EUV', [-.669, .429, -.628], [.271, .139, .219], alloy)
  p.box(g, 'EUV-port', [-.776, .431, -.739], [.051, .051, .033], black)
  // Main shade over the rotor. The angular width and cloth gores are schematic.
  p.profile(g, 'lower-sunshield', [0, .571, 0], Y,
    [[.19, 0], [.63, .027], [1.09, .105], [1.38, .199]], '#d4cbb5', 24)
  p.ring(g, 'sunshield-border', [0, .77, 0], Y, 1.382, .021, alloy)
  for (let j = 0; j < 12; j++) {
    const d = radial(j * tau / 12)
    p.cable(g, 'shade-gore', [off([0, .581, 0], d, .25), off([0, .611, 0], d, .649),
      off([0, .689, 0], d, 1.105), off([0, .771, 0], d, 1.385)], .008, bronze)
    p.rod(g, 'sunshield-strut', off([0, .406, 0], d, .844), off([0, .757, 0], d, 1.374), .011, alloy)
  }
}

function antenna(p: OuterProbe) {
  const g = p.part('antenna', [-.93, 1.197, .224])
  const low = p.part('lga', [-.234, 1.385, -.6])
  p.axis(g, 'HGA-drive-hub', [0, .663, 0], Y, .292, .294, alloy)
  p.axis(g, 'HGA-drive-shaft', [0, .992, 0], Y, .126, .683, carbon)
  p.axis(g, 'HGA-mast', [0, 2.009, 0], Y, .082, 1.682, alloy, .047)
  p.axis(g, 'HGA-carriage', [0, 1.222, 0], Y, .145, .124, bronze)
  p.ring(g, 'rib-flange', [0, .797, 0], Y, .291, .027, silver)
  // JPL's 1995 arrival press kit p. 23 records 9–11 stowed and #2 at 43°
  // after hammering. Interpolate the rest for illustration, not telemetry.
  const spread = (i: number) => {
    const u = i >= 9 && i <= 11 ? 0 : i > 2 && i < 9 ? (9 - i) / 7 : ((i + 7) % 18) / 9
    return T.MathUtils.degToRad(43) * (1 - Math.cos(u * Math.PI)) / 2
  }
  // Rotate a slightly bowed rib around its own hinge. Define the angle on
  // the pivot-tip chord so the bowed stowed rib has zero radial displacement.
  const at = (i: number, t: number) => {
    const beta = Math.PI / 2 - Math.atan2(.522, 2.097) - spread(i)
    const a = (i - 2) * tau / 18 + 2.688
    const s = 2.097 * t, h = .522 * t * t
    const r = .303 + s * Math.cos(beta) - h * Math.sin(beta)
    return off([0, .791 + s * Math.sin(beta) + h * Math.cos(beta), 0], radial(a), r)
  }
  const mesh: [Pt, Pt][] = []
  for (let i = 1; i <= 18; i++) {
    const a = (i - 2) * tau / 18 + 2.688
    const label = 'HGA-rib-' + i
    const stuck = i >= 9 && i <= 11
    p.axis(g, 'rib-hinge', at(i, 0), radial(a + Math.PI / 2), .026, .08, carbon)
    p.cable(g, label, Array.from({ length: 8 }, (_, k) => at(i, k / 7)), stuck ? .023 : .016,
      stuck ? '#ab6a3c' : i === 2 ? '#ffdf8c' : silver)
    p.rod(g, 'HGA-pushrod', off([0, 1.212, 0], radial(a), .132), at(i, .084), .011, bronze)
    for (const s of [.31, .607, .849, .986]) p.ball(g, 'rib-eye', at(i, s), .023, bronze)
    const other = i === 18 ? 1 : i + 1
    const knit = (t: number) => off(mid(at(i, t), at(other, t)), radial(a + Math.PI / 18), -.036 * t)
    for (let j = 1; j <= 15; j++) {
      const t = j / 15
      mesh.push([at(i, t), knit(t)], [knit(t), at(other, t)], [knit((j - 1) / 15), knit(t)])
    }
  }
  p.spars(g, 'HGA-folded-mesh', mesh, .0036, '#ceb477')
  p.axis(g, 'S-X-feed', [0, 2.427, 0], neg(Y), .085, .43, bronze, .133)
  p.axis(g, 'feed-opening', [0, 2.201, 0], neg(Y), .121, .017, black)
  // LGA-2 was folded back against the rotor after the inner-system encounters.
  p.axis(low, 'LGA-1-support', [0, 2.814, 0], Y, .065, .201, white)
  p.axis(low, 'tip-sunshade', [0, 2.87, 0], Y, .202, .024, silver, .226)
  p.axis(low, 'LGA-1', [0, 2.947, 0], Y, .071, .106, white, .062)
  p.box(low, 'LGA-2-stow-bracket', [-.849, .208, -.311], [.135, .199, .168], alloy)
  p.rod(low, 'LGA-2-stowed-arm', [-.921, .183, -.309], [-.962, .173, .417], .022, alloy)
  p.axis(low, 'LGA-2-stowed', [-.962, .16, .437], neg(Y), .078, .126, white, .063)
}

function power(p: OuterProbe) {
  const g = p.part('service', [-.317, .14, 1.32])
  // Draw in arm coordinates, then place the pair along opposite sides of ±Xsc.
  g.quaternion.setFromAxisAngle(new T.Vector3(0, 1, 0), -Math.PI / 2)
  for (const s of sides) {
    p.axis(g, 'GPHS-drive', [s * .91, .231, 0], Z, .111, .288, bronze)
    p.truss(g, 'GPHS-boom', [s * .91, .231, 0], [s * 3.22, .231, 0], .171, 7, alloy, silver)
    p.rod(g, 'trim-actuator', [s * .867, .09, -.188], [s * 1.47, .229, -.116], .035, silver)
    p.axis(g, 'GPHS-interface', [s * 3.226, .231, 0], X, .209, .077, bronze)
    p.powerUnit(g, 'GPHS', s * 3.826, .231, 0)
    p.cable(g, 'RTG-loom', [[.82 * s, .312, .146], [1.064 * s, .27, .141],
      [2.82 * s, .268, .137], [3.196 * s, .242, .125]], .011, bronze)
    const offset = 4.396 * s
    p.axis(g, 'RTG-end', [offset, .231, 0], X, .195, .018, alloy)
    p.c.loft(g, [
      [[offset, .398, -.21], [offset, .396, .21], [offset, .026, .21], [offset, .026, -.21]],
      [[offset + .018 * s, .401, -.216], [offset + .018 * s, .401, .216],
        [offset + .018 * s, .019, .216], [offset + .018 * s, .019, -.216]],
    ], '#c4bca7', true).name = 'RTG-shield'
  }
}

function controls(p: OuterProbe) {
  const g = p.part('propulsion', [-1.227, -.832, -.373])
  const t = p.part('tank', [.871, -.581, -.967])
  const e = p.part('engine', [0, -1.14, .012])
  for (const y of [.064, -.682]) {
    p.ring(g, 'RPM-ring', [0, y, 0], Y, .803, .04, alloy)
    for (const s of sides) p.rod(g, 'RPM-stay', [.77 * s, y, 0], [.162 * s, y, 0], .029, alloy)
  }
  for (let k = 0; k < 4; k++) {
    const u = radial(k * Math.PI / 2 + Math.PI / 4)
    const center = off([0, -.312, 0], u, .514)
    const fuel = k % 2 === 0
    p.ball(t, fuel ? 'fuel-tank' : 'oxidizer-tank', center, .354, fuel ? '#a18059' : '#85949f')
    p.ring(t, 'tank-retainer', center, Y, .355, .013, silver)
    p.rod(t, 'RPM-line', off(center, Y, -.316), off([0, -.66, 0], u, .106), .018, bronze)
    const v = radial(k * Math.PI / 2)
    p.rod(g, 'RPM-frame', off([0, .065, 0], v, .801), off([0, -.674, 0], v, .801), .023, silver)
  }
  for (const s of sides) {
    p.ball(t, 'pressurant-bottle', [0, -.309, s * .762], .16, silver)
    p.axis(t, 'pressurant-valve', [0, -.119, s * .762], Y, .061, .087, bronze)
    p.truss(g, 'RPM-cantilever', [s * .816, -.302, 0], [s * 1.877, -.302, 0], .129, 3)
    p.box(g, 'RPM-six-jet-pod', [s * 1.936, -.314, 0], [.214, .235, .393], carbon)
    for (const z of sides) {
      p.thruster(g, [1.926 * s, -.584, z * .13], neg(Y), 'RPM-10N-backup')
      for (const h of sides) p.thruster(g, [1.935 * s, -.304 + h * .061, z * .342],
        unit([s * .142, h * .216, z]), 'RPM-10N-side')
    }
  }
  // Central 400 N bell is behind the probe. The probe blocked engine firing.
  p.axis(e, 'RPM-thrust-chamber', [0, -.576, 0], Y, .11, .46, bronze)
  p.profile(e, 'RPM-400N', [0, -.797, 0], neg(Y), [
    [.074, 0], [.043, .071], [.092, .173], [.151, .271], [.213, .338], [.246, .409],
  ], '#5e6269')
  p.ring(e, 'RPM-nozzle-rim', [0, -1.206, 0], Y, .246, .012, silver)
  for (const x of sides) for (const z of sides) {
    p.rod(e, 'RPM-engine-stay', [x * .268, -.688, z * .296], [.073 * x, -.793, .065 * z], .021, alloy)
  }
}

function science(p: OuterProbe) {
  const g = p.part('particles', [.67, .763, -.87])
  p.axis(g, 'science-fulcrum', [.912, .287, 0], Z, .141, .29, bronze)
  p.truss(g, 'fields-boom', [.924, .287, 0], [3, .287, 0], .193, 6, alloy, silver)
  p.box(g, 'PLS-body', [1.38, .253, .207], [.337, .225, .273], insulation)
  p.axis(g, 'PLS', [1.424, .268, .379], Z, .123, .196, bronze, .142)
  p.axis(g, 'PLS-aperture', [1.424, .268, .481], Z, .113, .012, black)
  p.box(g, 'HIC', [1.579, .267, -.262], [.374, .209, .297], carbon)
  for (const i of sides) p.axis(g, 'HIC-port', [1.573 + i * .074, .262, -.436], neg(Z), .051, .076, alloy)
  p.axis(g, 'dust-detector', [2.631, .22, .293], Z, .117, .382, carbon, .209)
  p.axis(g, 'DDS-aperture', [2.631, .22, .485], Z, .199, .009, black)
  p.ring(g, 'DDS-rim', [2.631, .22, .489], Z, .201, .011, alloy)
  p.box(g, 'EPD', [1.983, .481, .015], [.368, .21, .256], carbon)
  p.axis(g, 'EPD-wheel', [1.99, .627, .015], Y, .127, .128, bronze)
  p.axis(g, 'EPD-telescope', [1.995, .687, .015], X, .072, .239, alloy)
  p.axis(g, 'magnetometer-base', [2.882, .287, 0], X, .191, .22, carbon)

  const m = p.part('mag', [1.27, .545, -.083])
  p.truss(m, 'MAG', [3, .287, 0], [11.03, .287, 0], .14, 29, alloy, '#bec4c7', true)
  // The instrument paper gives radial distances from the spin axis.
  for (const [name, x] of [['inboard', 6.87], ['outboard', 11.03]] as const) {
    p.axis(m, 'MAG-' + name, [x, .287, 0], X, .0405, .16, bronze)
    p.ring(m, 'MAG-station', [x, .287, 0], X, .14, .015, carbon)
    for (let i = 0; i < 3; i++) {
      const a = tau * i / 3
      p.rod(m, 'MAG-spoke', [x, .287, 0], [x, .287 + Math.cos(a) * .144, Math.sin(a) * .144], .012, alloy)
    }
  }
}

function waves(p: OuterProbe) {
  const g = p.part('pws', [.85, -.59, .968])
  const origin: Pt = [10.6, .287, 0]
  p.box(g, 'dipole-preamplifier', origin, [.182, .089, .239], carbon)
  for (const s of sides) {
    const v = off(origin, Z, s * 1.5), tip = off(origin, Z, s * 3.3)
    p.rod(g, 'PWS-inner', origin, v, .025, silver)
    p.axis(g, 'PWS-hinge', v, Y, .046, .062, bronze)
    p.rod(g, 'PWS-outer', v, tip, .018, silver)
  }
  const coils = p.part('coils', [.394, 1.071, .844])
  // Both coils lie in the plane perpendicular to the spin axis. The LF
  // coil is parallel to the electric dipole, the HF coil perpendicular.
  p.box(coils, 'PWS-coil-preamp', [.074, 2.697, .056], [.074, .088, .135], alloy)
  p.box(coils, 'coil-bracket', [.102, 2.708, .098], [.081, .098, .086], bronze)
  p.axis(coils, 'PWS-LF-coil', [.115, 2.718, 0], Z, .019, .255, carbon)
  p.axis(coils, 'PWS-HF-coil', [0, 2.675, .119], X, .019, .275, carbon)
}

function stator(p: OuterProbe) {
  const s = p.part('stator', [-.567, -.76, .624])
  p.ring(s, 'spin-bearing', [0, -.733, 0], Y, .587, .067, bronze)
  p.ring(s, 'stator-ring', [0, -.814, 0], Y, .578, .042, alloy)
  for (let i = 0; i < 12; i++) {
    const a = i * tau / 12
    p.tangent(s, 'stator-cover', off([0, -1.018, 0], radial(a), .554), a, [.142, .34, .258],
      i % 2 ? alloy : carbon)
    p.rod(s, 'probe-support', off([0, -1.148, 0], radial(a), .496),
      off([0, -1.376, 0], radial(a + .125), .407), .021, alloy)
  }
  p.ring(s, 'probe-separation-ring', [0, -1.365, 0], Y, .411, .033, silver)
  for (const k of sides) {
    p.rod(s, 'relay-truss', [-.549, -.971, .251 * k], [-1.162, -1.184, .132 * k], .034, alloy)
    p.rod(s, 'relay-support', [-.46, -1.175, .219 * k], [-1.176, -1.263, .063 * k], .021, bronze)
    p.rod(s, 'scan-arm', [.535, -.948, k * .177], [1.081, -.975, k * .124], .044, silver)
  }
  const r = p.part('rra', [-1.211, -.647, .212])
  // A single 1.1 m receiving aperture with two feeds for the probe link.
  p.profile(r, 'RRA', [-1.357, -1.412, 0], neg(Y),
    Array.from({length: 11}, (_, i) => [.055 * i, .00136 * (i * i - 100)]), white)
  p.ring(r, 'RRA-edge', [-1.357, -1.412, 0], Y, .55, .012, alloy)
  p.axis(r, 'RRA-base', [-1.357, -1.231, 0], Y, .161, .097, bronze)
  p.axis(r, 'RRA-azimuth', [-1.282, -1.214, 0], Y, .132, .169, alloy)
  for (const z of sides) {
    p.axis(r, 'relay-feed', [-1.357, -1.639, z * .062], Y, .036, .113, bronze, .047)
    for (const x of sides) p.rod(r, 'RRA-support', [-1.357 + x * .318, -1.367, z * .306],
      [-1.357, -1.677, z * .062], .009, alloy)
  }

  const g = p.part('instruments', [1.256, -.834, .321])
  p.gimbal(g, 'remote-scan', [1.146, -.974, 0])
  p.box(g, 'scan-platform', [1.157, -1.306, -.008], [.731, .194, .498], insulation)
  for (const [name, x, y, z, radius, length, color] of [
    ['SSI', 1.029, -1.497, -.365, .121, .847, carbon],
    ['NIMS', 1.354, -1.572, -.27, .172, .498, alloy],
    ['PPR', .988, -1.731, -.152, .072, .441, bronze],
    ['UVS', 1.183, -1.77, -.176, .061, .458, black],
  ] as const) {
    p.telescope(g, name, [x, y, z], Z, radius, length, color)
    p.box(g, name + '-case', [x, y, z - .073], [radius * 1.95, radius * 2, .151], carbon)
  }
  p.box(g, 'scan-cold-plate', [1.118, -1.52, -.47], [.42, .487, .038], alloy)
  p.cable(g, 'scan-harness', [[1.143, -.963, .133], [1.327, -1.113, .216],
    [1.271, -1.281, .318], [1.457, -1.334, .239], [1.43, -1.462, .119]], .018, bronze)
}

function probe(p: OuterProbe) {
  const g = p.part('payload', [.129, -1.53, -.48])
  // The NASA end-of-mission kit specifies 1.27 m across by .91 m overall.
  p.profile(g, 'aft-cover', [0, -1.39, 0], neg(Y), [
    [0, 0], [.424, 0], [.566, .243], [.63, .299], [.635, .333],
  ], '#caad83')
  p.profile(g, 'entry-aeroshell', [0, -2.3, 0], Y, [
    [0, 0], [.064, .007], [.131, .029], [.171, .055], [.574, .446],
    [.62, .494], [.634, .519], [.635, .577],
  ], '#754d3f', 48)
  for (const y of [-1.717, -1.769]) p.ring(g, 'probe-seam', [0, y, 0], Y, .626, .009, silver)
  p.axis(g, 'descent-module', [0, -1.815, 0], Y, .322, .498, alloy, .376, false)
  p.axis(g, 'parachute-container', [0, -1.474, 0], Y, .21, .159, bronze, .21, false)
  p.axis(g, 'ASI-deck', [0, -1.838, 0], Y, .351, .017, silver, .351, false)
}
