import * as T from 'three'
import {
  type Pt,
  X,
  Y,
  Z,
  vec,
  off,
  neg,
  mid,
  unit,
  black,
  alloy,
  bronze,
  carbon,
  foil,
  silver,
  white,
} from '../esaProbeParts'
import { sides, tau } from '../outerProbeParts'
import {
  type MavenProbe,
  type Axes,
  char,
  tape,
  kapton,
  copper,
  appPivot,
  display,
  deckZ,
} from './structure'
import { analyzer } from './instruments'

/** 2021-12-23T23:07:54.488Z. Independent build constants verified against
 * public/repro/maven_momag.py, including the non-zero mounting corrections
 * and both measured gimbal rotations. Direction cosines in spacecraft axes. */
const axes: Axes = [
  display([-0.0035645836, -0.9999922301, -0.0016832739]),
  display([0.6819925017, -0.0036621101, 0.7313499959]),
  display([-0.7313504778, 0.001458978, 0.6820002566]),
]
const [i, j, k] = axes
const baseAxis = display([0.0032763455, 0.9999927275, 0.0019520618])
const ngimsAxis = display([-0.0059544931, -0.9999812558, -0.0014255321])
const slitAzimuth = display([-0.0055490968, -0.9999846017, -0.0000617968])
const apertures = [
  {
    name: 'nadir',
    z: -0.063,
    y: 0.581,
    n: display([0.6820533235, -0.0038300305, 0.731292414]),
    height: 0.084,
    bos: display([0.6820533235, -0.0038300305, 0.731292414]),
  },
  {
    name: 'limb',
    z: -0.32,
    y: 0.519,
    n: display([0.8584536047, -0.0047320213, -0.5128693952]),
    height: 0.049,
    bos: display([0.9743349228, -0.0053928552, -0.2250386083]),
  },
]

function spectrograph(p: MavenProbe) {
  const g = p.assembly('iuvs', [0.074, 2.08, 1.31])
  const at = p.locate(appPivot, axes)
  p.oriented(g, 'iuvs-bench', at(0.108, 0.431, -0.077), [0.211, 0.275, 0.496], axes, '#9ea6ac')
  p.oriented(
    g,
    'iuvs-front-panel',
    at(0.22, 0.429, -0.077),
    [0.025, 0.268, 0.489],
    axes,
    kapton,
  )
  p.oriented(g, 'iuvs-rsdpu', at(-0.093, 0.425, -0.077), [0.099, 0.25, 0.32], axes, carbon)
  for (const z of [-0.249, -0.034, 0.129]) {
    p.oriented(g, 'iuvs-restraint', at(0.115, 0.431, z), [0.245, 0.28, 0.008], axes, tape)
  }
  for (const z of [-0.212, 0.064]) {
    p.axis(g, 'iuvs-detector', at(0.247, 0.398, z), i, 0.052, 0.059, alloy)
    p.axis(g, 'detector-collar', at(0.281, 0.398, z), i, 0.047, 0.013, bronze)
    p.axis(g, 'detector-endcap', at(0.292, 0.398, z), i, 0.037, 0.01, black)
  }
  for (const { name, z, y, n, height, bos } of apertures) {
    const inlet = at(0.089, y, z)
    const vertical = vec(n).cross(vec(slitAzimuth)).normalize().toArray()
    const f: Axes = [slitAzimuth, vertical, n]
    const loc = p.locate(inlet, f)
    p.oriented(g, 'iuvs-' + name + '-entrance', inlet, [0.099, 0.078, 0.039], f, black)
    p.oriented(
      g,
      'iuvs-' + name + '-pupil',
      loc(0, 0, 0.02),
      [0.0133, 0.02, 0.003],
      f,
      '#48838d',
    )
    const rim = (a: number, b: number, t: number): Pt =>
      loc(a * (0.051 + t * 0.017), b * (0.042 + t * (height - 0.042)), t * 0.155)
    const edge: [Pt, Pt][] = []
    const v: number[] = []
    for (const a of sides)
      for (const b of sides) {
        const turn = a * b === 1
        const start = rim(a, b, 0),
          end = rim(a, b, 1)
        const next = rim(turn ? -a : a, turn ? b : -b, 1)
        const nextBase = rim(turn ? -a : a, turn ? b : -b, 0)
        v.push(...start, ...end, ...next, ...next, ...nextBase, ...start)
        edge.push([start, end], [end, next])
      }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(v, 3))
    geo.computeVertexNormals()
    p.mesh(g, 'iuvs-' + name + '-baffle', geo, [0, 0, 0], char)
    p.spars(g, 'baffle-rim', edge, 0.003, tape)
    const guard = off(inlet, slitAzimuth, 0.086)
    p.axis(
      g,
      'iuvs-' + name + '-bright-sensor',
      off(guard, bos, 0.047),
      bos,
      0.019,
      0.104,
      alloy,
    )
    p.axis(
      g,
      'iuvs-' + name + '-photodiode',
      off(guard, bos, 0.101),
      bos,
      0.013,
      0.005,
      '#494d66',
    )
  }
}

