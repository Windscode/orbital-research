import { juiceSensorsMm } from '../juice/reference'

export type Triple = [number, number, number]
export type Mode = 0 | 1 | 2 | 3
export type ErrorSite = 'none' | 'lp1' | 'channel'
export const probes = ['LP1', 'LP2', 'LP3', 'LP4'] as const
export type Probe = (typeof probes)[number]
export const positions = probes.map(
  (id) => juiceSensorsMm[id].map((x) => x / 1000) as Triple,
)

// Ordering, including all three repeated channels of Mode 3, is from
// Wahlund et al. (2025), Table 5. Channel polarity follows Table 6.
// These are ideal equivalent sensor outputs, not raw plasma potentials.
export const allPairs = [
  [
    [0, 1],
    [1, 2],
    [2, 3],
  ],
  [
    [0, 3],
    [0, 2],
    [2, 3],
  ],
  [
    [0, 1],
    [1, 3],
    [0, 3],
  ],
  [
    [0, 3],
    [0, 3],
    [0, 3],
  ],
] as const
export const printed: Triple[] = [
  [1.029, 6.133, -0.926],
  [0, 0, 7.153],
  [4.223, -5.924, -6.281],
]
export const printedInverse: Triple[] = [
  [0.1852, 0.1923, 0.1917],
  [0.132, -0.0112, -0.0322],
  [0, 0.1398, 0],
]
const axes: Triple[] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
]
const zero = (): Triple => [0, 0, 0]
export const dot = (a: Triple, b: Triple) =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const scale = (a: Triple, s: number) => a.map((x) => s * x) as Triple
export const add = (a: Triple, b: Triple) => a.map((x, i) => x + b[i]) as Triple
export const sub = (a: Triple, b: Triple) => a.map((x, i) => x - b[i]) as Triple
export const norm = (a: Triple) => Math.hypot(...a)
export const cross = (a: Triple, b: Triple): Triple => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
export const product = (rows: Triple[], v: Triple) =>
  rows.map((a) => dot(a, v)) as Triple
export const matrix = (mode: Mode) =>
  allPairs[mode].map(
    ([i, j]) =>
      juiceSensorsMm[probes[i]].map(
        (x, k) => (x - juiceSensorsMm[probes[j]][k]) / 1000,
      ) as Triple,
  )

function orthogonal(v: Triple, base: Triple[]) {
  let out = v
  for (const b of base) out = sub(out, scale(b, dot(b, out)))
  return norm(out) > 1e-10 ? scale(out, 1 / norm(out)) : null
}
function axesFor(rows: Triple[]) {
  const basis: Triple[] = []
  const blind: Triple[] = []
  for (const a of rows) {
    const b = orthogonal(a, basis)
    if (b) basis.push(b)
  }
  for (const a of axes) {
    const b = orthogonal(a, [...basis, ...blind])
    if (b) blind.push(b)
  }
  return { basis, blind }
}

// Restricted to the four fixed matrices above. Write E = B y in the row
// space of M, then thin QR of M B gives an equal-weight least-squares fit.
// Omitting ker(M) makes this the minimum-norm solution even if rank < 3.
// Columns and positions are measured in m. m × mV/m = mV.
export function fit(rows: Triple[], readings: Triple) {
  const { basis, blind } = axesFor(rows)
  const a = basis.map((b) => product(rows, b))
  const q: Triple[] = []
  for (const v of a) {
    const unit = orthogonal(v, q)
    if (!unit) throw Error('Unexpected rank of RPWI geometry')
    q.push(unit)
  }
  const y = zero()
  let field = zero()
  for (let i = q.length - 1; i >= 0; i--) {
    let sum = dot(q[i], readings)
    for (let j = i + 1; j < q.length; j++) sum -= dot(q[i], a[j]) * y[j]
    y[i] = sum / dot(q[i], a[i])
    field = add(field, scale(basis[i], y[i]))
  }
  const residual = sub(readings, product(rows, field))
  return { field, residual, basis, blind, rank: basis.length }
}

export type Trial = {
  mode: Mode
  truth: Triple
  bias: ErrorSite
  offset: number
  hidden: [number, number]
  probe: number | null
  channel: number
}
export const defaultTrial: Trial = {
  mode: 1,
  truth: [2, -1, 1.5],
  bias: 'none',
  offset: 1,
  hidden: [2, 0],
  probe: null,
  channel: 0,
}
export function solve(trial: Trial) {
  const { mode, truth, bias, offset, hidden } = trial
  const pairs = allPairs[mode],
    rows = matrix(mode)
  const ideal = product(rows, truth)
  const equivalentBias = [offset, 0, 0, 0]
  const shifts = pairs.map(([a, b], index) =>
    bias === 'lp1'
      ? equivalentBias[a] - equivalentBias[b]
      : bias === 'channel' && index === 0
        ? offset
        : 0,
  ) as Triple
  const measured = add(ideal, shifts)
  const answer = fit(rows, measured)
  const invisible = answer.blind.reduce(
    (d, b, k) => add(d, scale(b, hidden[k])),
    zero(),
  )
  const possible = add(answer.field, invisible)
  const alternative = sub(product(rows, possible), product(rows, answer.field))
  const error = norm(sub(answer.field, truth))
  const reference = fit(rows, ideal).field
  const drift = norm(sub(answer.field, reference))
  const loss = norm(sub(reference, truth))
  const printedReadings = product(printed, truth)
  const original = product(printedInverse, printedReadings)
  const mismatch = fit(matrix(0), printedReadings).field
  const representation = norm(sub(printedReadings, product(matrix(0), truth)))
  return {
    pairs,
    rows,
    ideal,
    measured,
    shifts,
    ...answer,
    invisible,
    possible,
    alternative,
    error,
    loss,
    drift,
    printedReadings,
    original,
    mismatch,
    representation,
  }
}
export type Solution = ReturnType<typeof solve>
export function fmt(x: number, p = 3) {
  return (Math.abs(x) < 0.5 * 10 ** -p ? 0 : x).toFixed(p).replace('-', '−')
}
export const vector = (pt: Triple, p = 3) => pt.map((x) => fmt(x, p)).join('，')
