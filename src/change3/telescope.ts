import * as T from 'three'
import { sides, tau } from '../outerProbeParts'
import {
  type Pt,
  vec,
  X,
  Y,
  Z,
  off,
  mid,
  unit,
  bronze,
  silver,
  carbon,
  black,
  alloy,
  white,
} from '../esaProbeParts'
import { Lander, pose, amber, copper, steel, tape } from './platform'

// Mirror centre in the illustrated side bay. Coordinates within the bay
// are illustrative. The mirror angles come from the one published frame,
// not the result of independently aligning the field centre.
const pivot: Pt = [1.478, 1.945, -0.213]
const rad = Math.PI / 180,
  az = (-82098 * rad) / 3600,
  pitch = (95404 * rad) / 3600
const n: Pt = [-Math.sin(az) * Math.sin(pitch), Math.cos(az) * Math.sin(pitch), Math.cos(pitch)]
const w: Pt = [Math.cos(az), Math.sin(az), 0]
const h: Pt = vec(n).cross(vec(w)).toArray()
const main = (x = 0, y = 0, z = 0): Pt => [x + pivot[0], y + pivot[1], z + pivot[2]]
const cool = '#7ac2d0',
  violet = '#798bb7',
  porcelain = '#cedce3'
const plate = pose(w, h, n)
const flat = (x = 0, y = 0, z = 0): Pt => off(off(off(pivot, w, x), h, y), n, z)

function steering(p: Lander) {
  const g = p.assembly('lut-mirror', [1.29, 1.04, -0.26])
  p.orient(g, 'LUT-pointing-blank', flat(0, 0, -0.011), [0.166, 0.2, 0.019], plate, steel)
  p.orient(g, 'LUT-200x166', flat(0, 0, -0.0008), [0.166, 0.2, 0.0016], plate, cool)
  for (const sign of sides) {
    p.orient(
      g,
      'LUT-gasket',
      flat(0.085 * sign, 0, -0.007),
      [0.004, 0.208, 0.019],
      plate,
      porcelain,
    )
    p.orient(
      g,
      'LUT-gasket',
      flat(0, 0.102 * sign, -0.007),
      [0.166, 0.004, 0.019],
      plate,
      porcelain,
    )
    const centre = flat(sign * 0.103, 0)
    p.axis(g, 'LUT-elevation-pin', centre, w, 0.017, 0.053, alloy)
    p.axis(g, 'LUT-elevation-hub', flat(sign * 0.123, 0), w, 0.028, 0.014, bronze)
    const upper = off(centre, w, 0.006 * sign),
      lower = off(upper, Z, -0.133)
    p.rod(g, 'LUT-fork', lower, upper, 0.0135, alloy)
    p.rod(g, 'LUT-cradle', lower, main(0, 0, -0.133), 0.016, steel)
    p.axis(g, 'LUT-drive-boss', off(centre, w, 0.031 * sign), w, 0.013, 0.012, tape)
    p.rod(
      g,
      'LUT-back-rib',
      flat(0.068 * sign, -0.083, -0.023),
      flat(0.068 * sign, 0.083, -0.023),
      0.006,
      alloy,
    )
    p.box(
      g,
      'LUT-mounting-pad',
      main(sign * 0.06, -0.089, -0.164),
      [0.038, 0.198, 0.052],
      steel,
    )
  }
  p.axis(g, 'LUT-azimuth', main(0, 0, -0.159), Z, 0.072, 0.036, bronze, 0.072, true, 32)
  p.axis(g, 'LUT-actuator', main(0, 0, -0.198), Z, 0.042, 0.048, alloy)
  p.ring(g, 'LUT-bearing-race', main(0, 0, -0.137), Z, 0.065, 0.006, silver)
  p.cable(
    g,
    'LUT-flex',
    [
      main(0, 0.044, -0.193),
      main(0.063, 0.089, -0.176),
      main(0.095, -0.05, -0.18),
      main(0.09, -0.15, -0.17),
    ],
    0.004,
    copper,
  )
}

