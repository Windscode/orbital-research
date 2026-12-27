export const locations = {
  seisGround: ['SEIS 地面参考点', 'seis'],
  wtsGround: ['防风隔热罩地面参考点', 'wts'],
  hp3Ground: ['HP³ 初始地面参考点', 'hp3'],
  shoulder: ['机械臂肩部', 'ida'],
  deck: ['甲板中心', 'body'],
  deckGround: ['甲板下地面', 'body'],
  origin: ['着陆器原点', 'body'],
  seisHook: ['SEIS 吊点', 'seis'],
  wtsHook: ['防风隔热罩吊点', 'wts'],
  hp3Hook: ['HP³ 吊点', 'hp3'],
  riseEast: ['RISE 东天线', 'rise'],
  riseWest: ['RISE 西天线', 'rise'],
  magnetometer: ['磁强计', 'apss'],
  pressure: ['气压计', 'apss'],
  inlet: ['气压计入口', 'apss'],
  twinsEast: ['TWINS 东支架', 'apss'],
  tempEast: ['东温度计', 'apss'],
  windEast: ['东风速计', 'apss'],
  twinsWest: ['TWINS 西支架', 'apss'],
  tempWest: ['西温度计', 'apss'],
  windWest: ['西风速计', 'apss'],
} as const
export const joints = {
  wrist: '腕关节',
  elbow: '肘关节',
  idc: '部署相机 IDC',
  scoop: '铲斗',
  blade: '铲刃',
  grapple: '吊索固定点',
  elevation: '肩俯仰轴',
  shoulder: '肩方位轴',
} as const
export type Point = keyof typeof locations
export type Joint = keyof typeof joints
type Origin = Joint | 'payload' | 'idcRef'
export type V = [number, number, number]
type Q = [number, number, number, number]
type Matrix = [V, V, V]
type Pair<T> = [T, T]
type CK = {
  reference: string
  timesSclk: Pair<number>
  recordIndicesOneBasedInSegment: Pair<number>
  quaternionsScalarFirst: Pair<Q>
  interpolationFraction: number
}
type Check = { utc: string; fraction: number; sm: Record<Origin, V> }
type Survey = Record<
  Point,
  [number, number, number, number, number, number, number, number, number]
>
type Rad = { naif: number; axis: V; boundaries: V[] }
export interface Landing {
  utc: string
  bracketUtc: Pair<string>
  sampleSeparationSeconds: number
  sclk: string
  rawCk: Record<string, CK>
  rotationFrames: Record<string, Matrix>
  mechanicalCoordinates: Record<Joint, V>
  kinematics: {
    links: Record<
      Origin,
      { point: number; parent: Origin | 'lander'; frame: string; offset: V }
    >
    fixed: Record<string, { parent: string; matrix: Matrix }>
    checkpoints: Check[]
  }
  survey: {
    coordinates: Survey
    source: string
    idaToSite: Matrix
    estimatedAccuracyM: number
    largestCoordinateResidualM: number
  }
  usedProducts: { filename: string; url: string }[]
  radiometer: { near: Rad; far: Rad }
}
const eye: Matrix = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
]
export const base: V = [-0.775084, -0.283362, 0.956056]
const ids = [0, 1, 2] as const
const add = (x: V, y: V): V => [x[0] + y[0], x[1] + y[1], x[2] + y[2]]
export const subtract = (x: V, y: V): V => [
  x[0] - y[0],
  x[1] - y[1],
  x[2] - y[2],
]
const dot = (x: V, y: V) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2]
const transform = (m: Matrix, v: V) => m.map((row) => dot(row, v)) as V
const transpose = (m: Matrix) =>
  ids.map((i) => m.map((row) => row[i])) as Matrix
const product = (a: Matrix, b: Matrix) =>
  transpose(transpose(b).map((v) => transform(a, v)) as Matrix)
const unit = (v: V) => v.map((n) => n / Math.hypot(...v)) as V
const toIda = ([x, y, z]: V): V => [-x, -y, z]
const qmatrix = ([s, x, y, z]: Q): Matrix => [
  [1 - 2 * y * y - 2 * z * z, 2 * (x * y - s * z), 2 * (x * z + s * y)],
  [2 * (x * y + s * z), 1 - 2 * x * x - 2 * z * z, 2 * (y * z - s * x)],
  [2 * (x * z - s * y), 2 * (y * z + s * x), 1 - 2 * x * x - 2 * y * y],
]
export function slerp([a, b]: Pair<Q>, f: number): Q {
  if (!Number.isFinite(f) || f < 0 || f > 1)
    throw new RangeError('时间超出两条记录的区间')
  const cosine = a.reduce((n, v, i) => n + v * b[i], 0)
  const t = Math.acos(Math.min(1, Math.abs(cosine)))
  const scale = (u: number) => (t < 1e-8 ? u : Math.sin(u * t) / Math.sin(t))
  const q = a.map(
    (x, i) => scale(1 - f) * x + (cosine < 0 ? -1 : 1) * scale(f) * b[i],
  )
  const length = Math.hypot(...q)
  if (!Number.isFinite(length) || length < 1e-8)
    throw new RangeError('四元数无效')
  return q.map((x) => x / length) as Q
}
export const armMoments = (d: Landing) =>
  [
    ...d.kinematics.checkpoints.map(({ utc, fraction }) => ({ utc, fraction })),
    { utc: d.utc, fraction: d.rawCk.INSIGHT_IDA_WRIST.interpolationFraction },
  ].sort((a, b) => a.fraction - b.fraction)
