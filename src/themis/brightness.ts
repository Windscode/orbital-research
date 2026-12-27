// PDS3 THEMIS IRPBT v1 only. The projection offsets in later products differ.
export type Scene = {
  id: string
  url: string
  sha256: string
  observed: string
  solar: number
  ls: number
  incidence: number
  product: number
  version: string
  lines: number
  samples: number
  sampleOffset: number
  lineOffset: number
  central: number
  scale: number
  offset: number
  width: number
  height: number
  left: number
  top: number
  digest: string
  projectedDigest: string
  missing: number
}
export type Catalog = {
  archive: string
  lat: number
  lon: number
  res: number
  width: number
  height: number
  query: string
  scenes: Scene[]
}
export type Point = { x: number; y: number }
export type Pair = (typeof pairs)[number]
export const pairs = [
  { key: 'spring', title: '2009 · 午后与凌晨', a: 0, b: 1 },
  { key: 'summer', title: '2003 · 傍晚与凌晨', a: 2, b: 3 },
  { key: 'predawn', title: '2002 / 03 · 两个凌晨', a: 4, b: 3 },
] as const
export const extents = [1, 5, 11] as const
export const order = ['local', 'same', 'delta'] as const
export type Mode = (typeof order)[number]
export type Settings = Point & { pair: Pair; side: number; mode: Mode }
function bounded(s: string | null, n: number) {
  return s && /^\d+$/.test(s) && Number(s) < n ? Number(s) : Math.floor(n / 2)
}
export function settings(hash: string): Settings {
  const p = new URLSearchParams(hash.split('?')[1])
  return {
    pair: pairs.find((v) => p.get('pair') === v.key) ?? pairs[0],
    side: extents.find((v) => String(v) === p.get('side')) ?? 1,
    mode: order.find((v) => p.get('scale') === v) ?? 'local',
    x: bounded(p.get('x'), 241),
    y: bounded(p.get('y'), 181),
  }
}
export const address = (s: Settings) =>
  '#/lab?experiment=themis&pair=' +
  s.pair.key +
  '&x=' +
  s.x +
  '&y=' +
  s.y +
  '&scale=' +
  s.mode +
  '&side=' +
  s.side
