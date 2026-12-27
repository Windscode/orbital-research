export const dataPath = '/data/change3/lut.json'
export const tableDigest = '289c5370443ad4bdf11082fd354779c28c3cbb700f596eb450d9f765638501e6'
export type Pair = [number, number]
export type V = [number, number, number]
type Matrix = [V, V, V]
type Point = {
  input: [number, number, number, number, number, number]
  near: { tyc: string; gap: number; before: number; runnerUp: number }
  direct: Pair
  anchored: Pair
}
export type Field = {
  utc: string
  frame: string
  azPitchAs: Pair
  plate: [V, V]
  meToLut: Matrix
  j2000ToMe: Matrix
  velocityKmS: V
  deltaMirrorAs: Pair
  catalogueSize: number
  points: Point[]
}
type Star = { hd: number; type: string; sky: Pair; expected: Pair }
type Run = {
  star: number
  date: string
  m25: number
  scatter: number
  reducedB: number
  zero: Pair
  single: number[]
  group: number[]
  day: Pair
}
export type Calibration = {
  stars: Star[]
  runs: Run[]
  exposures: number[]
  minutes: number[]
  mean: Pair
  sampleSd: Pair
}
export type Lut = { schema: 'lut-1'; field: Field; calibration: Calibration }
export type Mode = 'direct' | 'anchor' | 'paper'
export type State = {
  lab: 'field' | 'light'
  point: number
  mode: Mode
  run: number
  set: 'A' | 'B'
  exp: number
  span: number
  check: 'off' | 'pairs' | 'ratio'
  pair: string
  ab: 'on' | 'off'
  round: 'half' | 'last'
  tri: number
}
export type Controls = { state: State; change: (patch: Partial<State>) => void }
export const modes = { direct: '转台直算', paper: '论文解算', anchor: '约束图心' } as const

const angle = Math.PI / 180
const sec = 3600 / angle
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const mul = (v: V, s: number): V => [s * v[0], s * v[1], s * v[2]]
const unit = (v: V) => mul(v, 1 / Math.hypot(...v))
export const vec = ([ra, dec]: Pair): V => [
  Math.cos(ra * angle) * Math.cos(dec * angle),
  Math.sin(ra * angle) * Math.cos(dec * angle),
  Math.sin(dec * angle),
]
const sky = ([x, y, z]: V): Pair => [
  (Math.atan2(y, x) / angle + 360) % 360,
  Math.atan2(z, Math.hypot(x, y)) / angle,
]
const mat = (a: Matrix, v: V): V => [dot(a[0], v), dot(a[1], v), dot(a[2], v)]
const tmul = (a: Matrix, v: V) => add(add(mul(a[0], v[0]), mul(a[1], v[1])), mul(a[2], v[2]))
// The fitted 9-parameter matrix has determinant 1.0091003. Its transpose
// does NOT implement the inverse required in eq. 7 of Yan et al. (2018).
function solve([a, b, c]: Matrix, v: V): V {
  const bc = cross(b, c)
  return mul(tmul([bc, cross(c, a), cross(a, b)], v), 1 / dot(a, bc))
}
// Classical stellar aberration used by SPICE stelab, reconstructed from
// the velocity component perpendicular to the uncorrected unit vector.
export function apparent(v: V, velocity: V) {
  const lateral = mul(add(velocity, mul(v, -dot(v, velocity))), 1 / 299792.458)
  return add(mul(v, Math.sqrt(1 - dot(lateral, lateral))), lateral)
}

export function toInstrument(f: Field, direction: V): V {
  return unit(mat(f.meToLut, mat(f.j2000ToMe, direction)))
}

