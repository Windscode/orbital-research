/** Numeric archive. All detector coordinates are zero-based pixel centres.
 * Local FITS line 0 goes at the top. The camera looks along instrument -Z.
 * See public/repro/pluto_lorri.py and docs/PLUTO_LORRI_V26.md. */
export type Position = [number, number]
export type Vec = [number, number, number]
export type FrameId = '75p' | '72p'
export type Pointing = 'state' | 'sky' | 'extra'
export const thresholds = [30, 40, 50, 60, 70] as const
export type Threshold = (typeof thresholds)[number]
export const size = 1024
export const scale = 16

export type Camera = {
  ref: Position
  a: number[]
  b: number[]
  focalPx: number
  focalMm: number
}
export type Star = {
  id: string
  mag: number
  ruwe: number
  observed: Position
  seed: Position
  peak: number
  predicted: Record<Pointing, Position>
}
export type Measurement = {
  centre: Position
  radius: number
  km: number
  keep: number
  rms: number
}
export type Exposure = {
  frame: FrameId
  stem: string
  product: string
  reqId: string
  file: string
  clock: string
  utc: string
  exposureMs: number
  et: number
  interval: [number, number] | null
  distanceKm: number
  lightTime: number
  phaseDeg: number
  solarAngle: number
  vectors: { state: Vec; sky?: Vec; extra?: Vec }
  bytes: number
  sha256: string
  quality32: number[]
  min: number
  max: number
  sigma: number
  stars: Star[]
  checks: (Measurement & { fraction: Threshold; fullKm: number })[]
}
export type Source = { url: string; bytes: number; sha256: string }
export type Manifest = {
  version: number
  radiusKm: number
  lens: Camera
  frames: Record<FrameId, Exposure>
  gaia: {
    query: string
    tap: string
    sourceSha256: string
    selectedSha256: string
    rows: number
  }
  sources: Record<string, Source>
}
export type Archive = {
  manifest: Manifest
  frame: Exposure
  camera: Camera
  dn: Float32Array // Missing (level 1 quality 32) is NaN, not a dark pixel.
}
function check(value: unknown): asserts value {
  if (!value) throw new Error('LORRI numeric archive mismatch')
}

export function decodeFrame(manifest: Manifest, id: FrameId, buffer: ArrayBuffer): Archive {
  const frame = manifest.frames[id],
    camera = manifest.lens
  check(manifest.version === 1 && frame.frame === id && frame.bytes === buffer.byteLength)
  check(camera.a.length === 7 && camera.b.length === 7 && camera.ref.every((a) => a === 511.5))
  check(frame.quality32.length === 34 && new Set(frame.quality32).size === 34)
  check(frame.stars.length === (id === '72p' ? 9 : 0) && !!frame.interval === (id === '72p'))
  const bytes = new Uint8Array(buffer),
    view = new DataView(buffer)
  check(String.fromCharCode(...bytes.subarray(0, 8)) === 'PLUTODN1')
  check(view.getUint16(8, true) === size && view.getUint16(10, true) === scale)
  const count = (size * size) / 16
  check(view.getUint32(12, true) === count)
  const widths = bytes.subarray(16, 16 + count)
  const counts = new Uint32Array(17),
    offsets = new Uint32Array(17)
  for (const w of widths) {
    check(w <= 16)
    counts[w]++
  }
  // In each bit-width section, the blocks follow the original raster order.
  let end = 16 + count
  for (let w = 1; w <= 16; w++) {
    offsets[w] = end
    end += counts[w] * 2 * w
  }
  check(end === bytes.length)
  const dn = new Float32Array(size * size)
  let pixel = 0,
    last = 0
  for (const w of widths) {
    if (pixel % size === 0) last = 0
    let pos = offsets[w],
      bits = 0,
      pool = 0
    const mask = (1 << w) - 1
    for (let j = 0; j < 16; j++) {
      while (bits < w) {
        pool |= bytes[pos++] << bits
        bits += 8
      }
      const diff = pool & mask
      pool >>>= w
      bits -= w
      last += (diff >>> 1) ^ -(diff & 1)
      dn[pixel++] = last / scale
    }
    offsets[w] = pos
  }
  for (const idx of frame.quality32) {
    check(Number.isInteger(idx) && idx >= 0 && idx < dn.length)
    dn[idx] = NaN
  }
  return { manifest, frame, camera, dn }
}
