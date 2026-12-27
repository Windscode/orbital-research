/** Public data files are relative to /data/sharad/. Traces and delay lines
 * are zero based here. The PDS Column is trace.index + 1. NadirLine and
 * FirstLine are already zero based in the surface-clutter archive. */
export type Match = {
  id: string
  index: number
  peakLine: number
  lat: number
  lon: number
  separationKm: number
  localDb: number
  smoothDb: number
}

export type RadarTrace = {
  index: number
  utc: string
  lat: number
  lon: number
  distanceKm: number
  nadirLine: number
  firstLine: number
  peakLine: number
  noiseLine: number
  signal: number
  noise: number
  /** Measured power at nadirLine − 3 through nadirLine + 3, inclusive. */
  gate: number[]
  /** Combined surface-clutter metric at those lines. Not calibrated power. */
  simGate: number[]
  /** Per-trace noise for the histogram, track-mean noise for the profile. */
  localDb: number
  trackDb: number
  smoothDb: number
  zero: Match | null
  moderate: Match | null
}

export type RadarComparison = {
  count: number
  /** Some adjacent VLR traces share their nearest comparison trace. */
  uniqueFootprints: number
  vlrMeanDb: number
  referenceMeanDb: number
  /** VLR1 minus the comparison, averaged only over paired traces. */
  gainDb: number
  medianSeparationKm: number
  maxSeparationKm: number
  segments: { id: string; startIndex: number; endIndex: number; count: number; gainDb: number }[]
}

type RadarMean = { signalDb: number; noiseDb: number; localDb: number }

export type RadarStudy = {
  version: number
  id: string
  date: string
  count: number
  lines: number
  stepUs: number
  noiseOffset: number
  smoothingWindow: number
  datumLine: number
  distanceKm: number
  startUtc: string
  endUtc: string
  meanNoise: number
  peakMeanDb: number
  paperGainDb: number
  /** Count for each selected offset from −3 to +3, inclusive. */
  peakOffsets: number[]
  histogram: {
    predicted: RadarMean
    optimized: RadarMean
    predicted267: RadarMean
    roundedUp: RadarMean
  }
  sensitivity: {
    /** Same VLR traces for both comparisons. */
    commonCount: number
    commonZeroDb: number
    commonModerateDb: number
    zero267Db: number
    moderate267Db: number
    zeroFullWindowDb: number
    moderateFullWindowDb: number
    zeroFullWindowCount: number
    moderateFullWindowCount: number
  }
  /** Pixel (x,y) spans traces 2x and 2x+1, lines firstLine+2y and
   * firstLine+2y+1. For a cursor use (index+0.5)/count and
   * (line-firstLine+0.5)/(lastLine-firstLine+1). Both images are previews. */
  preview: {
    radar: string
    clutter: string
    /** Same y datum, x aligned by paired VLR1 trace. For unavailable traces
     * the match is null. Per pixel, 0, 1, 2 matches give alpha 0, 128, 255. */
    zero: string
    moderate: string
    width: number
    height: number
    firstLine: number
    lastLine: number
    minDb: number
    maxDb: number
    clutterLog10Floor: number
    clutterLog10Max: number
  }
  profiles: {
    tracesPerFile: number
    firstLine: number
    lastLine: number
    files: string[]
    clipped: number
    totalSamples: number
  }
  comparisons: { zero: RadarComparison; moderate: RadarComparison }
  observations: {
    id: string
    rollDeg: number
    count: number
    startUtc: string
    endUtc: string
    meanNoise: number
  }[]
  sources: { title: string; url: string }[]
  method: string[]
  limits: string[]
}
export type Study = RadarStudy

const RECORD_BYTES = 152
const DAY = '2023-05-02T00:00:00Z'

/** Decode traces.bin. All binary fields are little endian, with an explicit
 * version and fixed record length. No network or DOM access. */
