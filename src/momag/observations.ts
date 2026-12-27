// Mission Source Data, Figure 2. Times are relative to the event at
// 2021-12-23 23:07:45 UTC, not to the first record of either spacecraft.
export const epoch = 1640300865000
export const limit = 165000
export const count = 782
export const jsonPath = '/data/momag/event.json'
export const eventHash = 'bc98f27b774664122d34c85887355bc57c5e9da794f9ed307f852ac894216e9d'
export const originalHash = '6be961e9edede985976cdfbe0a2a76344c4eff987a3a6dea58d58f2a6f4242da'
export const referenceNames = {
  empirical: '经验模型',
  nocf: '模拟 · 无地壳场',
  cf: '模拟 · 含地壳场',
}
export type Reference = keyof typeof referenceNames
export type Pairing = 'utc' | 'row'
export type MavenFrame = 'mso' | 'sc' | 'py' | 'my'
export type View = {
  index: number
  reference: Reference
  pairing: Pairing
  corrected: boolean
  frame?: MavenFrame
}
export type Triple = [number, number, number]
export type Station = { time: number; field: Triple | null; angle: number | null }
export type Row = {
  tw: Station
  mv: Station
  published: number | null
  empirical: number | null
  cf: number
  nocf: number
}
export type Reading = {
  mv: Station
  tw: Station
  twIndex: number
  time: number
  offset: number
  reference: number | null
  mse: number | null
  residual: number | null
}
export type Interval = {
  before: number
  after: number
  t0: number
  t1: number
  a: number
  b: number
}
type Archive = {
  schema: string
  epochMs: number
  crustalLimitMs: number
  source: {
    doi: string
    license: string
    sha256: string
    archive: string
    bytes: number
    methods: string[]
  }
  checks: {
    missingTW1: number[]
    rowMseRmsDeg: number
    axisTestRmsDeg_direct_crossed: Record<string, [number, number]>
  }
  rows: Array<Array<number | null>>
}
export type EventData = { measurements: Row[]; archive: Archive }
const degrees = 180 / Math.PI
export const bearing = (x: number) => ((x % 360) + 360) % 360
export const wrap = (x: number) => bearing(x + 180) - 180
// The +Z axis plots upward and +Y right. Bx does not enter this angle.
export function clockAngle(v: Triple | null) {
  if (!v || (!v[1] && !v[2])) return null
  return bearing(Math.atan2(v[1], v[2]) * degrees)
}
function station(time: number, field: Triple | null): Station {
  return { time, field, angle: clockAngle(field) }
}
function requireValid(test: unknown): asserts test {
  if (!test) throw Error('Invalid Tianwen-1/MAVEN chart data')
}
const micro = (x: number | null) => (x === null ? null : x / 1e6)
export function decode(raw: unknown): EventData {
  const archive = raw as Archive
  requireValid(
    archive?.schema === 'momag-1' &&
      archive.epochMs === epoch &&
      archive.crustalLimitMs === limit,
  )
  requireValid(
    archive.source?.sha256 === originalHash &&
      archive.source.doi === '10.1038/s41467-026-76861-1',
  )
  requireValid(
    archive.source.archive ===
      'https://pmc-oa-opendata.s3.amazonaws.com/PMC13494003.1/41467_2026_76861_MOESM3_ESM.zip',
  )
  requireValid(
    archive.source.license === 'https://creativecommons.org/licenses/by/4.0/' &&
      Array.isArray(archive.source.methods) &&
      archive.source.methods.length === 3 &&
      archive.source.methods.every((v) => /^10[.][0-9]+\/[a-zA-Z0-9.-]+$/.test(v)),
  )
  requireValid(Array.isArray(archive.rows) && archive.rows.length === count)
  let prior = -345510
  const measurements: Row[] = archive.rows.map((row, i) => {
    requireValid(
      Array.isArray(row) &&
        row.length === 12 &&
        row.every((v) => v === null || (Number.isSafeInteger(v) && Math.abs(v) < 360e6)),
    )
    const [t, x, y, z, m, b, c, d, p, q, r, s] = row
    requireValid(
      t === -344121 + i * 1000 &&
        m !== null &&
        (i === 0 ? m === prior : Math.abs(m - prior - 1000) <= 1),
    )
    requireValid(
      (x === null) === (y === null) &&
        (x === null) === (z === null) &&
        [x, y, z].every((v) => v === null || Math.abs(v) < 1e5),
    )
    requireValid(
      b !== null && c !== null && d !== null && [b, c, d].every((v) => Math.abs(v) < 1e4),
    )
    requireValid(r !== null && s !== null && (p === null) === (q === null))
    prior = m
    return {
      tw: station(
        t,
        x === null || y === null || z === null ? null : [x / 1e3, y / 1e3, z / 1e3],
      ),
      mv: station(m, [Math.fround(b / 100), Math.fround(c / 100), Math.fround(d / 100)]),
      published: micro(p),
      empirical: micro(q),
      cf: r / 1e6,
      nocf: s / 1e6,
    }
  })
  requireValid(measurements.filter((r) => r.tw.field === null).length === 11)
  const guide = series(measurements, 'utc', 'empirical')
  for (const [i, v] of guide.entries()) {
    const source = measurements[i].published
    requireValid(
      v.mse === null
        ? source === null
        : source !== null && Math.abs(wrap(v.mse - source)) <= 0.50001e-6,
    )
  }
  return { measurements, archive }
}
export function closest(rows: Row[], time: number, which: 'mv' | 'tw' = 'mv') {
  if (!rows.length) throw Error('No timestamps')
  let a = 0,
    b = rows.length - 1
  while (a < b) {
    const mid = (a + b) >> 1
    if (rows[mid][which].time < time) a = mid + 1
    else b = mid
  }
  if (a > 0 && time - rows[a - 1][which].time <= rows[a][which].time - time) return a - 1
  return a
}
export function series(rows: Row[], pairing: Pairing, reference: Reference): Reading[] {
  return rows.map((r, index) => {
    const time = r.mv.time
    const twIndex = pairing === 'row' ? index : closest(rows, time, 'tw')
    // Never search for the nearest *valid* value. Match actual timestamps
    // first and retain both the offset and any gap at the selected index.
    const tw = rows[twIndex].tw
    const a = tw.angle,
      b = r.mv.angle
    // With Vsw parallel to -X, E = -Vsw × BIMF. +Z_MSE points at
    // azimuth alpha - 90 degrees in the fixed MSO plane.
    const mse = a === null || b === null ? null : bearing(b - a + 90)
    const ref = r[reference]
    return {
      mv: r.mv,
      tw,
      twIndex,
      time,
      offset: tw.time - time,
      reference: ref,
      mse,
      residual: mse === null || ref === null ? null : wrap(mse - ref),
    }
  })
}
export function firstFalling(readings: Pick<Reading, 'time' | 'residual'>[]): Interval | null {
  for (let i = 1; i < readings.length; i++) {
    const { time: t0, residual: a } = readings[i - 1]
    const { time: t1, residual: b } = readings[i]
    if (
      t0 < 0 ||
      t1 <= t0 ||
      t1 - t0 > 1002 ||
      a === null ||
      b === null ||
      a <= 0 ||
      b > 0 ||
      a - b >= 180
    )
      continue
    return { before: i - 1, after: i, t0, t1, a, b }
  }
  return null
}
export function agreement(trace: Reading[], rows: Row[]) {
  let s = 0,
    n = 0,
    max = 0
  for (const [i, current] of trace.entries()) {
    const author = rows[i].published
    if (author === null || current.mse === null) continue
    const err = wrap(current.mse - author)
    s += err * err
    max = Math.max(max, Math.abs(err))
    n++
  }
  return { n, rms: n ? Math.sqrt(s / n) : null, max: n ? max : null }
}
// Equation (3) in Lin et al. (2026). The sign follows the authors’ +X
// timing convention, not an extra delay applied to the raw samples.
export const propagation = (2.13 * 3390) / 339 - (0.36 * 3390) / 123
export const timeText = (time: number) => new Date(epoch + time).toISOString().slice(11, 23)
export const signed = (n: number, d = 1) =>
  (n < 0 ? '−' : n > 0 ? '+' : '') + Math.abs(n).toFixed(d)
