/** Rev 007 geometry. See public/repro/cassini_rss_geometry.py for the binary schema. */
export type Vector = readonly [number, number, number]
type Axis = { instrument: number; frameId: number; frame: string; axis: Vector }
type Beam = Axis & { halfAngleDeg: number }
type Axes = Record<'X' | 'S' | 'Ka' | 'X_compat', Beam> & Record<'NAC' | 'WAC', Axis>
type Range = [number, number]
export type Profile = {
  version: number
  date: string
  station: string
  frame: string
  firstKm: number
  lastKm: number
  stepKm: number
  count: number
  bytesPerRow: number
  rowFormat: string
  sha256: string
  boresights: Axes
  extrema: Record<string, Range>
}
export type Geometry = { meta: Profile; samples: DataView }
export const KM_PER_SEC = 299792.458
const degrees = 180 / Math.PI

export async function decodeGeometry(meta: Profile, buffer: ArrayBuffer): Promise<Geometry> {
  const axes = meta.boresights
  if (
    meta.version !== 2 || meta.frame !== 'CASSINI_SC_COORD' ||
    meta.station !== 'DSS-43' || meta.date !== '2005-05-03' ||
    meta.firstKm !== 73700 || meta.lastKm !== 144980 || meta.stepKm !== 10 ||
    meta.count !== 7129 || meta.bytesPerRow !== 54 || meta.rowFormat !== '<QIIiiiIIiiiih' ||
    buffer.byteLength !== meta.count * meta.bytesPerRow ||
    meta.sha256 !== '815f1f63be37b162583c3a6a928e6cb754e293b31ae82885f34d46e89ed3dde1' ||
    axes.X.instrument !== -82186 || axes.X.frameId !== -82108 || axes.S.instrument !== -82182 ||
    Object.values(axes).some(({ axis }) => !(Math.abs(Math.hypot(...axis) - 1) < 1e-9))
  ) throw Error('Unexpected Rev 007 geometry')
  if (globalThis.crypto?.subtle) {
    const sha = new Uint8Array(await crypto.subtle.digest('SHA-256', buffer))
    const hex = Array.from(sha, n => n.toString(16).padStart(2, '0')).join('')
    if (hex !== meta.sha256) throw Error('Rev 007 geometry checksum mismatch')
  }
  const data = { meta, samples: new DataView(buffer) }
  // On local HTTP origins Web Crypto is optional. Reject invalid rows there too.
  let prev = 0
  for (let r = meta.firstKm; r <= meta.lastKm; r += meta.stepKm) {
    const t = sampleAt(data, r)
    if (!(t.scet > prev && t.scet >= 26000e6 && t.scet < 31500e6 &&
          t.ret > t.scet && t.ret < t.scet + 1e6 && t.ert > t.ret &&
          Math.abs((t.ert - t.scet) / 1e6 - t.lightTime) < 0.00001 &&
          Math.abs((t.ret - t.scet) / 1e6 - t.ringTime) < 0.00001 &&
          t.lightTime > 4683 && t.lightTime < 4685 &&
          t.poleM > 130 && t.poleM < 170 && t.timingM > 1000 && t.timingM < 1050 &&
          t.fitResidualM > 3.83 && t.fitResidualM < 3.92 &&
          t.aim[2] < -.999999 && Math.abs(t.offsetM) < 400 &&
          t.elevation < -23.5 && t.elevation > -23.6 && t.azimuth > 248 && t.azimuth < 257
    )) throw Error('Inconsistent Rev 007 sample')
    prev = t.scet
  }
  return data
}

/** SCET, RET and ERT are integer UTC microseconds, not TDB intervals. */
export function sampleAt({ meta, samples }: Geometry, km: number) {
  const i = (km - meta.firstKm) / meta.stepKm
  if (!Number.isInteger(i) || i < 0 || i >= meta.count) throw RangeError('No geometry at that radius')
  const p = meta.bytesPerRow * i
  const value = (n: number) => samples.getInt32(p + n, true)
  const scet = samples.getUint32(p, true) + value(4) * 2 ** 32
  const x = value(16) / 1e9, y = value(20) / 1e9
  const aim: Vector = [x, y, -Math.sqrt(1 - x*x - y*y)]
  const offsetM = value(24) / 1e3
  const poleM = value(44) / 1e3, fitResidualM = samples.getInt16(p + 52, true) / 1e3
  return {
    km, scet, ret: scet + value(8), ert: scet + 4600e6 + value(12),
    aim, offsetM, computedKm: km + offsetM / 1e3,
    lightTime: 4600 + value(28) / 1e6, ringTime: value(32) / 1e9,
    elevation: value(36) / 1e6, azimuth: value(40) / 1e6,
    poleM, timingM: value(48) / 1e3, fitResidualM, fitOffsetM: poleM + fitResidualM,
  }
}
export type Sample = ReturnType<typeof sampleAt>

export function timeStamp(us: number) {
  const pad = (n: number) => String(Math.floor(n)).padStart(2, '0')
  const whole = Math.floor(us / 1e6)
  return [pad(whole / 3600), pad(whole / 60 % 60), pad(whole % 60)].join(':') +
    '.' + String(us % 1e6).padStart(6, '0')
}

/** Use atan2 near the axis to avoid cancellation in acos(dot). */
export function angle(a: Vector, b: Vector) {
  const [x, y, z] = a, [u, v, w] = b
  return degrees * Math.atan2(Math.hypot(y*w - z*v, z*u - x*w, x*v - y*u), x*u + y*v + z*w)
}

/** Separate component angles in millidegrees. Both coordinates are relative to −Z. */
export function offset([x, y, z]: Vector) {
  return [Math.atan2(x,-z) * degrees * 1e3, Math.atan2(y,-z) * degrees * 1e3] as const
}

/** An instantaneous equatorial frame, origin at Saturn at RET.
 * +x is parallel to the equatorial projection of the outgoing J2000 ray.
 * The spacecraft point represents the emitter at SCET in these same axes. */
export function intercept(t: Sample) {
  const b = t.elevation / degrees, a = t.azimuth / degrees
  const ring: Vector = [t.computedKm * Math.cos(a), t.computedKm * Math.sin(a), 0]
  const ray: Vector = [Math.cos(b), 0, Math.sin(b)]
  const d = t.ringTime * KM_PER_SEC
  const craft: Vector = [ring[0] - ray[0] * d, ring[1], -ray[2] * d]
  return { ring, ray, craft }
}
