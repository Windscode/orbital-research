import { coordinates, type Catalog, type Point } from './brightness'

// MOLA MEGDR product version 2.0. Cell centres and offsets follow DSMAP.CAT.
// Raw topography is height above the areoid. All geometry uses mean radius.
type Vector = [number, number, number]
type SunScene = {
  id: string
  start: string
  observed: string
  stop: string
  sunKm: [Vector, Vector, Vector]
}
type Grid = {
  left: number
  top: number
  width: number
  height: number
  res: number
  west: number
  north: number
  stepM: number
  limitM: number
}
type Packet = {
  archive: string
  version: string
  cells: string
  layout: string
  sha256: string
  frame: string
  aberration: string
  radiusOffsetM: number
  sunRadiusKm: number
  near: Grid
  far: Grid
  scenes: SunScene[]
}
type Layer = Grid & { offsets: Int16Array; counts: Uint8Array | Int16Array }
export type Terrain = {
  near: Layer & { elevations: Int16Array }
  far: Layer
  scenes: SunScene[]
  radiusOffsetM: number
  sunRadiusKm: number
}
export type Plane = {
  side: 3 | 5
  measured: number
  slope: number
  aspect: number | null
  rmsM: number
  normal: Vector
}
export type Site = {
  lat: number
  lon: number
  elevationM: number
  radiusM: number
  eastM: number
  northM: number
  sample: number
  line: number
  shots: number
  measuredWeight: number
  fine: Plane
  wide: Plane
}
export type Illumination = {
  altitude: number
  azimuth: number
  incidence: number
  wideIncidence: number
  semiDiameter: number
  solarHour: number
  horizon: number
  blockerKm: number
  blockerWeight: number
  margin: number
  localHorizon: number
  localBlockerKm: number
  startAltitude: number
  stopAltitude: number
  startMargin: number
  stopMargin: number
}
type HorizonPoint = { km: number; angle: number; measuredWeight: number }

const rad = Math.PI / 180,
  deg = 1 / rad
const { acos, asin, atan, atan2, cos, floor, hypot, sin, sqrt } = Math
const wrap = (v: number, b: number) => ((v % b) + b) % b
const clamp = (v: number) => Math.max(-1, Math.min(1, v))
const digest =
  '75e498ab19c1e43958ab150f8617309289960414a4ab436cace9e42b432d6bed'

function checkGrid(g: Grid, expected: number[]) {
  return (
    g &&
    [
      g.left,
      g.top,
      g.width,
      g.height,
      g.res,
      g.west,
      g.north,
      g.stepM,
      g.limitM,
    ].every((n, i) => n === expected[i])
  )
}

export async function decodeTerrain(raw: unknown): Promise<Terrain> {
  const p = raw as Packet
  if (
    !p ||
    p.archive !== 'MGS-M-MOLA-5-MEGDR-L3-V1.0' ||
    p.version !== '2.0' ||
    p.frame !== 'IAU_MARS' ||
    p.aberration !== 'CN+S' ||
    p.radiusOffsetM !== 3396000 ||
    p.sunRadiusKm !== 695700 ||
    p.layout !==
      'MEGT128:i16be/MEGR128:i16be/MEGC128:u8/MEGR32:i16be/MEGC32:i16be' ||
    p.sha256 !== digest ||
    !checkGrid(p.near, [10232, 362, 154, 108, 128, 270, 44, 200, 12000]) ||
    !checkGrid(p.far, [11129, 1512, 176, 128, 32, 0, 90, 500, 100000]) ||
    !Array.isArray(p.scenes) ||
    p.scenes.length !== 5 ||
    new Set(p.scenes.map((s) => s.id)).size !== 5 ||
    !p.scenes.every(
      (s) =>
        Array.isArray(s.sunKm) &&
        s.sunKm.length === 3 &&
        s.sunKm.every(
          (v) =>
            Array.isArray(v) &&
            v.length === 3 &&
            v.every(Number.isFinite) &&
            hypot(...v) > 2e8 &&
            hypot(...v) < 2.6e8,
        ),
    )
  ) {
    throw new Error('MOLA 地形或太阳位置表与当前实验不一致')
  }
  const n = p.near.width * p.near.height,
    m = p.far.width * p.far.height
  const bytes = Uint8Array.from(atob(p.cells), (v) => v.charCodeAt(0))
  if (bytes.length !== 5 * n + 4 * m)
    throw new Error('MOLA 行列数与字节长度不符')
  if (globalThis.crypto?.subtle) {
    const hash = await crypto.subtle.digest('SHA-256', bytes)
    if (
      Array.from(new Uint8Array(hash), (v) =>
        v.toString(16).padStart(2, '0'),
      ).join('') !== digest
    ) {
      throw new Error('MOLA 地形校验失败')
    }
  }
  const view = new DataView(bytes.buffer)
  const signed = (offset: number, count: number) => {
    const values = new Int16Array(count)
    for (let i = 0; i < count; i++)
      values[i] = view.getInt16(offset + 2 * i, false)
    return values
  }
  const near = {
    ...p.near,
    elevations: signed(0, n),
    offsets: signed(2 * n, n),
    counts: bytes.slice(4 * n, 5 * n),
  }
  const far = {
    ...p.far,
    offsets: signed(5 * n, m),
    counts: signed(5 * n + 2 * m, m),
  }
  if (far.counts.some((v) => v < 0)) throw new Error('MOLA 测高计数无效')
  return {
    near,
    far,
    scenes: p.scenes,
    radiusOffsetM: p.radiusOffsetM,
    sunRadiusKm: p.sunRadiusKm,
  }
}

