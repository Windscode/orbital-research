/** MAST products are repacked by public/repro/k2_drift.py. Times in this
 * module are the original FITS values. Positions are zero-based pixels. */
export type Vec = [number, number]
export type Star = {
  epic: number
  kp: number
  width: number
  height: number
  mask: number[]
  origin: Vec
  sky: Vec
  center: Vec
  cdelt: Vec
  pc: [number, number, number, number]
  maxDifference: number
  reference: {radiusDeg: number; expected: Vec; measured: Vec; rms: Vec}
}
export type Sensor = {
  meta: Star
  pixels: Float32Array
  quality: Uint32Array
  sap: Float32Array
  pdc: Float32Array
  col: Float32Array
  row: Float32Array
}
type Format = 'f8'|'f4'|'u4'|'u2'
type File = {name: string; url: string; range?: Vec; sha256: string; bytes: number}
export type Manifest = {
  schema: number
  arrays: [string, Format, number, boolean][]
  sources: File[]
  stars: [Star, Star]
  channel: number
  release: number
  boresight: Vec
  timeSlice: number
  first: number
  last: number
  shortFirst: number
  start: number
  stop: number
  lcSeconds: number
  scSeconds: number
  startUTC: string
  endUTC: string
  rawSha256: string
  rawBytes: number
  sha256: string
  bytes: number
}
export type Data = {
  meta: Manifest
  stars: [Sensor, Sensor]
  roll: Float64Array
  rollTime: Float64Array
  rollStart: Int32Array
  wheel1: Float64Array
  wheel3: Float64Array
  wheelTime: Float64Array
  wheelStart: Int32Array
  time: Float64Array
  corr: Float32Array
  timeB: Float64Array
  scTime: Float64Array
  scSAP: Float32Array
  scQuality: Uint32Array
}
const types = {f8:Float64Array, f4:Float32Array, u2:Uint16Array, u4:Uint32Array}
const littleEndian = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1

function ensure(ok: boolean) {
  if (!ok) throw new Error('K2 数据包与索引不一致')
}
function prefix(count: Uint16Array) {
  const start = new Int32Array(count.length + 1)
  for (let i = 0; i < count.length; ++i) start[i+1] = start[i] + count[i]
  return start
}
export function unpack(meta: Manifest, raw: Uint8Array): Data {
  const n = meta.stop - meta.start + 1, all = meta.last - meta.first + 1
  ensure(meta.schema === 1 && meta.rawBytes === raw.length && n === 196 && all === 3663)
  let offset = 0
  const values = new Map<string, Uint32Array|Uint16Array|Float32Array|Float64Array>()
  for (const [name, dtype, len, shuffled] of meta.arrays) {
    const Ctor = types[dtype], width = Ctor.BYTES_PER_ELEMENT
    const size = len * width
    ensure(!values.has(name) && Number.isInteger(len) && len > 0 && offset + size <= raw.length)
    const bytes = new Uint8Array(size)
    if (!shuffled && littleEndian) bytes.set(raw.subarray(offset, offset + size))
    else {
      // Restore byte planes within each numeric column, including NaNs.
      for (let j = 0; j < width; ++j) {
        let pos = littleEndian ? j : width - j - 1
        let k = offset + (shuffled ? j * len : j)
        for (; pos < size; pos += width, k += shuffled ? 1 : width) bytes[pos] = raw[k]
      }
    }
    values.set(name, new Ctor(bytes.buffer))
    offset += size
  }
  ensure(offset === raw.length)
  function get<K extends Format>(name: string, dtype: K, len: number) {
    const v = values.get(name)
    ensure(v instanceof types[dtype] && v.length === len)
    return v as InstanceType<typeof types[K]>
  }
  const rollStart = prefix(get('rollCount', 'u2', n))
  const wheelStart = prefix(get('wheelCount', 'u2', all))
  const nr = rollStart[n], nw = wheelStart[all]
  const sensor = (m: Star, id: string): Sensor => {
    ensure(m.mask.length === m.width * m.height)
    return {
      meta: m, pixels: get(id + 'Pixels','f4',n*m.mask.length),
      quality: get(id + 'Quality','u4',all),
      col: get(id + 'Col','f4',n), row: get(id + 'Row','f4',n),
      sap: get(id + 'SAP','f4',n), pdc: get(id + 'PDC','f4',n),
    }
  }
  return {
    meta, stars:[sensor(meta.stars[0],'a'), sensor(meta.stars[1],'b')],
    rollStart, wheelStart, roll: get('roll','f8',nr), rollTime: get('rollTime','f8',nr),
    wheel1: get('wheel1','f8',nw), wheel3: get('wheel3','f8',nw),
    wheelTime: get('wheelTime','f8',nw),
    time: get('time','f8',all), corr: get('corr','f4',all), timeB: get('timeB','f8',n),
    scTime: get('scTime','f8',n*30), scSAP: get('scSAP','f4',n*30),
    scQuality: get('scQuality','u4',all*30),
  }
}

export async function inflate(meta: Manifest, blob: ArrayBuffer) {
  ensure(meta.bytes === blob.byteLength)
  if (globalThis.crypto?.subtle) {
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',blob))
    ensure(Array.from(hash, b => b.toString(16).padStart(2,'0')).join('') === meta.sha256)
  }
  const stream = new Blob([blob]).stream().pipeThrough(new DecompressionStream('deflate'))
  return unpack(meta,new Uint8Array(await new Response(stream).arrayBuffer()))
}
