/** Reconstructed CK rotations. Time within this study is elapsed UTC
 * milliseconds. There is no leap second in this interval. Never map a
 * uniformly spaced column index to a time without consulting GEOM. */
import type { RadarTrace } from './radar'

export type Quat = [number, number, number, number]
export type V3 = [number, number, number]
export type Attitude = [Quat, Quat, Quat, Quat]
export type RollStudy = {
  version: number
  sources: Record<string, string>
  coverage: number[]
  fromUtc: string
  toUtc: string
  timeUnit: 'us'
  recordCounts: number[]
  betweenCount: number
  maxBetweenDeg: number[]
  order: 'xyzw'
  frames: string[]
  rotationScale: number
  streams: number[][][]
  shadow: { any: [string, string]; full: [string, string] }
  hiriseAxis: V3
  radar: {
    geometry: string
    count: number
    begin: string
    end: string
    maxAbs: V3
    mean: V3
    maxRotationDeg: number[]
    maxUniformDeg: number[]
    maxUniformColumn: number[]
    rmsRotationDeg: number[]
    check: {
      column: number
      utc: string
      quaternions: Attitude
      spiceMinusGeom: V3
    }[]
  }
}
export type FlightRecord = {
  data: RollStudy
  origin: number
  duration: number
  any: [number, number]
  full: [number, number]
  samples: { us: number[]; q: Quat[] }[]
  times: number[]
}

export const clamp = (n: number, lo: number, hi: number) =>
  Math.min(Math.max(n, lo), hi)
const normalize = (a: number[]): Quat => {
  const k = Math.hypot(...a)
  if (!Number.isFinite(k) || k === 0) throw new Error('姿态四元数无效')
  return [a[0] / k, a[1] / k, a[2] / k, a[3] / k]
}

export function decodeFlight(
  data: RollStudy,
  traces: RadarTrace[],
): FlightRecord {
  const origin = Date.parse(data.fromUtc),
    duration = Date.parse(data.toUtc) - origin
  const times = traces.map((t) => Date.parse(t.utc) - origin)
  const pair = (items: string[]) =>
    items.map((t) => Date.parse(t) - origin) as [number, number]
  const any = pair(data.shadow.any),
    full = pair(data.shadow.full)
  const ordered = [0, any[0], full[0], ...times, full[1], any[1], duration]
  if (
    data.version !== 1 ||
    data.order !== 'xyzw' ||
    data.frames.join() !== 'MRO_SPACECRAFT,MRO_SAPX,MRO_SAMX,MRO_HGA' ||
    data.streams.length !== 4 ||
    data.timeUnit !== 'us' ||
    !times.length ||
    times.length !== data.radar.count ||
    times[0] !== Date.parse(data.radar.begin) - origin ||
    times.at(-1) !== Date.parse(data.radar.end) - origin ||
    ordered.some(
      (t, i) => !Number.isFinite(t) || (i > 0 && t <= ordered[i - 1]),
    )
  )
    throw new Error('雷达与姿态时间轴不一致')
  const samples = data.streams.map((stream) => {
    const us = stream.map((row) => row[0])
    if (
      us[0] !== 0 ||
      us.at(-1) !== duration * 1000 ||
      us.some((t, i) => !Number.isSafeInteger(t) || (i > 0 && t <= us[i - 1]))
    )
      throw new Error('姿态时间戳不连续')
    const q = stream.map((row) => {
      if (
        row.length !== 5 ||
        Math.abs(Math.hypot(...row.slice(1)) / data.rotationScale - 1) > 2e-8
      )
        throw new Error('姿态记录不完整')
      return normalize(row.slice(1))
    })
    return { us, q }
  })
  return { data, duration, origin, any, full, times, samples }
}

export function slerp(a: Quat, b: Quat, t: number): Quat {
  const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]
  const angle = Math.acos(Math.min(Math.abs(dot), 1))
  const w = (f: number) =>
    angle < 1e-5 ? f : Math.sin(f * angle) / Math.sin(angle)
  const p = w(1 - t),
    q = w(t) * (dot < 0 ? -1 : 1)
  return normalize(a.map((v, j) => v * p + b[j] * q))
}
export function interpolate(f: FlightRecord, ms: number): Attitude {
  const t = clamp(ms, 0, f.duration) * 1000
  return f.samples.map(({ us, q }) => {
    let lo = 0,
      hi = us.length - 1
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1
      if (us[m] > t) hi = m
      else lo = m
    }
    if (t === us[lo]) return q[lo]
    if (t === us[hi]) return q[hi]
    return slerp(q[lo], q[hi], (t - us[lo]) / (us[hi] - us[lo]))
  }) as Attitude
}

export function nearestTrace(times: number[], ms: number) {
  if (!Number.isFinite(ms) || ms < times[0] || ms > times[times.length - 1])
    return -1
  let lo = 0,
    hi = times.length - 1
  while (lo < hi) {
    const k = (lo + hi) >> 1
    if (times[k] < ms) lo = k + 1
    else hi = k
  }
  return lo > 0 && ms - times[lo - 1] <= times[lo] - ms ? lo - 1 : lo
}

/** Rotate a local unit vector into the parent coordinate system. */
export function apply([x, y, z, w]: Quat, [a, b, c]: V3 = [0, 0, 1]): V3 {
  const tx = 2 * (y * c - z * b),
    ty = 2 * (z * a - x * c),
    tz = 2 * (x * b - y * a)
  return [
    a + w * tx + y * tz - z * ty,
    b + w * ty + z * tx - x * tz,
    c + w * tz + x * ty - y * tx,
  ]
}

