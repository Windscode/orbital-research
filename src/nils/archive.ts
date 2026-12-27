/** SND 2024-442 v3. The public matrix has already been summed over time and
 * selected directions. It contains integer counts, not event times or mass in u. */
export const rows = 48,
  bins = 64,
  used = bins - 1
export type Calibration = {
  energyEV: number[]
  timeMultiplier: number[]
  startEfficiency: number[]
  stopEfficiency: number[]
  nominalDeg: number[]
  speedGF: number[]
  directions: number[]
  directionSamples: number[]
  summedGF: number
  startUtc: string
  endUtc: string
  referenceScans: number
  stepSeconds: number
  readmeScans: number
  readmeSeconds: number
  intervalCutoff: number
  responseSha256: string
  matrixSha256: string
  bundleSha256: string
  readmeSha256: string
  shape: number[]
  dtype: string
  species: string[]
  doi: string
}
export type Basis = Float64Array[]
export type Row = {
  e: number
  energy: number
  counts: number[]
  total: number
  retained: number
  basis: Basis
}
export type Product = { a: Calibration; data: Row[]; all: number; overflow: number }
export type PaperCurve = {
  relative: number[]
  matches: number
  pdfSha256: string
  row: number
  largestRoundingError: number
  source: string
}
/** A sensitivity test, never a replacement for the calibrated data.
 * Retain the v3 prefix's total probability and every coefficient after it.
 * Only the distribution within that prefix follows Fig. 6. */
export function withPaperCurve(row: Row, curve: PaperCurve, n: number): Row {
  if (
    row.e !== 25 ||
    curve.row !== 25 ||
    curve.matches !== 15 ||
    !Number.isInteger(n) ||
    n < 0 ||
    n > 17 ||
    curve.relative.length !== 17 ||
    curve.relative.some((v) => !(v > 0)) ||
    Math.abs(sum(curve.relative) - 1) > 1e-8
  )
    throw new Error('Invalid NILS figure comparison')
  if (!n) return row
  const electron = row.basis[0].slice()
  const factor = sum([...electron.slice(0, n)]) / sum(curve.relative.slice(0, n))
  for (let j = 0; j < n; j++) electron[j] = curve.relative[j] * factor
  return { ...row, basis: [electron, ...row.basis.slice(1)] }
}
export const label = (i: number) => String(i).padStart(2, '0')
export const clamped = (x: number, n: number) => Math.max(0, Math.min(n - 1, Math.round(x)))
export const sum = (a: number[]) => a.reduce((total, v) => total + v, 0)
function requireValue(ok: boolean) {
  if (!ok) throw new Error('Invalid NILS product')
}
export function decode(a: Calibration, csv: string, buffer: ArrayBuffer): Product {
  requireValue(
    a.shape.join(',') === '48,3,63' &&
      a.dtype === '<f8' &&
      buffer.byteLength === rows * 3 * used * 8,
  )
  requireValue(a.doi === '10.5878/v4sy-3t95' && a.species.join(',') === 'e-,H-,O-')
  for (const x of [a.energyEV, a.timeMultiplier, a.startEfficiency, a.stopEfficiency])
    requireValue(x.length === rows && x.every((n) => Number.isFinite(n) && n > 0))
  requireValue(
    a.speedGF.length === 8 &&
      a.nominalDeg.length === 8 &&
      a.directions.join(',') === '4,5,6,7,12,13,14,15' &&
      a.directionSamples.length === 16,
  )
  requireValue(
    Math.abs(sum(a.speedGF) - a.summedGF) < 1e-12 &&
      a.summedGF > 0 &&
      a.referenceScans === 171 &&
      a.stepSeconds === 0.03125 &&
      a.readmeSeconds === 43.3 &&
      Math.abs(a.intervalCutoff - 2.705543454) < 1e-8,
  )
  const [header, ...lines] = csv
    .trim()
    .split(/\r?\n/)
    .map((l) => l.trim().split(/\s+/))
  requireValue(
    header[0] === 'Energy(eV)' &&
      header.length === bins + 1 &&
      lines.length === rows &&
      header.slice(1).every((t, i) => t === 'M' + label(i)),
  )
  const view = new DataView(buffer)
  const data = lines.map((l, e) => {
    requireValue(l.length === bins + 1 && l.slice(1).every((x) => /^\d+$/.test(x)))
    const [energy, ...counts] = l.map(Number)
    // The last CSV label is 3.0 eV for a 2.946672 eV calibration centre.
    requireValue(
      (e === 47 ? energy === 3 : Math.abs(energy / a.energyEV[e] - 1) < 0.006) &&
        (e === 0 || a.energyEV[e] < a.energyEV[e - 1]) &&
        counts.every((x) => Number.isSafeInteger(x) && x >= 0),
    )
    const total = sum(counts),
      retained = total - counts[used]
    requireValue(retained > 0)
    const basis = Array.from({ length: 4 }, (_, k) => {
      const x = new Float64Array(used)
      for (let j = 0; j < used; j++)
        x[j] = k === 3 ? 1 / used : view.getFloat64(((e * 3 + k) * used + j) * 8, true)
      requireValue(
        x.every((z) => Number.isFinite(z) && z >= 0) && Math.abs(sum([...x]) - 1) < 1e-10,
      )
      return x
    })
    return { e, energy, counts, total, retained, basis }
  })
  const all = sum(data.map((row) => row.total)),
    overflow = sum(data.map((row) => row.counts[used]))
  requireValue(all === 58510 && overflow === 977)
  return { a, data, all, overflow }
}

/** Eq. 20 of Canu-Blot et al. (2025) has a lower validity bound of 60 eV.
 * Do not assign a single corrected angle below the bound. */
export function corrected(energy: number, nominal: number) {
  return energy > 60 ? (nominal * (energy + 2) + 300) / (energy + 30) : null
}
export type Exposure = 'code' | 'steps' | 'readme'
export function exposure(a: Calibration, which: Exposure) {
  // seconds per direction multiplied by the SUM of the eight geometric
  // factors. For sample counts the weights and their units must stay paired.
  const n = a.directions.map((i) => a.directionSamples[i])
  const seconds = n.map((t) =>
    which === 'code'
      ? a.referenceScans * a.stepSeconds
      : which === 'steps'
        ? t * a.stepSeconds
        : a.readmeSeconds / n.length,
  )
  const collected = sum(seconds)
  const acceptance = sum(seconds.map((t, i) => t * a.speedGF[i]))
  return { seconds, collected, acceptance }
}
export function differential(
  count: number,
  energy: number,
  efficiency: number,
  acceptance: number,
) {
  return count / (2 * energy * efficiency * acceptance)
}
/** Inverse of (floor(t_ns/1600 * 2^16) * ETOF) >> 18, capped at M63.
 * End is exclusive; M63 extends through the electronics limit. */
export function timeBounds(multiplier: number, mass: number) {
  const edge = (m: number) =>
    Math.max(3, (Math.ceil((m * 2 ** 18) / multiplier) * 1600) / 2 ** 16)
  return { from: edge(mass), until: mass === used ? 1600 : edge(mass + 1) }
}
