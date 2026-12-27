export type XY = [number, number]
export const codes = ['S2', 'RE', 'P2', 'BL', 'ND', 'GR', 'P1', 'IR', 'S1'] as const
export type Key = typeof codes[number]
export type Sensor = { key: Key; ik: number; sensor: string; points: [XY, XY, XY] }
export type ArchiveLabel = {
  file: string; orbit: number; detector: string; event: string
  start: string; stop: string; firstEt: number; macro: number; samples: number
  lines: number; prefix: number; recordBytes: number; labelHash: string
  nread: number; intervals: {line:number;timing:string;delayMs:number}[]
}
type TimeMatch = { line: number; timing: string; midpoint: string; deltaMs: number }
export type Crossing = {
  key: Key; sec: number; xy: XY; slant: number; step: number; emission: number
  direction: [number, number, number]; record?: TimeMatch
}
export type Scan = { events: Crossing[]; path: XY[]; duration: number; convergence: number }
export type Orbit = {
  orbit: number; utc: string; et: number; half: number; step: number
  labels: Partial<Record<Key, ArchiveLabel>>; mola: Scan; ellipsoid: Scan
}
export type Dataset = {
  location: XY; axes: [number, number, number]; samples: { r: number[]; c: number[]; t: number[] }
  ellipsoidRadius: number; molaRadius: number; sensors: Sensor[]; passes: Orbit[]
}
export const name: Record<Key, string> = {
  S2: '立体 2', RE: '红光', P2: '测光 2', BL: '蓝光', ND: '正视',
  GR: '绿光', P1: '测光 1', IR: '近红外', S1: '立体 1',
}
export const photos = ['colour', 'relief', 'stereo', 'perspective'] as const
export type Photo = typeof photos[number]
export type Body = 'mola' | 'ellipsoid'
export type View = { orbit: number; body: Body; key: Key; image: Photo; at?: number }
export const productUrl = 'https://psa.esa.int/psa-tap/data?retrieval_access=DIRECT&retrieval_type=PRODUCT&tapclient=EPN-TAP&id=MEX-M-HRSC-3-RDR-EXT6-V4.0:DATA:'
export const credits = 'https://www.geo.fu-berlin.de/en/geol/fachrichtungen/planet/presse/2026_TharsisTholus/_content/faq_info/index.html'
export const isColour = (key: Key) => ['IR', 'RE', 'GR', 'BL'].includes(key)
export const signed = (number: number, digits = 1) => (number > 0 ? '+' : '') + number.toFixed(digits).replace('-', '−')
export const angle = (mm: number) => Math.atan(mm / 175) * 180 / Math.PI
export const surface = (body: Body) => body === 'mola' ? 'MOLA 半径' : '参考椭球'
export const pick = (scan: Scan, key: Key) => scan.events.find(e => e.key === key)!
export const clock = (pass: Orbit, sec: number) => new Date(Date.parse(pass.utc) + Math.round(sec * 1e3)).toISOString().slice(11, 23)
export const nearest = (scan: Scan, sec: number) =>
  scan.events.reduce((best, e) => Math.abs(e.sec - sec) < Math.abs(best.sec - sec) ? e : best)

// Three calibrated sight lines per CCD, on the plane z = +175 mm of
// MEX_HRSC_HEAD. These are directions looking out, not physical pixels.
export function channelY(sensor: Sensor, x: number) {
  const [a, b, c] = sensor.points
  const weight = (p: XY, q: XY, r: XY) => p[1] * (((x-q[0]) * (x-r[0])) / ((p[0]-q[0]) * (p[0]-r[0])))
  return weight(a,b,c) + weight(b,c,a) + weight(c,a,b)
}

// Fourth-order local Lagrange interpolation of the projected target.
// Card values come from the independent full SPICE solution.
export function position(pass: Orbit, body: Body, second: number): XY {
  const path = pass[body].path
  const u = (Math.min(pass.half, Math.max(-pass.half, second)) + pass.half) / pass.step
  const i = Math.max(0, Math.min(Math.floor(u) - 1, path.length - 4))
  const t = u - i
  const w = [-(t-1)*(t-2)*(t-3)/6, t*(t-2)*(t-3)/2, -t*(t-1)*(t-3)/2, t*(t-1)*(t-2)/6]
  return [0,1].map(k => w.reduce((v, weight, j) => v + weight * path[i+j][k], 0)) as XY
}

export function reconstruct(pass: Orbit, body: Body, sensor: Sensor) {
  const residual = (t: number) => {
    const [x,y] = position(pass,body,t)
    return y - channelY(sensor,x)
  }
  let left = -pass.half, right = pass.half
  const sign = residual(left)
  if (sign * residual(right) >= 0) return null
  for (let j=0;j<40;j++) {
    const t = (left + right)/2
    if (sign * residual(t) > 0) left = t
    else right = t
  }
  const t = (left + right)/2, [x] = position(pass,body,t)
  return (x < sensor.points[2][0] || x > sensor.points[0][0]) ? null : t
}

// Only the 12-byte timing fields of three adjacent line prefixes are copied.
// BREALFMT = RIEEE while the image samples themselves are MSB_INTEGER.
export function readTiming(record: Pick<TimeMatch,'timing'|'line'>) {
  const bytes = Uint8Array.from(record.timing.match(/../g)!, hex => parseInt(hex,16))
  const view = new DataView(bytes.buffer)
  return [0,12,24].map((offset,i) => {
    const startEt = view.getFloat64(offset,true)
    const exposureMs = view.getFloat32(offset+8,true)
    return { line: record.line+i-1, startEt, exposureMs, midpoint: startEt + exposureMs/2000 }
  })
}

export function readView(data: Dataset, hash: string): View {
  const query = new URLSearchParams(hash.split('?')[1])
  const pass = data.passes.find(row => String(row.orbit) === query.get('orbit')) ?? data.passes[0]
  const body = query.get('body') === 'ellipsoid' ? 'ellipsoid' : 'mola'
  const image = photos.find(p => p === query.get('image')) ?? 'colour'
  const raw = query.get('at')
  const at = raw && /^-?\d{1,3}(?:\.\d)?$/.test(raw) && Math.abs(Number(raw)) <= pass.half ? Number(raw) : undefined
  const key = at === undefined ? codes.find(k => k === query.get('ccd')) ?? 'ND' : nearest(pass[body],at).key
  return { orbit: pass.orbit, body, image, key, at }
}

export function address(view: View, base = '') {
  const q = new URLSearchParams(base.split('?')[1])
  q.set('view','hrsc')
  q.set('orbit', String(view.orbit))
  q.set('body',view.body)
  q.set('image',view.image)
  q.set('ccd',view.key)
  if (view.at === undefined) q.delete('at')
  else q.set('at',view.at.toFixed(1))
  return '#/research?' + q.toString()
}
