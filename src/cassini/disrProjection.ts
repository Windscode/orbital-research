import {
  disrBands,
  disrDirection,
  disrGround,
  disrPixel,
  disrCalibration,
  titanRadiusKm,
  disrSaturation,
  type DisrVector,
  type DisrTriplet,
  type DisrId,
  type DisrBand,
  type DisrFrame,
} from './disr'
const rad = Math.PI / 180
export type Solution = 'level' | 'predicted' | 'early'
export type Stretch = 'percentile' | 'shared'
export type SurfacePoint = { east: number; north: number }
export type Attitude = {
  solution: Solution
  height: number
  pitch: number
  roll: number
  az: number
  up: DisrVector
  right: DisrVector
  front: DisrVector
}
// Table 1, Karkoschka et al. (2007), pp. 1900–1901; also DISR
// Appendix 3 pp. 79–80. Mission seconds rounded to the nearest .01 s.
export const early = {
  near: {
    epoch: 7760.98,
    height: 5.3,
    pitch: 1.1,
    roll: -0.6,
    az: 309.3,
    offset: [0.717, -0.132],
    page: 80,
  },
  high: {
    epoch: 6415.39,
    height: 12.673,
    pitch: 2,
    roll: 1.8,
    az: 263.5,
    offset: [-0.299, -0.186],
    page: 79,
  },
} as const
export const solutionTitles: Record<Solution, string> = {
  level: '重建高度',
  predicted: '机载预测',
  early: '2007 姿态解',
}
export const disrNames: Record<DisrBand, string> = {
  SLI: '侧视',
  MRI: '中分辨率',
  HRI: '高分辨率',
}
export const disrColor: Record<DisrBand, string> = {
  SLI: '#ffb469',
  MRI: '#72e0da',
  HRI: '#c8b0ff',
}
export const outside = (a: number, b: number) =>
  !(a >= 0 && a < 1 && b >= 0 && b < 1)