function mapPoint(c: Catalog, p: Point) {
  if (
    !Number.isInteger(p.x) ||
    !Number.isInteger(p.y) ||
    p.x < 0 ||
    p.x >= c.width ||
    p.y < 0 ||
    p.y >= c.height
  ) {
    throw new Error('地形采样点超出热图')
  }
  return coordinates(c, p)
}

function cell(g: Grid, lat: number, lon: number) {
  const x = (lon - g.west) * g.res - g.left - 0.5,
    y = (g.north - lat) * g.res - g.top - 0.5
  const i = floor(x),
    j = floor(y)
  if (!(i >= 0 && j >= 0 && i + 1 < g.width && j + 1 < g.height))
    throw new Error('地形查询超出原生格网')
  return { i: j * g.width + i, a: x - i, b: y - j, x, y }
}

type Cell = ReturnType<typeof cell>
function interpolate(
  g: Grid,
  values: Int16Array | Uint8Array,
  { i, a, b }: Cell,
  coverage = false,
) {
  const read = (at: number) => (coverage ? Number(values[at] > 0) : values[at])
  const row = (at: number) => (1 - a) * read(at) + a * read(at + 1)
  return (1 - b) * row(i) + b * row(i + g.width)
}

/** Lightweight sampling for a profile or contour. A DEM cell spans several thermal pixels. */
export function elevationAt(t: Terrain, c: Catalog, p: Point) {
  const { lat, lon } = mapPoint(c, p)
  return interpolate(t.near, t.near.elevations, cell(t.near, lat, lon))
}

/** Equal-weight fit of radius against local east/north tangent coordinates.
 *  The tangent origin is the selected point. A constant sphere yields zero slope.
 *  Azimuth is clockwise from north towards steepest descent. RMS is a fit residual.
 */
function plane(
  g: Layer,
  i: number,
  j: number,
  lat: number,
  lon: number,
  radius: number,
  side: 3 | 5,
): Plane {
  const half = (side - 1) / 2,
    n = side * side
  if (i < half || j < half || i + half >= g.width || j + half >= g.height)
    throw new Error('坡面拟合缺少邻格')
  const points: Vector[] = []
  const cf = cos(lat * rad),
    sf = sin(lat * rad)
  let measured = 0,
    sx = 0,
    sy = 0,
    sz = 0
  for (let y = j - half; y <= j + half; y++) {
    const phi = (g.north - (g.top + y + 0.5) / g.res) * rad
    for (let x = i - half; x <= i + half; x++) {
      const dl = (g.west + (g.left + x + 0.5) / g.res - lon) * rad
      const e = radius * cos(phi) * sin(dl),
        north = radius * (sin(phi) * cf - cos(phi) * sf * cos(dl))
      const at = y * g.width + x,
        z = g.offsets[at]
      points.push([e, north, z])
      sx += e
      sy += north
      sz += z
      if (g.counts[at] > 0) measured++
    }
  }
  sx /= n
  sy /= n
  sz /= n
  let xx = 0,
    yy = 0,
    xy = 0,
    xz = 0,
    yz = 0
  for (const [x, y, z] of points) {
    xx += (x - sx) ** 2
    yy += (y - sy) ** 2
    xy += (x - sx) * (y - sy)
    xz += (x - sx) * (z - sz)
    yz += (y - sy) * (z - sz)
  }
  const det = xx * yy - xy * xy
  const a = (yy * xz - xy * yz) / det,
    b = (xx * yz - xy * xz) / det
  const norm = hypot(1, a, b),
    s = hypot(a, b)
  const sum = points.reduce(
    (total, [x, y, z]) => total + (z - sz - a * (x - sx) - b * (y - sy)) ** 2,
    0,
  )
  return {
    side,
    measured,
    rmsM: sqrt(sum / n),
    normal: [-a / norm, -b / norm, 1 / norm],
    slope: atan(s) * deg,
    aspect: s > 1e-10 ? wrap(atan2(-a, -b) * deg, 360) : null,
  }
}

