export type Vec = [number, number, number]
export type Band = 0 | 1 | 2
export type Timing = 'label' | 'bias' | 'ik' | 'early' | 'late'
export const timings: Timing[] = ['label', 'bias', 'ik', 'early', 'late']
export const labels: Record<Timing, string> = {
  label: '原始标签',
  bias: '只改起点',
  ik: '仪器核',
  early: '再早 20 ms',
  late: '再晚 20 ms',
}
export const bands: Band[] = [0, 1, 2]
export const colour = ['蓝', '绿', '红'] as const
export const names = ['B', 'G', 'R']
export const numberOfFrames = 28
export const width = 402,
  height = 32,
  bandStride = width * height
export const frameStride = 3 * bandStride
export const scanBytes = numberOfFrames * frameStride
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
export type Pose = {
  utc: string
  dt: number
  centre: Vec
  light: number
  toBody: number[]
  sun: Vec
  rpm: number
}
export type Camera = {
  focalMm: number
  pixelMm: number
  k1: number
  k2: number
  cx: number
  cy: Vec
  bias: number
  intervalBias: number
}
type Channel = {
  pairs: [number, number, number, number][]
  lo: number
  hi: number
  testMiss: number
}
export type Source = { name: string; url: string; bytes: number; sha256: string }
export interface Index {
  version: number
  product: string
  reduced: string
  created: string
  credits: string
  camera: Camera
  inputs: Source[]
  times: {
    start: string
    stop: string
    clock: string
    tickDiffMs: number
    interval: number
    exposureMs: number
    radius: number
    altitude: number
    midAltitude: number
    poses: Record<Timing, Pose[]>
  }
  channels: Channel[]
  profiles: number
  bytes: number
  sha256: string
  expected: Record<Timing, number>
  sincpt: {
    controls: { i: number; b: Band; x: number; y: number; q: Vec }[]
    points: (Vec | null)[]
  }
}
export type Strip = { i: number; b: Band; y: number; seed: number; codes: Uint8Array }
export interface Data extends Index {
  strips: Strip[]
  scan: Uint8Array
  rdr: Int16Array[]
}

export function linear(c: number) {
  return (
    c +
    Math.max(0, c - 23) +
    2 * Math.max(0, c - 43) +
    4 * Math.max(0, c - 89) +
    8 * Math.max(0, c - 184) +
    16 * Math.max(0, c - 209)
  )
}
function check(test: boolean) {
  if (!test) throw Error('Unexpected JunoCam table')
}
export function decode(index: Index, bytes: ArrayBuffer): Data {
  check(
    index.version === 1 &&
      index.product === 'JNCE_2021158_34C00003_V01' &&
      index.reduced === 'JNCR_2021158_34C00003_V01',
  )
  check(
    bytes.byteLength === index.bytes &&
      index.bytes === scanBytes + index.profiles * 70 &&
      index.profiles === 733,
  )
  check(
    index.channels.length === 3 &&
      index.times.radius === 2631.2 &&
      index.camera.cy.length === 3,
  )
  check(index.sincpt.controls.length === 5 && index.sincpt.points.length === index.profiles)
  for (const mode of timings) {
    const poses = index.times.poses[mode]
    check(
      poses.length === numberOfFrames &&
        poses.every(
          (p, i) =>
            p.toBody.length === 9 &&
            p.centre.length === 3 &&
            p.sun.length === 3 &&
            p.light > 0.01 &&
            p.light < 0.03 &&
            p.rpm > 1.9 &&
            p.rpm < 2.1 &&
            p.dt >= 0 &&
            (!i || p.dt > poses[i - 1].dt),
        ),
    )
  }
  const scan = new Uint8Array(bytes, 0, scanBytes)
  const rdr = index.channels.map((c) => {
    const lut = new Int16Array(256).fill(-1)
    let train = 0,
      verify = 0
    for (const [code, r, n, m] of c.pairs) {
      check(lut[code] === -1 && r >= 0 && r < 10000 && n >= 0 && m >= 0)
      lut[code] = r
      train += n
      verify += m
    }
    check(train === 2953216 && verify === train)
    return lut
  })
  const strips: Strip[] = []
  const table = new DataView(bytes)
  for (let k = scanBytes; k < index.bytes; k += 70) {
    const i = table.getUint8(k),
      b = table.getUint8(k + 1) as Band,
      y = table.getUint8(k + 2),
      seed = table.getUint16(k + 3, true)
    check(i < 28 && b < 3 && y % 8 === 3 && y < 128 && seed >= 55 && seed <= 1597)
    const codes = new Uint8Array(bytes, k + 5, 65)
    check(codes[32] >= 30 && codes[33] >= 30 && codes[34] >= 30)
    strips.push({ i, b, y, seed, codes })
  }
  return { ...index, scan, rdr, strips }
}
export function offset(i: number, b: Band, x: number, y: number) {
  const u = clamp(Math.round((x - 25) / 4), 0, width - 1)
  const v = clamp(Math.round((y - 3) / 4), 0, height - 1)
  return i * frameStride + b * bandStride + v * width + u
}
export function sample(a: Data, idx: number) {
  if (idx < 0 || idx >= scanBytes) return null
  const i = Math.floor(idx / frameStride),
    b = (Math.floor(idx / bandStride) % 3) as Band
  const x = 25 + 4 * (idx % width),
    y = 3 + 4 * Math.floor((idx % bandStride) / width)
  const code = a.scan[idx]
  return {
    i,
    b,
    x,
    y,
    code,
    raw: linear(code),
    rdr: a.rdr[b][code],
    row: i * 384 + b * 128 + y,
  }
}