export function platform(p: MavenProbe) {
  const g = p.assembly('app', [0, 1.39, 0.72])
  const at = p.locate(appPivot, axes)
  const start: Pt = [appPivot[0], 1.1967, appPivot[2]]
  const end = off(start, Y, 1.2)
  p.box(g, 'app-shoe', [start[0], 1.083, 1.986], [0.264, 0.184, 0.196], alloy)
  p.axis(g, 'app-deploy-hinge', start, X, 0.094, 0.251, bronze)
  p.rod(g, 'app-boom', start, end, 0.051, carbon)
  p.rod(g, 'app-yoke-stem', end, off(appPivot, Y, -0.078), 0.075, alloy)
  for (const f of [0.085, 0.49, 0.89]) {
    p.axis(g, 'app-boom-band', mid(start, end, f), Y, 0.057, 0.029, tape)
  }
  p.axis(g, 'app-ig', appPivot, baseAxis, 0.071, 0.316, carbon)
  p.axis(g, 'app-og', appPivot, j, 0.093, 0.229, bronze)
  for (const side of sides) {
    const center = off(appPivot, baseAxis, 0.141 * side)
    p.axis(g, 'app-ig-drive', center, baseAxis, 0.086, 0.059, alloy)
    p.axis(g, 'app-og-bearing', at(0, side * 0.092), j, 0.098, 0.025, char)
    p.rod(g, 'app-yoke', center, off(end, X, -side * 0.093), 0.031, carbon)
    p.cable(
      g,
      'app-flex',
      [
        off(start, X, 0.095 * side),
        off(mid(start, end, 0.32), X, 0.063 * side),
        off(mid(start, end, 0.88), X, 0.063 * side),
        off(center, Z, -0.081),
        at(side * 0.068, 0.136, 0.077),
      ],
      0.01,
      side > 0 ? tape : black,
    )
  }
  p.oriented(g, 'app-mount', at(0, 0.18), [0.164, 0.18, 0.145], axes, silver)
  p.oriented(g, 'app-deck', at(-0.018, 0.389, -0.099), [0.039, 0.38, 0.66], axes, '#6b7683')
  for (const a of sides) {
    p.oriented(
      g,
      'app-rail',
      at(-0.018, 0.192, -0.089 + 0.295 * a),
      [0.059, 0.032, 0.092],
      axes,
      bronze,
    )
    p.rod(g, 'app-strut', at(0, 0.115, 0), at(0, 0.199, -0.089 + 0.295 * a), 0.021, alloy)
  }
  spectrograph(p)
  const m = p.assembly('ngims', [1.09, 1.64, -0.59])
  const c = at(0.073, 0.098, -0.305)
  p.oriented(m, 'ngims-flange', at(-0.012, 0.2, -0.305), [0.082, 0.043, 0.248], axes, bronze)
  p.oriented(m, 'ngims-case', c, [0.289, 0.193, 0.242], axes, '#7d8794')
  p.oriented(m, 'ngims-blanket', off(c, i, -0.144), [0.023, 0.203, 0.249], axes, tape)
  p.oriented(m, 'ngims-front-plate', off(c, i, 0.147), [0.019, 0.198, 0.238], axes, char)
  for (const side of sides) {
    const o = off(off(c, i, 0.174), k, side * 0.058)
    const v = ngimsAxis
    p.axis(
      m,
      side === 1 ? 'ngims-open-source' : 'ngims-closed-source',
      o,
      v,
      0.042,
      0.066,
      silver,
      side === 1 ? 0.021 : 0.036,
    )
    p.axis(m, 'mass-inlet', off(o, v, 0.034), v, 0.014, 0.003, black)
    p.ring(m, 'inlet-seal', off(o, v, 0.036), v, 0.017, 0.0024, bronze)
  }
  p.cable(
    m,
    'ngims-harness',
    [
      at(0.12, 0.096, -0.179),
      at(0.142, 0.169, -0.131),
      at(0.112, 0.204, -0.102),
      at(0.031, 0.186, -0.069),
    ],
    0.009,
    carbon,
  )
  const analyzerCenter = at(-0.014, 0.416, 0.353)
  const stat = analyzer(p, 'static', analyzerCenter, neg(k), neg(i), 0.107)
  p.oriented(
    stat,
    'static-bracket',
    at(-0.015, 0.417, 0.249),
    [0.146, 0.162, 0.038],
    axes,
    silver,
  )
  p.cable(
    stat,
    'static-harness',
    [
      at(-0.11, 0.352, 0.419),
      at(-0.16, 0.255, 0.375),
      at(-0.093, 0.277, 0.236),
      at(-0.033, 0.245, 0.182),
    ],
    0.009,
    copper,
  )
}