export function eclipse(f: FlightRecord, ms: number) {
  return f.full[0] <= ms && ms <= f.full[1]
    ? '本影'
    : f.any[0] <= ms && ms <= f.any[1]
      ? '半影'
      : '日照'
}
export function iso(f: FlightRecord, ms: number) {
  return new Date(f.origin + Math.round(ms)).toISOString()
}
export const clockText = (f: FlightRecord, ms: number, milli = false) =>
  iso(f, ms).slice(11, milli ? 23 : 19)
export const fixedUtc = (date: string) => date.slice(11, 23)

const deg = 180 / Math.PI
const acos = (x: number) => deg * Math.acos(clamp(x, -1, 1))
/** These angles define the displayed reference, not operations telemetry.
 * +X cross +Y = +Z (to Mars). Project local vertical into the body's YZ
 * plane for the signed roll, even when the vehicle yaws. */
export function angles(attitude: Attitude) {
  const [bus, px, mx, hga] = attitude
  const verticalY = apply(bus, [0, 1, 0])[2],
    verticalZ = apply(bus)[2]
  return {
    roll: deg * Math.atan2(verticalY, verticalZ),
    nadir: acos(verticalZ),
    along: acos(apply(bus, [1, 0, 0])[0]),
    px: acos(-apply(px)[1]),
    mx: acos(-apply(mx)[1]),
    hga: acos(-apply(hga)[1]),
  }
}

/** The page hash identifies either an exact observation (1-based) or an
 * instant in the longer flight record (elapsed seconds from the start). */
export function readInstant(hash: string, f: FlightRecord) {
  const p = new URLSearchParams(hash.split('?')[1]),
    trace = p.get('trace') || '',
    t = p.get('t') || ''
  if (/^\d+$/.test(trace) && +trace >= 1 && +trace <= f.times.length)
    return f.times[+trace - 1]
  if (/^\d+(\.\d+)?$/.test(t) && +t <= f.duration / 1000)
    return Math.round(+t * 1000)
  return f.times[0]
}
export function instantParam(f: FlightRecord, ms: number) {
  const t = clamp(Math.round(ms), 0, f.duration),
    i = nearestTrace(f.times, t)
  return f.times[i] === t ? ['trace', String(i + 1)] : ['t', String(t / 1000)]
}
export function transcript(
  f: FlightRecord,
  rows: RadarTrace[],
  selection?: number,
) {
  const out = [
    'utc,elapsed_ms,trace,pds_lat_deg,pds_lon_e_deg,distance_km,roll_deg,off_nadir_deg,along_offset_deg,sapx_from_minus_y_deg,samx_from_minus_y_deg,hga_from_minus_y_deg,nadir_line,peak_line,noise_line,power,noise,local_db,track_db,smooth_db,zero_obs,zero_trace,zero_km,zero_smooth_db,moderate_obs,moderate_trace,moderate_km,moderate_smooth_db',
  ]
  for (const r of rows) {
    if (selection !== undefined && selection !== r.index) continue
    const ms = f.times[r.index],
      a = angles(interpolate(f, ms))
    const pairs = [r.zero, r.moderate].flatMap((m) =>
      m
        ? [m.id, m.index + 1, m.separationKm.toFixed(4), m.smoothDb.toFixed(5)]
        : ['', '', '', ''],
    )
    out.push(
      [
        r.utc,
        ms,
        r.index + 1,
        r.lat,
        r.lon,
        r.distanceKm.toFixed(4),
        ...[a.roll, a.nadir, a.along, a.px, a.mx, a.hga].map((v) =>
          v.toFixed(6),
        ),
        r.nadirLine,
        r.peakLine,
        r.noiseLine,
        r.signal,
        r.noise,
        r.localDb.toFixed(5),
        r.trackDb.toFixed(5),
        r.smoothDb.toFixed(5),
        ...pairs,
      ].join(','),
    )
  }
  return out.join('\r\n') + '\r\n'
}

export type Comparator = 'zero' | 'moderate'
export type Span = 'whole' | 'common' | 'local'

export function summarize(
  rows: RadarTrace[],
  against: Comparator,
  span: Span,
  index: number,
) {
  const from = span === 'local' ? Math.max(0, index - 100) : 0
  const to = span === 'local' ? Math.min(rows.length, index + 101) : rows.length
  const group = rows
    .slice(from, to)
    .filter((r) => (span === 'common' ? r.zero && r.moderate : r[against]))
  if (!group.length) return null
  const sep = group.map((r) => r[against]!.separationKm).sort((a, b) => a - b)
  const mean = (values: number[]) =>
    values.reduce((a, b) => a + b, 0) / values.length
  const middle = sep.length / 2
  const vlr = mean(group.map((r) => r.smoothDb))
  const reference = mean(group.map((r) => r[against]!.smoothDb))
  return {
    start: group[0].index,
    end: group.at(-1)!.index,
    count: group.length,
    distinct: new Set(
      group.map((r) => r[against]!.id + '-' + r[against]!.index),
    ).size,
    gain: vlr - reference,
    vlr,
    reference,
    median: (sep[Math.floor(middle)] + sep[Math.ceil(middle) - 1]) / 2,
    max: sep.at(-1)!,
  }
}
