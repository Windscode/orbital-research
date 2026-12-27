import { type Settings, address } from './brightness'
import {
  type Terrain,
  type Site,
  type Illumination,
  horizonProfile,
} from './terrain'

export type Slot = 'a' | 'b'
export const plateAddress = (s: Settings, slot: Slot) =>
  address(s) + '&terrain=' + slot
export function openPlate(hash: string): Slot | undefined {
  const requested = new URLSearchParams(hash.split('?')[1]).get('terrain')
  return requested === 'a' || requested === 'b' ? requested : undefined
}
export type Section = ReturnType<typeof section>
export function section(
  t: Terrain,
  s: Site,
  light: Illumination,
  close: boolean,
) {
  const { semiDiameter, altitude, horizon } = light
  const points = horizonProfile(t, s, light.azimuth)
  const min = Math.min(...points.map((q) => q.angle), altitude - semiDiameter),
    max = Math.max(horizon, altitude + semiDiameter)
  const near = Math.abs(light.margin) < 3
  const tight = close && near
  const span = tight
    ? Math.max(2, Math.abs(light.margin) + 1.2)
    : Math.max(1, (max - min) * 1.08)
  const tick =
    [0.25, 0.5, 1, 2, 2.5, 5, 10, 15, 20, 30].find((n) => 4 * n >= span) ?? 30
  const top = Math.ceil(max / tick + 0.145) * tick
  const bottom = tight ? top - 5 * tick : Math.floor(min / tick - 0.145) * tick
  const ticks = Array.from(
    { length: 1 + Math.round((top - bottom) / tick) },
    (_, i) => top - i * tick,
  )
  const percent = (v: number) => ((top - v) * 100) / (top - bottom)
  const d = points
    .map(
      ({ km, angle }, i) =>
        (i ? 'L' : 'M') + km + ' ' + percent(angle).toFixed(4),
    )
    .join('')
  return {
    ticks,
    top,
    bottom,
    percent,
    near,
    tight,
    cut: bottom > min,
    d,
    points,
  }
}

export function horizonCsv(
  site: Site,
  t: Terrain,
  sceneId: string,
  sun: Illumination,
) {
  const p = t.scenes.find((t) => t.id === sceneId)
  if (!p) throw Error('未知的观测')
  const rows = horizonProfile(t, site, sun.azimuth)
  const columns = [
    'scene',
    'observation_utc',
    'lat_centric_deg',
    'lon_e_deg',
    'elevation_areoid_m',
    'radius_m',
    'nearest_shots',
    'measured_weight',
    'slope_3_deg',
    'aspect_3_deg',
    'slope_5_deg',
    'aspect_5_deg',
    'incidence_3_deg',
    'incidence_5_deg',
    'sun_az_deg',
    'sun_alt_deg',
    'sun_radius_deg',
    'scene_start_margin_deg',
    'centre_margin_deg',
    'scene_stop_margin_deg',
    'arc_km',
    'cells_per_deg',
    'terrain_angle_deg',
    'measured_weight_at_arc',
    'is_max',
    'sun_centre_minus_angle_deg',
  ]
  const common = [
    sceneId,
    p.observed,
    site.lat,
    site.lon,
    site.elevationM,
    site.radiusM,
    site.shots,
    site.measuredWeight,
    site.fine.slope,
    site.fine.aspect,
    site.wide.slope,
    site.wide.aspect,
    sun.incidence,
    sun.wideIncidence,
    sun.azimuth,
    sun.altitude,
    sun.semiDiameter,
    sun.startMargin,
    sun.margin,
    sun.stopMargin,
  ]
  const values = rows.map(({ km, angle, measuredWeight }) =>
    [
      ...common,
      km,
      km <= 12 ? t.near.res : t.far.res,
      angle,
      measuredWeight,
      +(km === sun.blockerKm),
      sun.altitude - angle,
    ].join(','),
  )
  return [columns.join(','), ...values].join('\r\n') + '\r\n'
}