export const angleText = (v: number | null, d = 1) => (v === null ? '缺测' : v.toFixed(d) + '°')
export function readView(hash: string): View {
  const p = new URLSearchParams(hash.split('?')[1])
  const row = p.get('row') ?? '',
    label = p.get('ref'),
    frame = p.get('frame')
  return {
    index: /^\d{1,4}$/.test(row) ? Math.max(0, Math.min(count - 1, Number(row) - 1)) : 355,
    reference: label === 'cf' || label === 'nocf' ? label : 'empirical',
    pairing: p.get('pair') === 'row' ? 'row' : 'utc',
    corrected: p.get('corr') === '1',
    ...(frame === 'mso' || frame === 'sc' || frame === 'py' || frame === 'my' ? { frame } : {}),
  }
}
export function address(view: View, old = '') {
  const p = new URLSearchParams(old.split('?')[1])
  p.set('view', 'momag')
  for (const k of ['row', 'pair', 'ref', 'corr', 'frame']) p.delete(k)
  if (view.index !== 355) p.set('row', String(view.index + 1))
  if (view.pairing !== 'utc') p.set('pair', 'row')
  if (view.reference !== 'empirical') p.set('ref', view.reference)
  if (view.corrected) p.set('corr', '1')
  if (view.frame) p.set('frame', view.frame)
  return '#/research?' + p
}
