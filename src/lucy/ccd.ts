import { lanes, type Payload } from './imaging'

type Comparison = { n: number; peak: number; mismatches: number; rms: number }
export type Calibration = {
  tests: {
    id: number
    sci: string
    raw: string
    commandMs: number
    exposureMs: number
    level: number
    darkCount: number
    version: string
    saturated: number
    negative: number
    signal: Comparison
    error: Comparison
    sis: Comparison
  }[]
  dictionary: number
  clip: number[][]
  offset: number
  gain: number
  readNoise: number
  frameMs: number
  inputs: Payload
  references: Payload[]
}
export const height = 1024,
  rawWidth = 1028,
  blockWidth = 64
export type Settings = {
  transfer: number
  flat: boolean
  twice: boolean
  fill: boolean
}
export const baseline: Settings = {
  transfer: 100,
  flat: true,
  twice: false,
  fill: true,
}

function darkColumns(raw: Uint16Array, offset: number) {
  let values = Array.from(
    { length: height * 4 },
    (_, k) => raw[(k >> 2) * rawWidth + (k % 4)],
  ).sort((a, b) => a - b)
  const trace: number[][] = []
  for (;;) {
    const n = values.length
    if (!n) throw RangeError('No dark-column measurements')
    const avg = values.reduce((a, b) => a + b, 0) / n
    const std = Math.sqrt(values.reduce((a, b) => a + (b - avg) ** 2, 0) / n)
    const median = (values[(n - 1) >> 1] + values[n >> 1]) / 2
    trace.push([n, median, std, avg])
    const next = values.filter((x) => Math.abs(x - median) <= 3 * std)
    if (next.length === n) return { level: avg + offset, trace }
    values = next
  }
}
export function decodeCcd(c: Calibration, bytes: ArrayBuffer) {
  const reader = lanes(bytes)
  const raw = reader.read(new Uint16Array(rawWidth * height))
  const dictionary = reader.read(new Float32Array(c.dictionary))
  const indices = reader.read(new Uint16Array(height * height))
  const flat = reader.read(new Float32Array(height * height))
  const quality = reader.read(new Uint8Array(height * height))
  reader.done()
  const bias = Float32Array.from(indices, (i) => dictionary[i])
  const t = c.tests.find((t) => t.id === 3607)!
  const { level, trace } = darkColumns(raw, c.offset)
  if (Math.abs(level - t.level) > 1e-10)
    throw Error('Dark column level differs from archive')
  return { raw, bias, flat, quality, level, trace, c, t }
}
export type Detector = ReturnType<typeof decodeCcd>
export function decodeTile(number: number, bytes: ArrayBuffer) {
  const r = lanes(bytes)
  const dn = r.read(new Float32Array(height * blockWidth))
  const uncertainty = r.read(new Float32Array(height * blockWidth))
  r.done()
  return { number, dn, uncertainty }
}
export type Tile = ReturnType<typeof decodeTile>
export function columnModel(d: Detector, s: Settings) {
  const { raw, level, bias, c, t } = d
  const dark = level + (s.twice ? c.offset : 0)
  const dt = ((c.frameMs / height) * s.transfer) / 100
  const T = t.exposureMs
  const scale = T / (T - dt)
  const sample = (x: number, y: number) =>
    raw[y * rawWidth + x + 4] - dark - bias[y * height + x]
  const sums = new Float64Array(height)
  const smear = new Float64Array(height)
  // Accumulate down each column in row order. The first two rows can
  // contribute substitutes to the sum, never to the comparison count.
  for (let y = 0; y < height; y++) {
    const row = s.fill && y < 2 ? 2 : y
    for (let x = 0; x < height; x++) sums[x] += sample(x, row)
  }
  for (let x = 0; x < height; x++)
    smear[x] = (dt * sums[x]) / (T + (height - 1) * dt)
  function signal(x: number, y: number) {
    const k = y * height + x
    if (d.quality[k] !== 0) return NaN
    return ((sample(x, y) - smear[x]) * scale) / (s.flat ? d.flat[k] : 1)
  }
  return { d, s, dark, dt, T, scale, sums, smear, signal, sample }
}
export type ColumnModel = ReturnType<typeof columnModel>
export function flagNames(flags: number) {
  return (
    [
      [4, '已知缺陷'],
      [16, '饱和'],
      [32, '缺测'],
    ]
      .filter(([bit]) => (flags & Number(bit)) !== 0)
      .map((p) => p[1])
      .join('、') || '有效'
  )
}
export function evaluatePixel(
  m: ColumnModel,
  x: number,
  y: number,
  tile?: Tile,
) {
  const { d, s } = m
  const i = y * height + x
  const raw = d.raw[y * rawWidth + x + 4],
    bias = d.bias[i],
    flat = d.flat[i],
    flag = d.quality[i]
  const measured = m.sample(x, y),
    smear = m.smear[x],
    dn = m.signal(x, y)
  const divisor = s.flat ? flat : 1
  function noise(p: number) {
    return (
      Math.sqrt(p / d.c.gain + d.c.readNoise ** 2 + (0.005 * p) ** 2) / divisor
    )
  }
  const input = dn > 0 ? dn : 1
  const sigma = flag === 0 ? noise(input) : NaN
  const sis = flag === 0 && measured >= 0 ? noise(measured) : NaN
  const j = y * blockWidth + (x % blockWidth)
  const valid = tile?.number === Math.floor(x / blockWidth) && flag === 0
  const official = valid ? tile.dn[j] : NaN
  const error = valid ? tile.uncertainty[j] : NaN
  return {
    x,
    y,
    raw,
    bias,
    measured,
    smear,
    flat,
    flag,
    dn,
    official,
    error,
    sigma,
    sis,
    input: flag === 0 ? input : NaN,
  }
}
export function compareColumn(m: ColumnModel, x: number, tile: Tile) {
  const rows = Array.from({ length: height }, (_, y) =>
    evaluatePixel(m, x, y, tile),
  )
  let n = 0,
    negative = 0,
    error = 0,
    mismatches = 0,
    uncertainty = 0,
    max = 0
  for (const r of rows) {
    if (r.flag !== 0) continue
    n++
    if (r.dn < 0) negative++
    if (Math.fround(r.dn) !== r.official) mismatches++
    if (Math.fround(r.sigma) !== r.error) uncertainty++
    const e = r.dn - r.official
    max = Math.max(max, Math.abs(e))
    error += e * e
  }
  return {
    rows,
    n,
    negative,
    mismatches,
    uncertainty,
    rms: Math.sqrt(error / n),
    max,
  }
}
export function columnCsv(
  m: ColumnModel,
  report: ReturnType<typeof compareColumn>,
) {
  const { s } = m
  return (
    [
      'exposure,x0,y0,raw_x0,quality,raw_counts,level_dn,superbias_dn,flat,apply_flat,fill_rows,transfer_pct,transfer_step_ms,Pmeas_dn,smear_dn,result_dn,pds_dn,sigma_input_dn,sigma_dn,pds_uncertainty_dn,sis_pmeas_dn',
      ...report.rows.map((r) =>
        [
          3607,
          r.x,
          r.y,
          r.x + 4,
          r.flag,
          r.raw,
          m.dark,
          r.bias,
          r.flat,
          +s.flat,
          +s.fill,
          s.transfer,
          m.dt,
          r.flag ? NaN : r.measured,
          m.smear[r.x],
          r.dn,
          r.official,
          r.input,
          r.sigma,
          r.error,
          r.sis,
        ]
          .map((v) => (Number.isFinite(v) ? v : ''))
          .join(','),
      ),
    ].join('\n') + '\n'
  )
}