function enclosure(p: Lander) {
  const g = p.assembly('lut', [1.45, 0.52, -0.53])
  const rear = main(0, -0.17, 0.107)
  p.box(g, 'LUT-bench', rear, [0.406, 0.03, 0.831], black)
  for (const sign of sides) {
    const x = sign * 0.196
    p.box(g, 'LUT-bay-wall', main(x, -0.004, 0.106), [0.016, 0.309, 0.812], steel)
    p.box(g, 'LUT-bay-sill', main(x, 0.145, 0.106), [0.019, 0.017, 0.829], amber)
    p.box(
      g,
      'LUT-end-wall',
      main(0, -0.005, 0.106 + sign * 0.407),
      [0.38, 0.311, 0.014],
      bronze,
    )
    for (const z of [-0.21, -0.1, 0.04, 0.213, 0.38, 0.486])
      p.box(g, 'LUT-stiffener', main(x * 1.075, -0.023, z), [0.01, 0.26, 0.012], copper)
  }
  p.box(g, 'LUT-back-cap', main(0, 0.14, -0.235), [0.38, 0.021, 0.126], carbon)
  p.box(g, 'LUT-electronics-shield', main(0, 0.14, 0.391), [0.38, 0.021, 0.224], white)
  // The sky opening is unglazed. The deployed door is on the inboard edge.
  p.axis(g, 'LUT-lid-hinge', main(-0.193, 0.157, 0.052), Z, 0.018, 0.46, silver)
  const theta = rad * 111
  const lid = (u: number, y: number, z: number) =>
    main(
      -0.193 + u * Math.cos(theta) - y * Math.sin(theta),
      0.157 + u * Math.sin(theta) + y * Math.cos(theta),
      0.052 + z,
    )
  const q = new T.Quaternion().setFromAxisAngle(vec(Z), theta)
  p.orient(g, 'LUT-door', lid(0.19, 0, 0), [0.38, 0.015, 0.46], q, carbon)
  p.orient(g, 'LUT-sun-shield', lid(0.19, 0.011, 0), [0.37, 0.008, 0.45], q, '#dbe3dd')
  for (const s of sides) {
    p.rod(
      g,
      'LUT-lid-rail',
      lid(0, -0.006, s * 0.225),
      lid(0.38, -0.006, s * 0.225),
      0.006,
      silver,
    )
    p.rod(
      g,
      'LUT-lid-stay',
      lid(0.213, 0, s * 0.219),
      main(-0.047, 0.16, 0.052 + s * 0.23),
      0.005,
      bronze,
    )
  }
  for (const z of [0.225, 0.42]) {
    p.box(g, 'LUT-optical-saddle', main(0, -0.134, z), [0.199, 0.064, 0.027], alloy)
    p.ring(g, 'LUT-tube-band', main(0, 0, z), Z, 0.101, 0.007, bronze)
  }
  // Leave an opening toward the Nasmyth focus.
  for (const [z, len] of [
    [0.24, 0.119],
    [0.397, 0.076],
  ]) {
    const tube = p.mesh(
      g,
      'LUT-baffle-barrel',
      new T.CylinderGeometry(0.099, 0.099, len, 32, 1, true),
      main(0, 0, z),
      carbon,
    )
    tube.rotation.x = rad * 90
  }
  for (const s of sides) {
    p.axis(g, 'LUT-flat-field-LED', main(s * 0.078, 0.062, 0.203), Z, 0.009, 0.022, alloy)
    p.axis(g, 'LUT-LED-window', main(s * 0.078, 0.062, 0.216), Z, 0.006, 0.003, cool)
  }
  p.box(g, 'LUT-controller', main(0.142, -0.037, 0.36), [0.065, 0.171, 0.169], alloy)
  for (let i = 0; i < 6; i++)
    p.box(
      g,
      'LUT-radiator-vane',
      main(0.142, -0.102 + 0.024 * i, 0.36),
      [0.072, 0.009, 0.175],
      steel,
    )
  p.cable(
    g,
    'LUT-detector-link',
    [
      main(0.018, 0.12, 0.345),
      main(0.095, 0.121, 0.359),
      main(0.137, 0.068, 0.354),
      main(0.137, 0.041, 0.354),
    ],
    0.008,
    copper,
  )
}

// Public dimensions constrain the 150 mm aperture, 562.5 mm effective
// focal length, and 13 micrometre CCD pitch. The RC prescription is not
// available. A Cassegrain surrogate with a parabolic primary and convex
// hyperbola makes the ray construction independently verifiable on axis.
const primary = 0.4,
  separation = 0.155,
  imageDistance = 0.215
const secondary = primary - separation,
  tertiary = secondary + 0.1
const f1 = (0.5625 * separation) / (0.5625 - imageDistance)
const near = f1 - separation,
  a = (imageDistance - near) / 2,
  b2 = imageDistance * near
const z1 = (r: number) => primary - (r * r) / (4 * f1)
const z2 = (r: number) => secondary + a * (1 - Math.sqrt(1 + (r * r) / b2))
const focus = main(0, imageDistance + secondary - tertiary, tertiary)

