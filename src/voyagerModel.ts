import * as T from 'three'
import type { ModelBuilderContext } from './modelTypes'
import { type Pt, X, Y, Z, vec, off, mid, neg, unit, silver, carbon, alloy,
  black, foil, bronze, white } from './esaProbeParts'
import { OuterProbe, insulation, radial, sides, tau } from './outerProbeParts'

/** Voyager 1. Outer-planet hardware, with a representative scan-platform pose.
 * Display +Y is the Earth-link direction (-Z in VG1_SC_BUS).
 * Physical references and approximations in docs/OUTER_PROBES_V26.md. */
export function buildVoyager(c: ModelBuilderContext) {
  const p = new OuterProbe(c)
  electronics(p)
  communication(p)
  service(p)
  fields(p)
  science(p)
  scan(p)
}

function electronics(p: OuterProbe) {
  const g = p.part('body', [0, .2, -.7])
  const av = p.part('avionics', [.1, -.8, 1.1])
  const scale = .9 * Math.cos(Math.PI / 10)
  // Decagonal equipment shelters around a central tank.
  for (let i = 0; i < 10; i++) {
    const a = i * tau / 10, u = radial(a)
    const at = (r: number, y = 0) => off([0, y, 0], u, r)
    p.tangent(g, 'electronics-bay-skin', at(scale - .012), a, [.024, .6, .547], insulation)
    const edge = radial(a + Math.PI / 10)
    p.rod(g, 'bay-post', off([0, -.3, 0], edge, .895), off([0, .3, 0], edge, .895), .013, alloy)
    for (const y of sides) p.tangent(g, 'bay-band', at(scale, y * .297), a, [.023, .017, .548], carbon)
    if ([0, 4, 5, 6, 9].includes(i)) {
      p.tangent(g, 'micrometeoroid-shield', at(scale + .017), a, [.023, .54, .503], '#373b42')
    }
    if ([3, 7].includes(i)) {
      p.tangent(g, 'louvre-plate', at(scale + .028), a, [.04, .377, .475], alloy)
      p.tiles(g, 'louvre-blades', at(scale + .051), .45, .348, 12, 1, .81, 1, white).rotation.y = Math.PI / 2 - a
    }
    p.tangent(av, 'equipment-bay', at(.644), a, [.376, .376, .373], i % 2 ? alloy : bronze, false)
    p.tangent(av, 'equipment-plate', at(.646, -.201), a, [.365, .025, .373], black, false)
    p.tangent(av, 'data-connector', at(.622, -.221), a, [.187, .018, .089], silver, false)
    const v = radial(a + tau / 10)
    p.cable(av, 'electrical-harness', [at(.62, -.216), at(.68, -.217), off([0, -.218, 0], v, .69),
      off([0, -.22, 0], v, .62)], .011, bronze)
  }
  for (const s of sides) {
    p.axis(g, 'deck', [0, s * .295, 0], Y, .895, .014, carbon, .895, true, 10)
    p.ring(g, 'deck-flange', [0, s * .311, 0], Y, .417, .019, alloy)
  }
  for (const s of sides) {
    p.box(av, 'Canopus-baffle-mount', [s * .27, -.324, -.59], [.223, .135, .213], insulation)
    p.axis(av, 'Canopus-star-tracker', [s * .27, -.407, -.624], [0, -.66, -.75], .081, .15, alloy, .123)
    p.axis(av, 'star-tracker-entrance', [s * .27, -.458, -.681], [0, -.66, -.75], .106, .014, black)
    p.rod(g, 'calibration-bracket', [.434, -.206, s * .424], [.483, -.684, s * .37], .023, alloy)
    p.rod(g, 'calibration-diagonal', [.766, -.196, s * .172], [.482, -.665, s * .371], .016, silver)
  }
  p.box(g, 'shunt-radiator', [.477, -.674, 0], [.044, .326, .774], carbon)
  p.tiles(g, 'calibration-target', [.5, -.674, 0], .748, .312, 4, 2, .98, .96, white).rotation.y = Math.PI / 2

  const axis = radial(4 * Math.PI / 10)
  const record = p.part('record', [.28, -.18, .66])
  const cover = p.part('record-cover', axis)
  const mount = (n: number) => off([0, 0, 0], axis, scale + n)
  p.axis(record, 'record-holder', mount(.024), axis, .176, .051, alloy)
  p.axis(record, 'golden-record', mount(.053), axis, .1524, .005, '#e7ab3a', .1524, true, 48)
  p.axis(record, 'record-hub', mount(.056), axis, .018, .002, bronze)
  p.axis(cover, 'protective-cover', mount(.063), axis, .164, .011, '#cebf90', .164, true, 48)
  p.ring(cover, 'cover-rim', mount(.069), axis, .164, .005, silver)
  p.axis(cover, 'cover-fastener', mount(.072), axis, .017, .017, silver)

  const rc = p.part('propulsion', [-.1, -1.15, -.82])
  p.ball(rc, 'central-propellant-tank', [0, 0, 0], .352, alloy, false)
  p.ring(rc, 'tank-equator', [0, 0, 0], Y, .351, .015, bronze)
  for (const x of sides) for (const z of sides) {
    const k: Pt = [.609 * x, -.157, .636 * z]
    p.box(rc, 'thruster-pod', k, [.165, .151, .17], insulation)
    for (const s of sides) {
      p.thruster(rc, [.626 * x + .036 * s, -.34, z * .694], unit([x * .18, -1, z * .19]), 'Voyager-axial-jet')
      p.thruster(rc, [.722 * x, -.157 + .041 * s, .782 * z], unit([x * .66, .13 * s, z]), 'Voyager-oblique-jet')
    }
  }
}