export function reflected(
  { plate: [[a, b, c], [d, e, f]] }: Field,
  row: number,
  column: number,
): V {
  const u = row * 13e-6 - c,
    v = column * 13e-6 - f
  const det = a * e - b * d
  return unit([(e * u - b * v) / det, (a * v - d * u) / det, 1])
}
const normal = (f: Field, anchor: boolean): V => {
  if (!anchor) return vec([f.azPitchAs[0] / 3600, 90 - f.azPitchAs[1] / 3600])
  const [i, j, ra, dec] = f.points[0].input
  const centre = toInstrument(f, apparent(vec([ra, dec]), f.velocityKmS))
  return unit(add(centre, reflected(f, i, j)))
}
export function mirrorAngles(f: Field, anchor: boolean): Pair {
  const [az, el] = sky(normal(f, anchor))
  return [(az > 180 ? az - 360 : az) * 3600, (90 - el) * 3600]
}
export function aim(f: Field, i: number, j: number, anchor = false): Pair {
  const n = normal(f, anchor)
  const ray = reflected(f, i, j)
  const incident = add(mul(n, 2 * dot(n, ray)), mul(ray, -1))
  const direction = unit(tmul(f.j2000ToMe, solve(f.meToLut, incident)))
  let estimate = direction
  for (let k = 0; k < 4; k++) {
    estimate = unit(add(estimate, add(direction, mul(apparent(estimate, f.velocityKmS), -1))))
  }
  return sky(estimate)
}
export function distance(a: Pair, b: Pair) {
  const u = vec(a),
    v = vec(b)
  return Math.atan2(Math.hypot(...cross(u, v)), dot(u, v)) * sec
}
// Gnomonic plot, east left and north up when viewed from the telescope.
export function plot(ref: Pair, p: Pair): Pair {
  const o = vec(ref),
    u = vec(p)
  const east = unit(cross([0, 0, 1], o)),
    north = cross(o, east)
  return [-dot(u, east) / dot(o, u) / angle, -dot(u, north) / dot(o, u) / angle]
}
export function fieldPoints(f: Field, mode: Mode) {
  return f.points.map((v, index) => {
    const [row, column, ra, dec, pra, pdec] = v.input
    const ref: Pair = [ra, dec],
      paper: Pair = [pra, pdec]
    const direct = aim(f, row, column),
      anchored = aim(f, row, column, true)
    const result = mode === 'direct' ? direct : mode === 'anchor' ? anchored : paper
    return {
      index,
      row,
      column,
      ref,
      paper,
      direct,
      anchored,
      result,
      near: v.near,
      difference: distance(result, ref),
      publishedGap: distance(direct, paper),
      east: (result[0] - ra) * 3600 * Math.cos(dec * angle),
      north: (result[1] - dec) * 3600,
    }
  })
}
export type Solution = ReturnType<typeof fieldPoints>[number]

export function calibrate(table: Calibration, set: 'A' | 'B') {
  const idx = set === 'A' ? 0 : 1
  const rows = table.runs.map((row, i) => {
    const star = table.stars[row.star]
    return {
      ...row,
      number: i + 1,
      star,
      reference: star.expected[idx],
      zp: 25 + star.expected[idx] - row.m25,
    }
  })
  const mean = rows.reduce((n, r) => n + r.zp, 0) / rows.length
  const sd = Math.sqrt(rows.reduce((n, r) => n + (r.zp - mean) ** 2, 0) / (rows.length - 1))
  return { rows, mean, sd }
}
// Illustrative centre-pixel response only: 11 evenly spaced samples,
// constant velocity, a Gaussian with 2-pixel FWHM, no added noise. For
// the middle sample, leave its own pixel out of the reference image.
export function driftExample(spanPx: number) {
  const offsets = Array.from({ length: 11 }, (_, i) => ((i - 5) * spanPx) / 10)
  const amplitudes = offsets.map((x) => Math.exp(-Math.LN2 * x * x))
  const background = amplitudes.filter((_, i) => i !== 5).sort((a, b) => a - b)
  return { offsets, amplitudes, leak: (background[4] + background[5]) / 2 }
}

