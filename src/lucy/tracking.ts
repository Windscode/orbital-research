import {
  add,
  angle,
  clamp,
  deg,
  lanes,
  matMul,
  matVec,
  norm,
  scale,
  transpose,
  unit,
  type V3,
  type Quat,
  type Matrix,
  type XY,
  type Geometry,
} from './imaging'
export type Lock = 'actual' | 'platform' | 'body'
export const locks = ['actual', 'platform', 'body'] as const
export const label: Record<Lock, string> = {
  actual: '飞行记录',
  platform: '冻结平台',
  body: '冻结机身',
}
const stride = 15
export const ifov = 4.9335e-6
export const halfAngle = Math.atan(ifov * 512) / deg
export const modelBasis: Matrix = [
  [0, 1, 0],
  [1, 0, 0],
  [0, 0, -1],
]
export function interpolateQuat(a: Float64Array, k: number, v: number) {
  const j = k + stride
  const dot =
    a[k] * a[j] +
    a[k + 1] * a[j + 1] +
    a[k + 2] * a[j + 2] +
    a[k + 3] * a[j + 3]
  const arc = Math.acos(Math.min(1, Math.abs(dot)))
  const left = arc > 1e-8 ? Math.sin((1 - v) * arc) / Math.sin(arc) : 1 - v
  const right =
    (dot < 0 ? -1 : 1) * (arc > 1e-8 ? Math.sin(v * arc) / Math.sin(arc) : v)
  const q = [0, 1, 2, 3].map((n) => left * a[k + n] + right * a[j + n])
  const len = Math.hypot(...q)
  return q.map((k) => k / len) as Quat
}
/** NAIF scalar-first quaternions; maps columns into the parent frame. */
const rotation = ([w, x, y, z]: Quat): Matrix => [
  [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + w * y)],
  [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
  [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)],
]
function turn(m: Matrix) {
  return (
    Math.atan2(
      Math.hypot(m[1][2] - m[2][1], m[2][0] - m[0][2], m[0][1] - m[1][0]),
      m[0][0] + m[1][1] + m[2][2] - 1,
    ) / deg
  )
}
export function decodeTrack(g: Geometry, bytes: ArrayBuffer) {
  const { sampleCount, cameraToIpp } = g.track
  const l = lanes(bytes)
  const rows = l.read(new Float64Array(sampleCount * stride))
  l.done()
  const time = (i: number) => rows[i * stride]
  const start = time(0),
    stop = time(sampleCount - 1)
  function interpolate(t: number) {
    let lo = 0,
      hi = sampleCount - 1
    while (hi - lo > 1) {
      const c = (lo + hi) >> 1
      if (time(c) <= t) lo = c
      else hi = c
    }
    const dt = time(hi) - time(lo)
    const v = clamp((t - time(lo)) / dt, 0, 1),
      u = 1 - v
    const p = lo * stride,
      q = hi * stride
    const r = [1, 2, 3].map(
      (i) =>
        rows[p + i] +
        (rows[q + i] - rows[p + i]) * v * v * (3 - 2 * v) +
        dt * v * (u * u * rows[p + i + 3] - v * u * rows[q + i + 3]),
    ) as V3
    return {
      r,
      body: rotation(interpolateQuat(rows, p + 7, v)),
      ipp: rotation(interpolateQuat(rows, p + 11, v)),
    }
  }
  const anchor = g.frames.find((f) => f.id === 3607)!
  const ref = interpolate(anchor.time)
  const B = modelBasis
  const view = matMul(B, transpose(ref.body))
  function sample(timeSec: number) {
    const t = clamp(timeSec, start, stop)
    const { r, body, ipp } = interpolate(t)
    const range = norm(r)
    const dir = unit(r)
    const swing: XY = [
      turn(matMul(body, transpose(ref.body))),
      turn(matMul(ipp, transpose(ref.ipp))),
    ]
    const target = matVec(view, dir)
    function point(mode: Lock) {
      const bus = mode === 'body' ? ref.body : body
      const platform = mode === 'platform' ? ref.ipp : ipp
      const cam = matMul(matMul(bus, platform), cameraToIpp)
      const boresight = matVec(cam, [0, 0, -1])
      const distance = angle(boresight, dir) / deg
      const axis = matVec(view, boresight)
      const [x, y, z] = matVec(transpose(cam), dir)
      const image: XY | null = z < 0 ? [x / (-z * ifov), y / (-z * ifov)] : null
      const inside = !!image && Math.max(...image.map(Math.abs)) <= 512
      const core = matMul(matMul(view, bus), transpose(B))
      const bench = matMul(B, platform)
      const attachment = matMul(matMul(bench, transpose(ref.ipp)), transpose(B))
      const origin = add([0, -0.179, -3.224], matVec(bench, [0, 0.404, 0.367]))
      return {
        cam,
        boresight,
        distance,
        axis,
        image,
        inside,
        core,
        attachment,
        origin: scale(matVec(core, origin), 0.42),
      }
    }
    return {
      t,
      range,
      r,
      target,
      swing,
      body,
      ipp,
      actual: point('actual'),
      platform: point('platform'),
      bodyHeld: point('body'),
    }
  }
  return { time, rows, interpolate, ref, anchor, sample, start, stop }
}
export type Flight = ReturnType<typeof decodeTrack>
export type Sample = ReturnType<Flight['sample']>
export const getView = (s: Sample, key: Lock) =>
  key === 'body' ? s.bodyHeld : s[key]
export function trackCsv(flight: Flight, g: Geometry) {
  const entries = [
    ...g.frames.map((f) => ({
      id: f.id as number | string,
      utc: f.utc,
      time: f.time,
    })),
    { id: 'CA', utc: g.closest.utc, time: 0 },
  ].sort((a, b) => a.time - b.time)
  return (
    [
      'id,utc,relative_s,range_km,x_km,y_km,z_km,body_change_deg,ipp_change_deg,' +
        locks.map((k) => k + '_deg,' + k + '_in_field').join(','),
      ...entries.map(({ id, utc, time }) => {
        const s = flight.sample(time)
        return [
          id,
          utc,
          time,
          s.range,
          ...s.r,
          ...s.swing,
          ...locks.flatMap((k) => [
            getView(s, k).distance,
            +getView(s, k).inside,
          ]),
        ].join(',')
      }),
    ].join('\n') + '\n'
  )
}