function communication(p: OuterProbe) {
  const g = p.part('antenna', [0, 1.28, -.1])
  // JPL DESCANSO 4, §3.4. Axial order: X feed, frequency-selective
  // subreflector, S feed, LGA. Main reflector 3.66 m, rounded to 3.7 m in FAQ.
  const r = 1.83, base = .801, depth = .559
  const surface = (f: number, a: number, dy = 0) => off([0, base + depth * f * f + dy, 0], radial(a), f * r)
  p.profile(g, 'Voyager-HGA', [0, base, 0], Y,
    Array.from({ length: 21 }, (_, i) => [r * i / 20, depth * (i / 20) ** 2]), white, 64)
  p.ring(g, 'HGA-edge', [0, base + depth, 0], Y, r, .022, silver)
  p.axis(g, 'HGA-base', [0, base - .082, 0], Y, .551, .159, '#9f8156')
  p.ring(g, 'HGA-backplane', [0, .818, 0], Y, .626, .037, alloy)
  for (let j = 0; j < 24; j++) {
    const a = tau * j / 24
    const shell = Array.from({ length: 6 }, (_, i) => surface(.32 + .134 * i, a, -.012))
    p.cable(g, 'dish-stiffener', shell, .011, silver)
    if (j % 3 === 0) {
      const mount = off([0, .243, 0], radial(a), .779)
      for (const s of sides) p.rod(g, 'dish-truss', mount, surface(.336, a + s * .31, -.013), .022, carbon)
    }
  }
  p.axis(g, 'X-feed-base', [0, .912, 0], Y, .189, .219, alloy)
  p.axis(g, 'X-feed', [0, 1.162, 0], Y, .123, .396, bronze, .159)
  p.axis(g, 'X-feed-aperture', [0, 1.362, 0], Y, .14, .012, black)
  p.profile(g, 'FSS-subreflector', [0, 1.701, 0], Y,
    [[0, 0], [.056, .006], [.133, .029], [.221, .071], [.273, .115]], white)
  p.ring(g, 'FSS-lip', [0, 1.816, 0], Y, .273, .013, '#95523b')
  p.axis(g, 'S-feed', [0, 1.918, 0], Y, .093, .247, foil, .061)
  p.axis(g, 'Voyager-LGA', [0, 2.079, 0], Y, .086, .123, silver, .067)
  for (let i = 0; i < 3; i++) {
    const a = tau * i / 3
    const hub = off([0, 1.802, 0], radial(a), .253)
    for (const s of sides) p.rod(g, 'feed-support', surface(.641, a + s * .279), hub, .017, white)
    p.rod(g, 'feed-tie', hub, [0, 1.871, 0], .009, alloy)
  }
  p.cable(g, 'S-feed-cable', [surface(.992, .279), surface(.638, .279, .02), [.254, 1.815, 0],
    [.126, 1.847, 0], [.062, 2.052, 0]], .009, bronze)
  for (const s of sides) {
    p.axis(g, 'sun-sensor', [s * .947, .924, -.136], Y, .066, .135, bronze)
    p.rod(g, 'sun-sensor-brace', [s * .947, .924, -.136], [s * .49, .726, 0], .016)
  }
}

