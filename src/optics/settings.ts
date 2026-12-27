import { reflector } from './geometry'
import {
  materials,
  trace,
  idealLimit,
  idealAperture,
  type Illumination,
  type Medium,
} from './ray'
export const defaults: Illumination = {
  incidence: 18,
  azimuth: 0,
  medium: 'green',
  nominal: false,
  x: 10,
  y: 6,
}
export const examples = [
  { label: '三面全反射', state: defaults },
  { label: '转过 30°', state: { ...defaults, azimuth: -30 } },
  { label: '碰到侧壁', state: { ...defaults, azimuth: -30, incidence: 35 } },
  { label: '补偿像差', state: { ...defaults, nominal: true } },
]
export function selectPoint(x: number, y: number) {
  const scale = Math.min(1, (reflector.radius - 0.01) / Math.hypot(x, y))
  return { x: +(x * scale).toFixed(2) || 0, y: +(y * scale).toFixed(2) || 0 }
}
export function readBeam(hash: string): Illumination {
  const p = new URLSearchParams(hash.split('?')[1])
  const medium = p.get('light') as Medium
  function read(
    key: string,
    fallback: number,
    min: number,
    max: number,
    precision = 1,
  ) {
    const raw = p.get(key)
    if (!raw?.trim() || !Number.isFinite(+raw)) return fallback
    return +Math.min(max, Math.max(min, +raw)).toFixed(precision)
  }
  return {
    medium: Object.hasOwn(materials, medium) ? medium : 'green',
    incidence: read('phi', defaults.incidence, 0, 70),
    azimuth: read('theta', defaults.azimuth, -30, 90),
    nominal: p.get('offset') === '1' && medium !== 'ir',
    ...selectPoint(
      read('x', defaults.x, -19.05, 19.05, 2),
      read('y', defaults.y, -19.05, 19.05, 2),
    ),
  }
}
export function beamUrl(p: Illumination) {
  return (
    '#/lab?experiment=corner-cube&light=' +
    p.medium +
    '&phi=' +
    p.incidence +
    '&theta=' +
    p.azimuth +
    '&x=' +
    p.x +
    '&y=' +
    p.y +
    '&offset=' +
    Number(p.nominal)
  )
}
export function beamCSV(p: Illumination) {
  const t = trace(p),
    m = materials[p.medium]
  const { inside, fraction } = idealAperture(p.incidence, m.index)
  const limit = idealLimit(p.azimuth, m.index)
  return (
    [
      'point,event,face,x_mm,y_mm,z_mm,travel_mm,incidence_rear_deg,above_critical,critical_deg,angle_to_reverse_arcsec,source_zenith_deg,source_azimuth_deg,internal_zenith_deg,wavelength,refractive_index,dihedral_offset_arcsec,ideal_geometric_fraction,ideal_limit_deg,ideal_limit_type',
      ...t.events.map((e, i) =>
        [
          i,
          e.kind,
          e.face === undefined ? '' : 'ABC'[e.face],
          ...e.point,
          e.length,
          e.angle,
          e.total,
          t.critical,
          t.deviation,
          p.incidence,
          p.azimuth,
          inside,
          m.wave,
          m.index,
          p.nominal ? m.offset : 0,
          fraction,
          limit.angle,
          limit.kind,
        ].join(','),
      ),
    ].join('\r\n') + '\r\n'
  )
}
export const arnoldRows = [
  [-30, 16.998, 16.595],
  [-20, 17.315, 16.903],
  [-10, 18.34, 17.899],
  [0, 20.347, 19.844],
  [10, 24.079, 23.446],
  [20, 32.215, 31.204],
  [30, 55.597, 55.255],
  [40, 32.215, 31.204],
  [50, 24.079, 23.446],
  [60, 20.347, 19.844],
  [70, 18.34, 17.899],
  [80, 17.315, 16.903],
  [90, 16.998, 16.595],
]
export const report =
  'https://ntrs.nasa.gov/api/citations/19780017949/downloads/19780017949.pdf'