export function terrainAt(t: Terrain, c: Catalog, p: Point): Site {
  const { lat, lon } = mapPoint(c, p),
    g = t.near,
    q = cell(g, lat, lon)
  // Nearest native cell. East/south wins a half-cell tie.
  const i = floor(q.x + 0.5),
    j = floor(q.y + 0.5)
  const radiusM = t.radiusOffsetM + interpolate(g, g.offsets, q)
  const northM = (radiusM * rad) / g.res
  return {
    lat,
    lon,
    elevationM: interpolate(g, g.elevations, q),
    radiusM,
    northM,
    eastM: northM * cos(lat * rad),
    sample: g.left + i + 1,
    line: g.top + j + 1,
    shots: g.counts[j * g.width + i],
    measuredWeight: interpolate(g, g.counts, q, true),
    fine: plane(g, i, j, lat, lon, radiusM, 3),
    wide: plane(g, i, j, lat, lon, radiusM, 5),
  }
}

/** Sample a radial profile along a great circle on the local sphere.
 *  Quadrature spacing is finer than the source data and adds no resolution.
 *  Distances are surface arc lengths. Curvature matters along long rays.
 */
export function horizonProfile(
  t: Terrain,
  site: Site,
  azimuth: number,
): HorizonPoint[] {
  if (!Number.isFinite(azimuth)) throw new Error('地形剖面方位无效')
  const { radiusM: r, lat, lon } = site,
    sf = sin(lat * rad),
    cf = cos(lat * rad)
  const sa = sin(azimuth * rad),
    ca = cos(azimuth * rad)
  const points: HorizonPoint[] = []
  function sample(g: Layer, from: number) {
    for (let s = from + g.stepM; s <= g.limitM; s += g.stepM) {
      const arc = s / r,
        cs = cos(arc),
        sn = sin(arc)
      const sinLat = clamp(sf * cs + cf * sn * ca)
      const phi = asin(sinLat) * deg
      const lam = lon + atan2(sa * sn * cf, cs - sf * sinLat) * deg
      const q = cell(g, phi, lam),
        rd = t.radiusOffsetM + interpolate(g, g.offsets, q)
      // rd*cos(arc)-r in a form that preserves small differences.
      const rise = rd - r - 2 * rd * sin(arc / 2) ** 2
      points.push({
        km: s / 1000,
        angle: atan2(rise, rd * sn) * deg,
        measuredWeight: interpolate(g, g.counts, q, true),
      })
    }
  }
  sample(t.near, 0)
  sample(t.far, t.near.limitM)
  return points
}

function disk(t: Terrain, site: Site, v: Vector) {
  // Mars-centred apparent Sun vector (IAU_MARS, CN+S), corrected for site parallax.
  // Direct SPKCPO controls in the generator also include the observer's velocity.
  const [x, y, z] = v,
    phi = site.lat * rad,
    lon = site.lon * rad
  const h = x * cos(lon) + y * sin(lon),
    e = y * cos(lon) - x * sin(lon)
  const n = z * cos(phi) - h * sin(phi),
    up = z * sin(phi) + h * cos(phi) - site.radiusM / 1000
  const d = hypot(e, n, up),
    azimuth = wrap(atan2(e, n) * deg, 360),
    altitude = asin(clamp(up / d)) * deg
  const incidence = ({ normal: [a, b, c] }: Plane) =>
    acos(clamp((e * a + n * b + up * c) / d)) * deg
  const profile = horizonProfile(t, site, azimuth)
  let local = profile[0],
    peak = local
  for (const point of profile) {
    if (point.angle > peak.angle) peak = point
    if (point.km <= t.near.limitM / 1000 && point.angle > local.angle)
      local = point
  }
  return {
    altitude,
    azimuth,
    incidence: incidence(site.fine),
    wideIncidence: incidence(site.wide),
    solarHour: wrap(12 + (site.lon - atan2(y, x) * deg) / 15, 24),
    semiDiameter: asin(t.sunRadiusKm / d) * deg,
    localHorizon: local.angle,
    localBlockerKm: local.km,
    horizon: peak.angle,
    blockerKm: peak.km,
    blockerWeight: peak.measuredWeight,
    margin: altitude - peak.angle,
  }
}

/** Scene-centre observation UTC, plus separate results at the two scan endpoints.
 *  Margin measures the solar centre above the sampled horizon on that bearing.
 *  No claim about atmospheric transmission or the visible area of a finite disc.
 */
export function sunAt(t: Terrain, site: Site, sceneId: string): Illumination {
  const scene = t.scenes.find((s) => s.id === sceneId)
  if (!scene) throw new Error('找不到该景的太阳位置')
  const [start, centre, stop] = scene.sunKm.map((v) => disk(t, site, v))
  return {
    ...centre,
    startAltitude: start.altitude,
    stopAltitude: stop.altitude,
    startMargin: start.margin,
    stopMargin: stop.margin,
  }
}