function service(p: OuterProbe) {
  const g = p.part('service', [-1.47, .15, .61])
  const y = -.016
  p.axis(g, 'RTG-fold-joint', [-.868, y, 0], Z, .135, .378, alloy)
  const end = 4.56
  for (let i = 0; i < 3; i++) p.powerUnit(g, 'MHW', -(end - .5831 / 2 - i * .601), y, 0)
  p.truss(g, 'RTG-boom', [-.86, y, 0], [-2.785, y, 0], .193, 5, alloy, silver)
  p.axis(g, 'RTG-hub', [-2.758, y, 0], X, .197, .071, bronze)
  p.axis(g, 'end-shield', [-4.559, y, 0], X, .202, .014, silver)
  for (const s of sides) {
    p.rod(g, 'RTG-brace', [-.708, y - .182, .442 * s], [-1.63, y, .152 * s], .023, alloy)
    p.cable(g, 'RTG-power-line', [[-.862, y + .143, .196 * s], [-1.384, y + .047, s * .157],
      [-2.275, y - .135, s * .115], [-2.798, y - .079, s * .061]], .009, bronze)
  }
}

function fields(p: OuterProbe) {
  const g = p.part('mag', [.73, .55, -1.37])
  const hinge: Pt = [0, -.071, -.882]
  const station = (d: number) => off(hinge, Z, -d)
  p.axis(g, 'mag-interface', hinge, Z, .186, .059, alloy)
  p.axis(g, 'mag-canister', station(.29), Z, .148, .56, carbon)
  for (const s of [.07, .51, .58]) p.ring(g, 'mast-guide', station(s), Z, .151, .014, alloy)
  p.truss(g, 'Astromast', station(.576), station(13), .148, 42, '#677880', '#a4b4b7', true)
  // Ness et al. define this particular ratio from the boom-spacecraft
  // interface. A separate pair of high-field instruments is on the truss.
  for (const [name, d] of [['mag-inboard', .57 * 13], ['mag-outboard', 13]] as const) {
    p.box(g, name, station(d), [.204, .187, .229], carbon)
    for (const s of sides) p.axis(g, 'LFM-shell', station(d + s * .106), Z, .14, .038, alloy)
    p.axis(g, 'LFM-cover', station(d + .132), Z, .104, .024, bronze)
    p.box(g, 'mag-cable-port', off(station(d), Y, .111), [.082, .069, .131], silver)
  }
  const h = p.part('high-field', [.71, -.4, -1.05])
  for (const x of sides) {
    p.rod(h, 'HFM-support', [x * .634, .196, -.583], station(.437), .025, alloy)
    p.rod(h, 'HFM-strut', [x * .602, -.22, -.542], station(.437), .019, silver)
    p.box(h, 'HFM', [x * .5, .132, -.734], [.163, .144, .161], carbon)
    p.axis(h, 'HFM-cap', [x * .5, .132, -.826], Z, .053, .027, alloy)
  }

  const electric = p.part('pws', [0, -1.387, .846])
  p.box(electric, 'PRA-electronics', [0, -.352, .736], [.352, .184, .324], alloy)
  p.box(electric, 'PWS-electronics', [0, -.237, .753], [.349, .085, .302], carbon)
  for (const x of sides) {
    const root: Pt = [x * .241, -.413, .744]
    const tip = off(root, unit([x, -1, 0]), 10)
    p.axis(electric, 'pws-mount', root, Z, .124, .111, silver)
    p.axis(electric, 'reel-spindle', off(root, Z, .06), Z, .078, .042, bronze)
    p.rod(electric, 'element-collar', root, mid(root, tip, .023), .042, alloy)
    p.rod(electric, 'pws-electric-element', root, tip, .022, '#d5d7c5')
  }
}

