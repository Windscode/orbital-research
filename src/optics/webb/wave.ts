export const detectorSize = 256,
  fftSize = 1024,
  halfChip = 160,
  chipWidth = 2 * halfChip + 1
export const samplingM = 6.603464 / detectorSize
type Pair = [number, number]
type Row = {
  file: string
  url: string
  utc: string
  obs: string
  bytes: number
  headerNm: number
  rmsNm: number
  hex: Record<string, number[]>
}
export type WaveMeta = {
  sources: [Row, Row]
  seconds: number
  pupil: number
  fft: number
  pupilM: number
  count: number
  sha256: string
  reference: string
  deltaRms: number
}
export type PhaseData = {
  labels: Uint8Array
  before: Float64Array
  after: Float64Array
  meta: WaveMeta
}
export type PhaseMode =
  | 'before'
  | 'after'
  | 'ideal'
  | 'swap'
  | 'restore'
  | 'piston'
  | 'planar'
export type WaveConfig = {
  mode: PhaseMode
  wave: number
  id: number
  piston: number
}
export const inputs = detectorSize ** 2
/** The unquantized float32 array in the archive is in micrometres. */
export function decodePhase(bytes: ArrayBuffer, meta: WaveMeta): PhaseData {
  if (
    bytes.byteLength !== inputs * 9 ||
    meta.pupil !== 256 ||
    meta.fft !== 1024 ||
    Math.abs(meta.pupilM - 6.603464) > 0.0000001
  )
    throw Error('Unexpected WSS grid')
  const source = new DataView(bytes),
    labels = new Uint8Array(bytes, 0, inputs)
  const before = new Float64Array(inputs),
    after = new Float64Array(inputs)
  let active = 0
  for (let i = 0; i < inputs; i++) {
    before[i] = source.getFloat32(inputs + 4 * i, true) * 1000
    after[i] = source.getFloat32(5 * inputs + 4 * i, true) * 1000
    if (!Number.isFinite(before[i] + after[i]) || labels[i] > 18)
      throw Error('Invalid WSS samples')
    if (labels[i]) active++
    else if (before[i] !== 0 || after[i] !== 0)
      throw Error('Unexpected samples outside the pupil')
  }
  if (active !== meta.count) throw Error('Pupil differs')
  return { labels, before, after, meta }
}
export function segmentFits(data: PhaseData) {
  const { labels, before, after } = data
  const group = Array.from({ length: 18 }, () => [] as number[])
  for (let i = 0; i < inputs; i++) if (labels[i]) group[labels[i] - 1].push(i)
  let total = 0
  const rows = group.map((indices, index) => {
    const n = indices.length
    if (n < 3) throw RangeError('Degenerate mask')
    let cx = 0,
      cy = 0,
      mean = 0,
      a = 0,
      b = 0,
      d = 0
    for (const i of indices) {
      cx += i % 256
      cy += i >> 8
      const delta = after[i] - before[i]
      mean += delta
      a += before[i] ** 2
      b += after[i] ** 2
      d += delta ** 2
    }
    cx /= n
    cy /= n
    mean /= n
    total += d
    let xx = 0,
      yy = 0,
      xy = 0,
      xz = 0,
      yz = 0
    for (const i of indices) {
      const x = (i % 256) - cx,
        y = (i >> 8) - cy,
        z = after[i] - before[i] - mean
      xx += x * x
      yy += y * y
      xy += x * y
      xz += x * z
      yz += y * z
    }
    const det = xx * yy - xy ** 2
    if (det <= 0) throw RangeError('Collinear mask')
    const dx = (xz * yy - yz * xy) / det,
      dy = (yz * xx - xz * xy) / det
    const value = (i: number) =>
      dx * ((i % 256) - cx) + dy * ((i >> 8) - cy) + mean
    const residualNm = Math.sqrt(
      indices.reduce((s, i) => s + (after[i] - before[i] - value(i)) ** 2, 0) /
        n,
    )
    return {
      id: index + 1,
      n,
      cx,
      cy,
      dx,
      dy,
      mean,
      value,
      residualNm,
      indices,
      weight: d,
      beforeNm: Math.sqrt(a / n),
      afterNm: Math.sqrt(b / n),
      changeNm: Math.sqrt(d / n),
    }
  })
  return rows.map((r) => ({ ...r, energy: r.weight / total }))
}
export type SegmentFit = ReturnType<typeof segmentFits>[number]
export function phaseMap(
  data: PhaseData,
  config: WaveConfig,
  fit?: SegmentFit,
) {
  const { before, after, labels } = data
  const { mode, id, piston } = config
  if (mode === 'before' || mode === 'after') return data[mode]
  if (mode === 'ideal') return new Float64Array(inputs)
  if (mode === 'planar' && fit?.id !== id) fit = segmentFits(data)[id - 1]
  const output = (mode === 'restore' ? after : before).slice()
  for (let i = 0; i < inputs; i++)
    if (labels[i] === id) {
      if (mode === 'planar') output[i] += fit!.value(i)
      else if (mode === 'piston') output[i] += piston
      else output[i] = mode === 'swap' ? after[i] : before[i]
    }
  return output
}
export function summary(opd: Float64Array, labels: Uint8Array, wave: number) {
  let re = 0,
    im = 0,
    total = 0,
    mean = 0,
    n = 0
  for (let i = 0; i < inputs; i++) {
    if (!labels[i]) continue
    const v = opd[i],
      phi = v * ((2 * Math.PI) / wave)
    re += Math.cos(phi)
    im += Math.sin(phi)
    total += v * v
    mean += v
    n++
  }
  mean /= n
  return {
    n,
    mean,
    rms: Math.sqrt(total / n),
    std: Math.sqrt(Math.max(0, total / n - mean ** 2)),
    central: (re * re + im * im) / (n * n),
  }
}