export function armAt(d: Landing, fraction: number) {
  const rotations: Record<string, Matrix> = { INSIGHT_LANDER: eye }
  const chain = d.kinematics
  // CK rotations convert a reference vector to joint axes. Transpose before using
  // each segment's fixed parent offset. FK matrices already map child to parent.
  function axes(name: string, depth = 0): Matrix {
    if (depth > 9) throw new Error('无法解析机械臂姿态')
    if (rotations[name]) return rotations[name]
    const q = d.rawCk[name],
      fixed = chain.fixed[name]
    if (!q && !fixed) throw new Error('缺少关节姿态')
    const result = q
      ? product(
          axes(q.reference, depth + 1),
          transpose(qmatrix(slerp(q.quaternionsScalarFirst, fraction))),
        )
      : product(axes(fixed.parent, depth + 1), fixed.matrix)
    rotations[name] = result
    return result
  }
  const points = {} as Record<Origin, V>
  function solve(key: Origin | 'lander', depth = 0): V {
    if (key === 'lander') return [0, 0, 0]
    if (depth > 10) throw new Error('无法解析机械臂尺寸')
    if (points[key]) return points[key]
    const edge = chain.links[key]
    const point = add(
      solve(edge.parent, depth + 1),
      transform(axes(edge.frame), edge.offset),
    )
    points[key] = point
    return point
  }
  for (const key of Object.keys(chain.links) as Origin[]) solve(key)
  return { points, rotations }
}
export const toSite = (d: Landing, p: V) =>
  transform(d.survey.idaToSite, toIda(subtract(p, base)))
export function reference(d: Landing, point: Point) {
  const row = d.survey.coordinates[point]
  const sm = row.slice(0, 3) as V
  const ida = toIda(subtract(sm, base)),
    site = toSite(d, sm)
  const listed = row.slice(6, 9) as V,
    idaListed = row.slice(3, 6) as V
  const closure = Math.max(
    ...[...subtract(ida, idaListed), ...subtract(site, listed)].map((v) =>
      Math.abs(v),
    ),
  )
  return { sm, ida, site, listed, idaListed, closure }
}
export function separation(d: Landing, from: Point, to: Point) {
  const delta = subtract(reference(d, to).listed, reference(d, from).listed)
  return {
    delta,
    horizontal: Math.hypot(delta[0], delta[1]),
    total: Math.hypot(...delta),
  }
}
export function lookDirection(d: Landing, v: V) {
  const sm = transform(d.rotationFrames.INSIGHT_HP3_RAD, unit(v))
  const local = transform(d.survey.idaToSite, toIda(sm))
  const bearing = ((Math.atan2(local[1], local[0]) * 180) / Math.PI + 360) % 360
  const down = (v: V) =>
    (Math.atan2(v[2], Math.hypot(v[0], v[1])) * 180) / Math.PI
  return { local, bearing, down: down(local), deck: down(sm) }
}
export function surveyCsv(d: Landing) {
  const out = [
    'reference,SM_x_m,SM_y_m,SM_z_m,IDA_X_m,IDA_Y_m,IDA_Z_m,Site_N_m,Site_E_m,Site_D_m,computed_N_m,computed_E_m,computed_D_m,max_IDA_Site_component_residual_mm',
  ]
  for (const p of Object.keys(locations) as Point[]) {
    const { site, closure } = reference(d, p)
    out.push(
      [
        p,
        ...d.survey.coordinates[p],
        ...site.map((x) => x.toFixed(9)),
        (closure * 1000).toFixed(6),
      ].join(','),
    )
  }
  return out.join('\r\n') + '\r\n'
}
export function armCsv(d: Landing) {
  const out = [
    'utc,sclk_fraction,record_type,point,naif,SM_x_m,SM_y_m,SM_z_m,Site_N_m,Site_E_m,Site_D_m',
  ]
  for (const { utc, fraction } of armMoments(d)) {
    const { points } = armAt(d, fraction)
    for (const name of Object.keys(joints) as Joint[]) {
      const sm = points[name]
      out.push(
        [
          utc,
          fraction,
          fraction === 0 || fraction === 1 ? 'endpoint' : 'interpolation',
          name,
          d.kinematics.links[name].point,
          ...[...sm, ...toSite(d, sm)].map((x) => x.toFixed(10)),
        ].join(','),
      )
    }
  }
  return out.join('\r\n') + '\r\n'
}