function mirrors(p: Lander) {
  const g = p.assembly('lut-optics', [1.26, 0.99, 0.276])
  function glass(
    name: string,
    z: (radius: number) => number,
    location: number,
    radius: number,
    color: string,
  ) {
    const path: [number, number][] = Array.from({ length: 25 }, (_, i) => {
      const r = (radius * i) / 24
      return [r, z(r) - location]
    })
    const obj = p.profile(g, name, main(0, 0, location), Z, path, color, 48)
    p.internal(obj)
  }
  glass('LUT-primary-150', z1, primary, 0.075, porcelain)
  glass('LUT-secondary', z2, secondary, 0.032, cool)
  p.axis(
    g,
    'LUT-primary-cell',
    main(0, 0, primary + 0.008),
    Z,
    0.084,
    0.015,
    alloy,
    0.084,
    false,
    36,
  )
  p.axis(
    g,
    'LUT-secondary-cell',
    main(0, 0, secondary - 0.007),
    Z,
    0.033,
    0.009,
    bronze,
    0.033,
    false,
    28,
  )
  for (let i = 0; i < 3; i++) {
    const r = (i * tau) / 3 + Math.PI * 0.5
    p.rod(
      g,
      'secondary-spider',
      main(0.029 * Math.cos(r), 0.029 * Math.sin(r), secondary - 0.008),
      main(0.098 * Math.cos(r), 0.098 * Math.sin(r), secondary - 0.008),
      0.0018,
      alloy,
      false,
    )
  }
  for (const [r, z] of [
    [0.077, primary - 0.004],
    [0.033, secondary - 0.004],
    [0.099, secondary - 0.008],
    [0.093, primary + 0.01],
  ])
    p.internal(p.ring(g, 'LUT-mirror-retainer', main(0, 0, z), Z, r, 0.0023, bronze))
  for (const s of sides) {
    // A few visible supports tie the fold to the primary and the image
    // correctors, leaving the central path accessible in cutaway view.
    p.rod(
      g,
      'bench-strut',
      main(s * 0.047, -0.085, secondary - 0.008),
      main(s * 0.047, -0.079, primary + 0.01),
      0.0033,
      alloy,
      false,
    )
    p.rod(
      g,
      'fold-bracket',
      main(s * 0.047, -0.082, tertiary - 0.021),
      main(0, -0.098, tertiary - 0.023),
      0.0033,
      alloy,
      false,
    )
    p.rod(
      g,
      'corrector-post',
      main(s * 0.016, 0.071, tertiary),
      main(s * 0.016, 0.115, tertiary),
      0.0021,
      alloy,
      false,
    )
    p.rod(
      g,
      'focus-brace',
      main(s * 0.016, 0.082, tertiary),
      main(s * 0.052, 0.066, primary + 0.006),
      0.0028,
      bronze,
      false,
    )
  }
  const fold = pose(X, unit([0, -1, -1]), unit([0, 1, -1]))
  p.orient(
    g,
    'LUT-flat-third',
    main(0, 0, tertiary),
    [0.038, 0.052, 0.002],
    fold,
    violet,
    false,
  )
  p.rod(
    g,
    'LUT-third-holder',
    main(0, -0.016, tertiary - 0.02),
    main(0, -0.099, tertiary - 0.023),
    0.005,
    steel,
    false,
  )
  for (const y of [0.073, 0.091]) {
    p.axis(
      g,
      'LUT-corrector',
      main(0, y, tertiary),
      Y,
      0.015,
      0.004,
      y < 0.08 ? cool : violet,
      0.015,
      false,
      32,
    )
    p.internal(p.ring(g, 'corrector-cell', main(0, y, tertiary), Y, 0.017, 0.0026, bronze))
  }
  const detector = p.assembly('lut-ccd', [1.24, 1.28, 0.32])
  const edge = 0.013312
  p.box(detector, 'LUT-ceramic', off(focus, Y, 0.005), [0.035, 0.009, 0.038], white, false)
  p.box(detector, 'LUT-1024', focus, [edge, 0.00065, edge], violet, false)
  p.box(detector, 'LUT-cold-block', off(focus, Y, 0.013), [0.03, 0.007, 0.03], copper, false)
  for (const s of sides) {
    p.box(
      detector,
      'CCD-carrier',
      off(focus, X, s * 0.014),
      [0.004, 0.002, 0.036],
      carbon,
      false,
    )
    for (let i = 0; i < 9; i++)
      p.box(
        detector,
        'detector-contact',
        off(off(focus, X, s * 0.017), Z, (i - 4) * 0.0038),
        [0.005, 0.001, 0.0017],
        amber,
        false,
      )
  }
  // The points are geometric guides, not measured rays, wavelengths or PSF.
  // Keep the two marginal beams out of the shadow of the secondary.
  for (const s of sides) {
    const r = 0.06,
      start = flat(s * r, 0)
    const m1 = off(main(0, 0, z1(r)), w, s * r)
    const f = main(0, 0, primary - f1)
    let lo = 0,
      hi = 1
    for (let i = 0; i < 52; i++) {
      const t = (lo + hi) / 2,
        h = mid(m1, f, t)
      if (h[2] - pivot[2] > z2(r * (1 - t))) lo = t
      else hi = t
    }
    const m2 = mid(m1, f, (lo + hi) / 2)
    const virtual = main(0, 0, secondary + imageDistance)
    const m3 = mid(
      m2,
      virtual,
      (tertiary + pivot[2] - m2[2] + m2[1] - pivot[1]) /
        (virtual[2] - m2[2] + m2[1] - pivot[1]),
    )
    for (const [i, end] of [m1, m2, m3, focus].entries()) {
      p.rod(
        g,
        'LUT-guide-' + (i + 1),
        [start, m1, m2, m3][i],
        end,
        0.00128,
        s === 1 ? '#53dfdd' : '#efac58',
        false,
      )
    }
  }
}
export function telescope(p: Lander) {
  enclosure(p)
  steering(p)
  mirrors(p)
}