const N = fftSize
const order = new Uint16Array(N)
const cosine = new Float64Array(N / 2),
  sine = new Float64Array(N / 2)
for (let i = 0; i < N; i++) {
  order[i] = (order[i >> 1] >> 1) | ((i & 1) * (N / 2))
  if (i < N / 2) {
    cosine[i] = Math.cos((-2 * Math.PI * i) / N)
    sine[i] = Math.sin((-2 * Math.PI * i) / N)
  }
}
/** Negative-sign radix-2 DFT in place on pre-bit-reversed one-dimensional input. */
function transform(re: Float64Array, im: Float64Array) {
  for (let step = 1; step < N; step *= 2) {
    const stride = N / (2 * step)
    for (let base = 0; base < N; base += 2 * step)
      for (let j = 0; j < step; j++) {
        const a = base + j,
          b = a + step,
          t = j * stride
        const x = cosine[t] * re[b] - sine[t] * im[b],
          y = cosine[t] * im[b] + sine[t] * re[b]
        re[b] = re[a] - x
        im[b] = im[a] - y
        re[a] += x
        im[a] += y
      }
  }
}
export type ImageResult = {
  wave: number
  step: number
  peak: number
  peakXY: Pair
  total: number
  chip: Float64Array
}
export function at(p: ImageResult, x: number, y: number) {
  return Math.abs(x) > halfChip || Math.abs(y) > halfChip
    ? NaN
    : p.chip[(halfChip + y) * chipWidth + halfChip + x]
}
export function fraction(p: ImageResult, radiusArcsec: number) {
  if (radiusArcsec < 0 || radiusArcsec > halfChip * p.step)
    throw RangeError('Energy radius outside stored samples')
  const sq = (radiusArcsec / p.step) ** 2,
    r = Math.ceil(Math.sqrt(sq))
  let sum = 0
  for (let y = -r; y <= r; y++)
    for (let x = -r; x <= r; x++) if (x * x + y * y <= sq) sum += at(p, x, y)
  return sum / p.total
}
export function diffraction(
  opdNm: Float64Array,
  labels: Uint8Array,
  wave: number,
): ImageResult {
  if (
    opdNm.length !== inputs ||
    labels.length !== inputs ||
    wave < 700 ||
    wave > 5000 ||
    !Number.isFinite(wave)
  )
    throw RangeError('Invalid optical grid or wavelength')
  const re = new Float64Array(N),
    im = new Float64Array(N)
  const sx = new Float64Array(N * detectorSize),
    sy = new Float64Array(N * detectorSize)
  let n = 0
  for (let y = 0; y < detectorSize; y++) {
    re.fill(0)
    im.fill(0)
    for (let x = 0; x < detectorSize; x++) {
      const i = y * detectorSize + x
      if (!labels[i]) continue
      const phi = opdNm[i] * ((2 * Math.PI) / wave)
      re[order[x]] = Math.cos(phi)
      im[order[x]] = Math.sin(phi)
      n++
    }
    transform(re, im)
    sx.set(re, y * N)
    sy.set(im, y * N)
  }
  if (!n) throw RangeError('Empty pupil')
  const chip = new Float64Array(chipWidth * chipWidth)
  const norm = 1 / (n * n)
  let peak = -1,
    total = 0
  let peakXY: Pair = [0, 0]
  for (let x = 0; x < N; x++) {
    re.fill(0)
    im.fill(0)
    for (let y = 0; y < detectorSize; y++) {
      re[order[y]] = sx[y * N + x]
      im[order[y]] = sy[y * N + x]
    }
    transform(re, im)
    const j = x >= N / 2 ? x - N : x
    for (let y = 0; y < N; y++) {
      const k = y >= N / 2 ? y - N : y
      const v = (re[y] * re[y] + im[y] * im[y]) * norm
      if (v > peak) {
        peak = v
        peakXY = [j, k]
      }
      total += v
      if (Math.abs(j) <= halfChip && Math.abs(k) <= halfChip)
        chip[(k + halfChip) * chipWidth + j + halfChip] = v
    }
  }
  if (!Number.isFinite(total) || Math.abs((total * n) / N ** 2 - 1) > 1e-9)
    throw Error('Parseval energy check failed')
  return {
    wave,
    step: (wave * 1e-9 * 648000) / Math.PI / (N * samplingM),
    peak,
    peakXY,
    total,
    chip,
  }
}