export function decode(data: Lut): Lut {
  const { field: f, calibration: c } = data
  const require = (v: boolean) => {
    if (!v) throw Error('Unexpected lunar telescope data')
  }
  const within = (x: number, y: number) => Math.abs(x - y) < 1e-8
  require(
    data.schema === 'lut-1' &&
      f.points.length === 6 &&
      f.utc === '2013-12-18T11:50:52Z' &&
      f.frame === 'MOON_ME_DE421' &&
      f.catalogueSize === 96,
  )
  require(
    f.azPitchAs.join() === '-82098,95404' &&
      f.points[0].input[0] === 512 &&
      f.points[0].input[1] === 512,
  )
  for (const row of fieldPoints(f, 'direct')) {
    const pt = f.points[row.index]
    require(
      pt.input.length === 6 &&
        pt.input.every(Number.isFinite) &&
        pt.input.slice(0, 2).every((n) => n >= 0 && n <= 1024),
    )
    require(
      distance(pt.direct, row.direct) < 0.00001 &&
        distance(pt.anchored, row.anchored) < 0.00001,
    )
    require(row.difference > 480 && row.difference < 490 && distance(row.anchored, row.ref) < 1)
    require(row.index === 0 ? pt.near.gap > 100 : pt.near.gap < 0.08 && pt.near.runnerUp > 150)
  }
  require(
    c.stars.length === 7 &&
      c.runs.length === 15 &&
      c.exposures.join() === '2,4,6,8,10' &&
      c.minutes.join() === '2,5,10,20,30',
  )
  for (const [i, key] of (['A', 'B'] as const).entries()) {
    const { rows, mean, sd } = calibrate(c, key)
    require(within(mean, c.mean[i]) && within(sd, c.sampleSd[i]))
    for (const row of rows) {
      const ordered = (a: number[]) =>
        a.length === 5 && a.every((v, j) => Number.isFinite(v) && v > (j ? a[j - 1] : 0))
      require(
        within(row.zp, row.zero[i]) &&
          row.scatter > 0 &&
          ordered(row.group) &&
          ordered(row.single),
      )
      require(row.single[4] < 0.5 && row.group[4] >= row.day[0] && row.group[4] <= row.day[1])
    }
  }
  return data
}

export function readState(hash: string): State {
  const p = new URLSearchParams(hash.split('?')[1])
  const n = (key: string, values: number[], fallback: number) => {
    const v = p.get(key)
    return v !== null && /^\d+$/.test(v) && values.includes(+v) ? +v : fallback
  }
  const pair = p.get('pair') ?? ''
  const check = p.get('check')
  return {
    lab: p.get('lab') === 'light' ? 'light' : 'field',
    point: n('point', [0, 1, 2, 3, 4, 5], 3),
    mode:
      p.get('mode') === 'paper' ? 'paper' : p.get('mode') === 'anchor' ? 'anchor' : 'direct',
    run: n(
      'run',
      Array.from({ length: 15 }, (_, i) => i + 1),
      14,
    ),
    set: p.get('set') === 'A' ? 'A' : 'B',
    exp: n('exp', [2, 4, 6, 8, 10], 10),
    span: n('span', [2, 5, 10, 20, 30], 30),
    check: check === 'pairs' || check === 'ratio' ? check : 'off',
    pair: /^[1-4][2-5]$/.test(pair) && pair[0] < pair[1] ? pair : '45',
    ab: p.get('ab') === 'off' ? 'off' : 'on',
    round: p.get('round') === 'last' ? 'last' : 'half',
    tri: n('tri', [1, 2, 3, 4], 1),
  }
}
export function address(state: State, hash = '') {
  const p = new URLSearchParams(hash.split('?')[1])
  const defaults = readState('')
  p.set('view', 'change3')
  for (const k of Object.keys(defaults) as (keyof State)[]) {
    if (state[k] === defaults[k]) p.delete(k)
    else p.set(k, String(state[k]))
  }
  return '#/research?' + p
}
