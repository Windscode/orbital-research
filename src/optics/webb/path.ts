import type { WebbTrace, WebbReflection, XYZ } from './index'
import type { State } from './session'
export const names = {
  PM: '主镜',
  SM: '次镜',
  TM: '三镜',
  FSM: '精跟踪镜',
  exit: '对照截面',
}
export const outcomes = {
  pass: '四次反射后抵达截面',
  miss: '越过镜面边界',
  gap: '未落在主镜上',
  strut: '支架投影遮挡',
}
export function fromSky(ray: WebbTrace): XYZ | undefined {
  const first = ray.reflections[0]
  if (!first) return
  const [x, y, z] = first.point,
    [u, v, w] = first.incoming,
    t = (7.85 - z) / w
  return [x + t * u, y + t * v, 7.85]
}
export function angle(r: WebbReflection) {
  const dot = r.normal.reduce((sum, n, i) => sum - n * r.incoming[i], 0)
  return (Math.acos(Math.max(-1, Math.min(1, dot))) * 180) / Math.PI
}
export function rayCSV(ray: WebbTrace) {
  const header =
    'u_m,v_m,field_v2_arcsec,field_v3_arcsec,segment,status,location,v2_m,v3_m,v1_m,incidence_deg,clearance_m,n_v2,n_v3,n_v1,out_v2,out_v3,out_v1'
  const common = [...ray.point, ...ray.field, ray.segment, ray.status]
  const list = ray.reflections.map((r) => [
    ...common,
    r.mirror,
    ...r.point,
    angle(r),
    r.clearanceM,
    ...r.normal,
    ...r.outgoing,
  ])
  if (ray.exit || ray.missed || !list.length)
    list.push([
      ...common,
      ray.exit
        ? 'section'
        : ray.missed
          ? 'miss_' + ray.missed
          : (ray.obstruction ?? 'gap'),
      ...(ray.exit ?? ray.missPoint ?? [null, null, null]),
      ...Array(8).fill(null),
    ])
  return [header, ...list.map((row) => row.join(','))].join('\n') + '\n'
}
export type PathView = {
  ray: WebbTrace
  rays: WebbTrace[]
  s: State
  reset: number
}
