export type Sol = 94 | 288
export interface Observation {
  record: number
  frame: number
  utc: string
  xyz: [number, number, number]
  distance: number
  scale: [number, number, number, number, number]
}
export interface Section {
  sol: Sol
  name: string
  dataSha256: string
  labelSha256: string
  file: string
  sha256: string
  records: Observation[]
  correction: number
  selfTest: number[]
  check: {
    record: number
    alignedSample: number
    rmsRatio: number[][]
    sampleMicro: number[]
    rmsMicro: number[]
  }
}
export type Archive = {
  version: number
  source: { doi: string; sha256: string; licence: string; url: string }
  sections: Record<Sol, Section>
  reference: { sha256: string; name: string; record: number }
  catalog: number[][]
}
export const width = 768,
  windowSize = 500,
  start = 85,
  stop = 565,
  stepNs = 2.5
export const referenceBin = 'reference-v27.bin'
export const file = (s: Sol) => 'sol-' + s + '-v27.bin'
export const geometry = {
  94: { count: 74, sample: 178, record: 11 },
  288: { count: 88, sample: 199, record: 64 },
} as const
export function realArray(bytes: ArrayBuffer, n: number) {
  if (bytes.byteLength !== n * 4) throw new RangeError('RoPeR data length')
  const view = new DataView(bytes)
  const value = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const x = view.getFloat32(i * 4, true)
    if (!Number.isFinite(x) || Math.abs(x) > 1)
      throw new RangeError('Expected normalized real values')
    value[i] = x
  }
  return value
}

function lag(ref: Float64Array, signal: Float64Array) {
  let position = 0,
    best = -1
  for (let i = -100; i <= 100; i++) {
    let num = 0
    const end = Math.min(windowSize, windowSize + i)
    for (let j = Math.max(i, 0); j < end; j++) num += ref[j] * signal[j - i]
    if (Math.abs(num) > best) {
      best = Math.abs(num)
      position = i
    }
  }
  return position
}

export function decode(meta: Archive, sol: Sol, samples: ArrayBuffer, refBuffer: ArrayBuffer) {
  const line = meta.sections[sol],
    n = geometry[sol].count
  if (
    meta.version !== 27 ||
    line.sol !== sol ||
    meta.catalog.length !== 109 ||
    line.file !== file(sol) ||
    line.records.length !== n ||
    line.selfTest.join(',') !== '1,65' ||
    meta.reference.record !== 1 ||
    meta.source.doi !== '10.6084/m9.figshare.29946872.v1'
  )
    throw new Error('Inconsistent RoPeR catalog')
  const ref = realArray(refBuffer, windowSize)
  const raw = realArray(samples, width * n)
  let last = -Infinity
  const offsets = line.records.map(({ record, frame, utc, distance, xyz, scale }, i) => {
    const prev = line.records[i - 1]
    const time = Date.parse(utc)
    const inc = i ? Math.hypot(...xyz.map((x, j) => x - prev.xyz[j])) : 0
    const expected = i + (i < 63 ? 2 : 3)
    if (
      !Number.isFinite(time) ||
      time <= last ||
      record !== expected ||
      frame !== record ||
      !Number.isFinite(distance) ||
      !Number.isFinite(inc) ||
      Math.abs(distance - (prev?.distance ?? 0) - inc) > 5e-6 ||
      (i > 0 && inc <= 0) ||
      scale.length !== 5 ||
      !scale.every(Number.isFinite) ||
      Math.abs(scale[2] - 1) > 1e-6 ||
      Math.abs(scale[3]) > 1 ||
      Math.abs(scale[4]) > 1
    )
      throw new Error('Inconsistent RoPeR telemetry')
    last = time
    const delta = lag(ref, raw.subarray(i * width, i * width + windowSize))
    if (delta !== line.correction || !(delta === 0 || delta === 1))
      throw new Error('RoPeR correlation check failed')
    return delta
  })
  return { meta, line, n, offsets, raw, ref, range: line.records[n - 1].distance }
}
export type Radar = ReturnType<typeof decode>