export const wrap = (d: number) => ((d % 360) + 360) % 360
export function attitude(t: DisrTriplet, solution: Solution): Attitude {
  const { pitch, roll, az, height } =
    solution === 'early'
      ? early[t.id]
      : {
          pitch: 0,
          roll: 0,
          az: (t.azimuthDeg[0] + t.azimuthDeg[1]) / 2,
          height: solution === 'level' ? t.altitudeKm : t.predictedKm,
        }
  const a = az * rad,
    p = pitch * rad,
    r = roll * rad
  const [sa, ca, sp, cp, sr, cr] = [
    Math.sin(a),
    Math.cos(a),
    Math.sin(p),
    Math.cos(p),
    Math.sin(r),
    Math.cos(r),
  ]
  // +X up, +Y right, +Z forward. Rotate azimuth clockwise from true
  // north, pitch the viewing axis down, then roll clockwise looking
  // towards +Z. Each row below is a body basis vector in ENU.
  return {
    solution,
    pitch,
    roll,
    az,
    height,
    up: [cr * sp * sa + sr * ca, cr * sp * ca - sr * sa, cr * cp],
    right: [-sr * sp * sa + cr * ca, -sr * sp * ca - cr * sa, -sr * cp],
    front: [cp * sa, cp * ca, -sp],
  }
}
function dot(a: DisrVector, v: DisrVector) {
  return a[0] * v[0] + a[1] * v[1] + a[2] * v[2]
}
export function project(p: Attitude, axis: DisrVector) {
  const enu = (i: number) =>
    axis[0] * p.up[i] + axis[1] * p.right[i] + axis[2] * p.front[i]
  const e = enu(0),
    n = enu(1),
    z = enu(2)
  const az = wrap(Math.atan2(e, n) / rad)
  const depression = Math.atan2(-z, Math.hypot(e, n)) / rad
  const hit = disrGround(p.height, depression)
  const point =
    hit.groundKm === null
      ? null
      : {
          east: hit.groundKm * Math.sin(az * rad),
          north: hit.groundKm * Math.cos(az * rad),
        }
  return { ...hit, az, depression, point }
}
export function trueDistance(a: SurfacePoint, b: SurfacePoint) {
  // Inverse azimuthal equidistant map of a sphere. Work on the small
  // chord rather than subtracting two nearly equal numbers at kilometre scale.
  const xyz = ({ east: e, north: n }: SurfacePoint) => {
    const d = Math.hypot(e, n),
      u = d / titanRadiusKm,
      k = d ? Math.sin(u) / d : 0
    return [e * k, n * k, Math.cos(u)]
  }
  const p = xyz(a),
    q = xyz(b)
  return (
    2 *
    titanRadiusKm *
    Math.asin(Math.min(1, 0.5 * Math.hypot(...p.map((v, i) => v - q[i]))))
  )
}
export function surfaceDirection(
  p: Attitude,
  point: SurfacePoint,
): DisrVector | null {
  const d = Math.hypot(point.east, point.north)
  const radian = d / titanRadiusKm
  if (radian > Math.acos(titanRadiusKm / (titanRadiusKm + p.height)) + 1e-11)
    return null
  const s = d ? (Math.sin(radian) * titanRadiusKm) / d : 0
  const v: DisrVector = [
    point.east * s,
    point.north * s,
    -p.height - 2 * titanRadiusKm * Math.sin(radian * 0.5) ** 2,
  ]
  return [dot(v, p.up), dot(v, p.right), dot(v, p.front)]
}
export function inverseLens(f: DisrFrame) {
  const c = Math.cos(f.depressionDeg * rad),
    s = Math.sin(f.depressionDeg * rad)
  const k = 0.5 / Math.tan(f.halfWidthDeg * rad),
    h = 0.5 / Math.tan(f.halfHeightDeg * rad)
  return ([x, y, z]: DisrVector) => {
    const forward = -x * s + z * c
    if (!(forward > 0)) return null
    const u = 0.5 + (k * y) / forward,
      v = 0.5 - (h * (x * c + z * s)) / forward
    if (outside(u, v)) return null
    const a = Math.floor(u * f.width),
      b = 1 + Math.floor(v * (f.height - 2))
    return { u, v, x: a, y: b, dn: f.dn[b * f.width + a] }
  }
}
export function tiltMark(f: DisrFrame, p: Attitude, x: number, y: number) {
  const v = disrPixel(f, x, y)
  const hit = v.usable ? project(p, v.axis) : null
  if (!hit?.point) return { pixel: v, hit, area: null }
  const u0 = x / f.width,
    u1 = (x + 1) / f.width,
    v0 = (y - 1) / 254,
    v1 = y / 254
  const corners = [
    [u0, v0],
    [u1, v0],
    [u1, v1],
    [u0, v1],
  ].map(([u, v]) => project(p, disrDirection(f, u, v).axis).point)
  if (!corners.every(Boolean)) return { pixel: v, hit, area: null }
  const side = (i: number, j: number) =>
    trueDistance(corners[i]!, corners[j]!) * 1000
  // Opposite edges can have very different scales close to the limb.
  return {
    pixel: v,
    hit,
    area: {
      top: side(0, 1),
      bottom: side(2, 3),
      left: side(0, 3),
      right: side(1, 2),
    },
  }
}
export function anchorComparison(f: DisrFrame, t: DisrTriplet) {
  const p = attitude(t, 'level')
  const positions = [
    ['topLeft', 0, 0, '左上'],
    ['top', 0.5, 0, '上缘'],
    ['topRight', 1, 0, '右上'],
    ['center', 0.5, 0.5, '光轴附近'],
    ['bottomLeft', 0, 1, '左下'],
    ['bottom', 0.5, 1, '下缘'],
    ['bottomRight', 1, 1, '右下'],
  ] as const
  return positions.map(([id, u, v, label]) => {
    const n = disrDirection(f, u, v),
      cal = disrCalibration[f.band][id]
    const dip = cal.depressionDeg * rad,
      yaw = cal.yawDeg * rad
    const a = project(p, n.axis),
      b = project(p, [
        -Math.sin(dip),
        Math.cos(dip) * Math.sin(yaw),
        Math.cos(dip) * Math.cos(yaw),
      ])
    return {
      id,
      label,
      nominal: n.depressionDeg,
      nominalYaw: n.yawDeg,
      cal,
      distance: a.point && b.point ? trueDistance(a.point, b.point) : null,
    }
  })
}
export function sweepKm(t: DisrTriplet, d: number) {
  const phi = (t.azimuthDeg[1] - t.azimuthDeg[0]) * rad * 0.5
  return (
    2 *
    titanRadiusKm *
    Math.asin(Math.abs(Math.sin(d / titanRadiusKm) * Math.sin(phi)))
  )
}
export function tone(f: DisrFrame, z: number, s: Stretch) {
  if (z === 0 || z >= disrSaturation) return 0
  const low = s === 'shared' ? 0 : f.p01,
    high = s === 'shared' ? disrSaturation : f.p99
  return Math.round(Math.min(1, Math.max(0, (z - low) / (high - low))) * 255)
}
export function sameDirection(
  t: DisrTriplet,
  f: DisrFrame,
  x: number,
  y: number,
) {
  const v = disrPixel(f, x, y)
  return v.usable
    ? disrBands.flatMap((b) => {
        const q = inverseLens(t.frames[b])(v.axis)
        return q ? [{ band: b, ...q }] : []
      })
    : []
}
export function angleColumn(
  data: DisrTriplet,
  p: Attitude,
  x: number,
  band: DisrBand,
) {
  const f = data.frames[band]
  const labels =
    'id,frame,utc,band,model,altitude_km,scene_x,scene_y,table_pixel,table_row,dn,valid,az_deg,dip_deg,horizon_dip_deg,slant_km,arc_km,east_km,north_km,edge_top_m,edge_bottom_m,edge_left_m,edge_right_m'
  return (
    [
      labels,
      ...Array.from({ length: f.height }, (_, y) => {
        const { pixel: v, hit: h, area: k } = tiltMark(f, p, x, y)
        return [
          data.id,
          f.number,
          data.startUtc,
          band,
          p.solution,
          p.height,
          x,
          y,
          v.rawColumn,
          v.rawRow,
          v.dn,
          +v.usable,
          ...[
            h?.az,
            h?.depression,
            h?.horizonDipDeg,
            h?.slantKm,
            h?.groundKm,
            h?.point?.east,
            h?.point?.north,
            k?.top,
            k?.bottom,
            k?.left,
            k?.right,
          ].map((v) => (v == null ? '' : v.toFixed(8))),
        ].join(',')
      }),
    ].join('\n') + '\n'
  )
}
