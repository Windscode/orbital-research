/** Time here is seconds after 21:49:00 UTC, 2020-10-20.
 * Walsh et al. (2022) Data S1. No rescaling or filtering of raw values. */
export type Reading = { t: number; z: number }
export function loadAcceleration(raw: string) {
  const [head, ...lines] = raw.trimEnd().split(/\r?\n/)
  if (
    head !== 'Seconds after 21:49 UTC\tZ acceleration in m/s/s' ||
    lines.length !== 300
  )
    throw Error('加速度记录缺少表头或采样点')
  return lines.map((line, i) => {
    const fields = line.split('\t'),
      [t, z] = fields.map(Number)
    if (
      fields.length !== 2 ||
      !fields[1] ||
      !Number.isFinite(z) ||
      Math.abs(49004 + 5 * i - t * 1000) > 1e-7 ||
      !Number.isFinite(t)
    )
      throw Error('无法解读加速度记录第 ' + (i + 1) + ' 点')
    return { t, z }
  })
}
export const sam50 = { paper: 50.101, label: 50.071, geometry: 50.077 }
export const onset = [49.795, 49.895]
export type Clock = keyof typeof sam50
export function interpolate(data: Reading[], time: number) {
  if (
    time < data[0].t ||
    time > data[data.length - 1].t ||
    !Number.isFinite(time)
  )
    throw RangeError('时间超出 S1')
  const i = Math.min(
    data.length - 2,
    Math.max(0, Math.floor((time - data[0].t) * 200)),
  )
  const a = data[i],
    b = data[i + 1]
  return a.z + ((b.z - a.z) * (time - a.t)) / (b.t - a.t)
}

/** +Z is into the surface. Within each 5 ms interval take linear a(t).
 * Applying the two exact integrals avoids rounding both endpoints to the
 * nearest reading. The range is relative axial travel at a chosen initial
 * velocity, never depth inverted from an orbit or the DSK. */
export function integrate(
  data: Reading[],
  start: number,
  end: number,
  speed = 0.1,
) {
  if (start > end || !Number.isFinite(speed)) throw RangeError('积分范围无效')
  const z0 = interpolate(data, start),
    z1 = interpolate(data, end)
  let z = z0,
    t = start,
    v = speed,
    x = 0
  for (const sample of data) {
    if (sample.t <= start) continue
    const next = Math.min(sample.t, end)
    const dt = next - t
    const a = sample.t >= end ? z1 : sample.z
    x += v * dt + ((2 * z + a) * dt * dt) / 6
    v += (z + a) * dt * 0.5
    t = next
    z = a
    if (t >= end) break
  }
  return {
    start,
    end,
    speed,
    travel: x,
    velocity: v,
    constant: speed * (end - start),
  }
}
export function imuTable(
  samples: Reading[],
  start: number,
  clock: Clock,
  speed: number,
) {
  const header =
    'utc_seconds_after_2020_10_20_214900,source,accel_z_mps2,integrate_from_s,initial_mps,sam50_reference_s,velocity_mps,displacement_m,constant_speed_m'
  const times = Array.from(
    new Set([...samples.map((p) => p.t), start, sam50[clock]]),
  ).sort((a, b) => a - b)
  return (
    [
      header,
      ...times.map((t) => {
        const src = samples.find((p) => p.t === t)
        const state = t >= start ? integrate(samples, start, t, speed) : null
        return [
          t.toFixed(3),
          src ? 'S1' : 'linear',
          src ? src.z : interpolate(samples, t).toFixed(12),
          start.toFixed(3),
          speed.toFixed(3),
          sam50[clock].toFixed(3),
          state?.velocity.toFixed(10) ?? '',
          state?.travel.toFixed(10) ?? '',
          state?.constant.toFixed(10) ?? '',
        ].join(',')
      }),
    ].join('\n') + '\n'
  )
}

/** Bound all 101 choices of initial epoch at the same 1 ms spacing as
 * the control. Rebase two primitives, F = ∫a and G = ∫F, at each start.
 * A particular epoch contributes only after it has been selected. */
export function travelBand(data: Reading[], speed: number) {
  const ta = Math.round(1000 * onset[0]),
    tb = Math.round(1000 * onset[1])
  const last = Math.round(1000 * data[data.length - 1].t)
  const states = Array.from({ length: last - ta + 1 }, (_, i) =>
    integrate(data, onset[0], (ta + i) / 1000, 0),
  )
  return states.map(({ end: t, travel: g }, i) => {
    let lo = Infinity,
      hi = -Infinity
    for (let j = 0; j <= Math.min(i, tb - ta); j++) {
      const at = states[j]
      const x = g - at.travel + (speed - at.velocity) * (t - at.end)
      lo = Math.min(lo, x)
      hi = Math.max(hi, x)
    }
    return { t, lo, hi }
  })
}