function science(p: OuterProbe) {
  const g = p.part('particles', [1.28, .17, -.613])
  const y = .052
  p.axis(g, 'science-boom-hinge', [.868, y, 0], Z, .128, .368, bronze)
  p.truss(g, 'science-boom', [.86, y, 0], [3.86, y, 0], .173, 9, alloy, silver)
  for (const s of sides) {
    p.rod(g, 'science-brace', [.723, y - .198, .368 * s], [1.486, y, .144 * s], .019, alloy)
    p.cable(g, 'scan-drive-line', [[.811, y + .158, .215 * s], [1.267, y + .164, .04 * s],
      [2.316, y + .176, .042 * s], [3.496, y + .179, .04 * s], [3.818, y, .052 * s]], .012, bronze)
  }
  p.box(g, 'LECP', [1.841, -.092, .151], [.302, .324, .209], insulation)
  p.axis(g, 'LECP-turntable', [1.841, -.093, .274], Z, .124, .052, silver)
  p.box(g, 'LECP-detector', [1.841, -.092, .342], [.15, .078, .109], black)
  p.box(g, 'CRS', [2.47, .032, -.282], [.378, .396, .286], carbon)
  for (const x of sides) for (const y of sides) {
    const l = 2.47 + x * .094
    p.axis(g, 'CRS-port', [l, .028 + y * .104, -.438], neg(Z), .057, .086, alloy, .036)
  }
  p.box(g, 'PLS', [3.113, .061, .266], [.351, .319, .264], carbon)
  for (let i = 0; i < 3; i++) {
    const a = tau * i / 3
    const pos = off([3.11, .237, .265], radial(a), .105)
    p.axis(g, 'PLS-forward-cup', pos, Y, .081, .062, bronze, .089)
    p.axis(g, 'cup-interior', off(pos, Y, .034), Y, .073, .008, black)
  }
  p.axis(g, 'PLS-side-cup', [3.128, .034, .424], Z, .097, .056, silver)
  p.axis(g, 'cup-interior', [3.128, .034, .455], Z, .08, .007, black)
}

/** +Z instrument boresights relative to the narrow-angle camera.
 * TKFRAME axes in vg1_v02.tf are 3, 1, 2. Use their passive sign convention. */
function scan(p: OuterProbe) {
  const g = p.part('instruments', [1.47, -.624, .735])
  p.gimbal(g, 'scan', [3.86, .044, 0])
  p.box(g, 'scan-table', [3.918, -.289, -.106], [1.115, .132, .446], carbon)
  const tilt = new T.Quaternion().setFromAxisAngle(vec(X), -.214)
  const look = (z: number, x: number, y: number): Pt => {
    const r = T.MathUtils.degToRad
    return vec(Z).applyEuler(new T.Euler(-r(x), -r(y), -r(z), 'ZXY')).applyQuaternion(tilt).toArray()
  }
  // Housing and aperture sizes convey the different optical assemblies.
  for (const [name, center, radius, length, axis, color] of [
    ['ISS-NA', [3.568, -.479, -.335], .133, .806, look(0, 0, 0), '#4b5661'],
    ['ISS-WA', [3.791, -.524, -.138], .069, .386, look(.275, -.0247, .0315), silver],
    ['PPS', [3.794, -.74, -.09], .081, .28, look(0, 0, -.034), bronze],
    ['UVS', [4.346, -.403, -.011], .072, .319, look(0, .03, .01), silver],
    ['IRIS', [4.162, -.698, -.178], .261, .476, look(0, -.02, .024), insulation],
  ] as [string, Pt, number, number, Pt, string][]) {
    p.telescope(g, name, center, axis, radius, length, color)
    p.axis(g, name + '-back', off(center, axis, -.074), axis, radius, .153, carbon)
  }
  p.box(g, 'ISS-control', [3.739, -.615, -.441], [.216, .384, .221], carbon)
  p.box(g, 'IRIS-electronics', [4.134, -.619, -.454], [.421, .428, .243], alloy)
  p.cable(g, 'scan-cable', [[3.868, .027, .138], [3.85, -.228, .244], [3.623, -.341, .038],
    [3.46, -.386, -.246], [3.476, -.458, -.435]], .017, bronze)
}