const cos = (deg: number) => Math.cos((deg * Math.PI) / 180)
export function coordinates(c: Catalog, p: Point) {
  const lat = c.lat + ((c.height - 1) / 2 - p.y) / c.res
  const lon = c.lon + (p.x - (c.width - 1) / 2) / (c.res * cos(c.lat))
  return { lat, lon }
}
export function sourceCell(c: Catalog, s: Scene, p: Point) {
  const { lat, lon } = coordinates(c, p)
  const line = Math.round(-lat * c.res - s.lineOffset)
  const sample = Math.round(
    (lon - s.central) * cos(lat) * c.res - s.sampleOffset,
  )
  const x = sample - s.left,
    y = line - s.top
  if (x < 0 || x >= s.width || y < 0 || y >= s.height)
    throw new Error('采样超出已归档的条带')
  return { line: line + 1, sample: sample + 1, index: y * s.width + x }
}
export function decode(c: Catalog, s: Scene, bytes: Uint8Array) {
  if (
    c.archive !== 'ODY-M-THM-5-IRPBT-V1.0' ||
    c.width !== 241 ||
    c.height !== 181 ||
    s.width * s.height !== bytes.length ||
    !(s.scale > 0) ||
    !Number.isFinite(s.offset) ||
    c.res !== 592.747
  )
    throw new Error('亮温文件与目录不一致')
  const n = c.width * c.height,
    dn = new Uint8Array(n),
    k = new Float64Array(n)
  let missing = 0
  const sorted: number[] = []
  for (let y = 0, i = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++, i++) {
      const v = bytes[sourceCell(c, s, { x, y }).index]
      dn[i] = v
      if (!v) {
        k[i] = NaN
        missing++
        continue
      }
      k[i] = s.offset + s.scale * v
      sorted.push(k[i])
    }
  if (missing !== s.missing || !sorted.length)
    throw new Error('空值与标注不一致')
  const domain = limits(sorted)
  return { info: s, dn, k, domain }
}
function limits(values: number[]): [number, number] {
  values.sort((a, b) => a - b)
  const at = (q: number) => values[Math.floor(q * (values.length - 1))]
  return [Math.floor(at(0.01)), Math.ceil(at(0.99))]
}
export type Field = ReturnType<typeof decode>
export function compare(a: Field, b: Field) {
  const delta = new Float64Array(a.k.length)
  const valid: number[] = []
  for (let i = 0; i < delta.length; i++) {
    const v = (delta[i] = a.k[i] - b.k[i])
    if (Number.isFinite(v)) valid.push(v)
  }
  if (!valid.length) throw new Error('所选观测没有共同有效区域')
  const domain = limits(valid)
  return {
    a,
    b,
    delta,
    domain,
    count: valid.length,
    joint: [
      Math.min(a.domain[0], b.domain[0]),
      Math.max(a.domain[1], b.domain[1]),
    ] as [number, number],
  }
}
export type Match = ReturnType<typeof compare>
/** Window means use exactly the same set of paired map cells, including at edges. */
export function measure(c: Catalog, m: Match, p: Point, side: number) {
  if (
    !Number.isInteger(p.x) ||
    !Number.isInteger(p.y) ||
    p.x < 0 ||
    p.y < 0 ||
    p.x >= c.width ||
    p.y >= c.height ||
    !extents.some((n) => n === side)
  )
    throw new Error('无效采样范围')
  let count = 0,
    total = 0,
    a = 0,
    b = 0,
    min = Infinity,
    max = -Infinity
  const half = (side - 1) / 2
  for (
    let y = Math.max(p.y - half, 0);
    y <= Math.min(p.y + half, c.height - 1);
    y++
  )
    for (
      let x = Math.max(p.x - half, 0);
      x <= Math.min(p.x + half, c.width - 1);
      x++
    ) {
      total++
      const i = y * c.width + x,
        d = m.delta[i]
      if (!Number.isFinite(d)) continue
      min = Math.min(min, d)
      max = Math.max(max, d)
      a += m.a.k[i]
      b += m.b.k[i]
      count++
    }
  return {
    count,
    total,
    a: a / count,
    b: b / count,
    delta: count ? a / count - b / count : NaN,
    min: count ? min : NaN,
    max: count ? max : NaN,
  }
}
export function pointSample(c: Catalog, f: Field, p: Point) {
  const i = p.y * c.width + p.x
  return { ...sourceCell(c, f.info, p), dn: f.dn[i], k: f.k[i] }
}
export function hour(t: number) {
  const min = Math.round(t * 60)
  return [Math.floor(min / 60) % 24, min % 60]
    .map((v) => String(v).padStart(2, '0'))
    .join(':')
}
export function profileCsv(c: Catalog, m: Match, s: Settings) {
  const fixed = (v: number) => (Number.isFinite(v) ? v.toFixed(6) : '')
  const header = [
    'grid_x_0',
    'grid_y_0',
    'east_km_nominal',
    'lat_planetocentric_deg',
    'lon_east_deg',
    ...['A', 'B'].flatMap((k) =>
      [
        'product',
        'utc',
        'sample_1',
        'line_1',
        'DN_0_is_null',
        'brightness_K',
      ].map((f) => k + '_' + f),
    ),
    'A_minus_B_K',
    'window_width_px',
    'in_bounds',
    'paired',
    'paired_A_mean_K',
    'paired_B_mean_K',
    'paired_delta_mean_K',
  ]
  const result = [header.join(',')]
  for (let x = 0; x < c.width; x++) {
    const p = { x, y: s.y },
      pos = coordinates(c, p),
      stat = measure(c, m, p, s.side)
    const fields = [m.a, m.b].flatMap((f) => {
      const v = pointSample(c, f, p)
      return [f.info.id, f.info.observed, v.sample, v.line, v.dn, fixed(v.k)]
    })
    result.push(
      [
        x,
        s.y,
        ((x - 120) * 0.1).toFixed(1),
        fixed(pos.lat),
        fixed(pos.lon),
        ...fields,
        fixed(m.delta[s.y * c.width + x]),
        s.side,
        stat.total,
        stat.count,
        fixed(stat.a),
        fixed(stat.b),
        fixed(stat.delta),
      ].join(','),
    )
  }
  return result.join('\r\n') + '\r\n'
}