export function decodeRadar(bytes: ArrayBuffer): RadarTrace[] {
  const view = new DataView(bytes)
  const u16 = (p: number) => view.getUint16(p, true)
  const u32 = (p: number) => view.getUint32(p, true)
  const coord = (p: number) => view.getInt32(p, true) / 10000
  const f32 = (p: number) => view.getFloat32(p, true)
  if (view.byteLength < 12 || view.getUint32(0) !== 0x564c5231 || u16(4) !== 1 ||
      u16(6) !== RECORD_BYTES || u32(8) !== 6292 || view.byteLength !== 12 + u32(8) * RECORD_BYTES) {
    throw new Error('VLR1 逐迹文件的标识、版本或长度不符')
  }
  const match = (p: number): Match | null => u32(p) === 0 ? null : {
    id: String(u32(p)), index: u16(p + 4), peakLine: u16(p + 6),
    lat: coord(p + 8), lon: coord(p + 12), separationKm: f32(p + 16),
    smoothDb: f32(p + 20), localDb: f32(p + 24),
  }
  const midnight = Date.parse(DAY)
  return Array.from({ length: u32(8) }, (_, index) => {
    const p = 12 + index * RECORD_BYTES
    const nadirLine = u16(p + 16), firstLine = u16(p + 18)
    const peakLine = u16(p + 20), noiseLine = u16(p + 22)
    const gate = Array.from({ length: 7 }, (_, j) => f32(p + 40 + j * 4))
    const simGate = Array.from({ length: 7 }, (_, j) => f32(p + 68 + j * 4))
    const signal = gate[peakLine - nadirLine + 3], noise = f32(p + 24)
    if (peakLine - noiseLine !== 266 || !(signal > 0 && noise > 0 && Number.isFinite(signal + noise))
        || signal !== Math.max(...gate) || !simGate.every(v => v >= 0 && Number.isFinite(v))) {
      throw new Error('VLR1 回波位置或功率无效')
    }
    return {
      index, utc: new Date(midnight + u32(p)).toISOString(), lat: coord(p + 4), lon: coord(p + 8),
      distanceKm: f32(p + 12), nadirLine, firstLine, peakLine, noiseLine, signal, noise,
      gate, simGate, localDb: f32(p + 28), trackDb: f32(p + 32), smoothDb: f32(p + 36),
      zero: match(p + 96), moderate: match(p + 124),
    }
  })
}

export type RadarProfile = {
  index: number
  firstLine: number
  /** Quantized measured power relative to VLR1 mean noise. */
  db: Float32Array
  /** Display brightness in [0,1]. The simulation predicts delay, not S/N. */
  clutter: Float32Array
}

export function profilePath(study: RadarStudy, index: number) {
  if (!Number.isInteger(index) || index < 0 || index >= study.count) throw new RangeError('迹号越界')
  return study.profiles.files[Math.floor(index / study.profiles.tracesPerFile)]
}

/** Fetch profilePath(study, index) relative to /data/sharad/, then inflate
 * once per file. The view can cache this result while moving among traces. */
export async function inflateProfiles(bytes: ArrayBuffer): Promise<Uint8Array> {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/** Each trace contains all the radar bytes, followed by all the simulated
 * brightness bytes. Both are ordered from firstLine through lastLine. */
export function readProfile(study: RadarStudy, block: Uint8Array, index: number): RadarProfile {
  const { tracesPerFile, firstLine, lastLine } = study.profiles
  profilePath(study, index)
  const n = lastLine - firstLine + 1
  const start = index - index % tracesPerFile
  const offset = (index - start) * n * 2
  if (block.length !== Math.min(tracesPerFile, study.count - start) * n * 2) {
    throw new Error('VLR1 延迟剖面长度不符')
  }
  const db = new Float32Array(n), clutter = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    db[i] = block[offset + i] * 0.25 - 12
    clutter[i] = block[offset + n + i] / 255
  }
  return { index, firstLine, db, clutter }
}
