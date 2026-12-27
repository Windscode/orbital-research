/** Texture check on independent FITS windows. I/F samples are carried at
 * source precision. The UI preview and its contrast curve never enter ZNCC. */
export type Pairs = typeof import('../../public/data/osiris/pairs.json')
export type Patch = Pairs['grid'][number]
export type Cell = { x: number; y: number }
export type Radius = 4 | 8 | 16 | 32
export const limits: Radius[] = [4, 8, 16, 32]
export function loadPairs(meta: Pairs, raw: ArrayBuffer) {
  if (
    meta.version !== 1 ||
    meta.grid.length !== 64 ||
    raw.byteLength !== 56 * (49 * 49 + 97 * 97) * 4
  )
    throw Error('像对文件的长度或版本不匹配')
  const file = new DataView(raw),
    windows = new Float32Array(raw.byteLength / 4)
  for (let i = 0; i < windows.length; i++) {
    windows[i] = file.getFloat32(i * 4, true)
    if (!Number.isFinite(windows[i])) throw Error('像对文件含无效亮度')
  }
  let ptr = 0
  meta.grid.forEach((p, i) => {
    if (
      p.start !== (i < 32 ? 65 : 69) ||
      p.stop !== (i < 32 ? 69 : 70) ||
      p.u !== 116 + 114 * (i % 8) ||
      p.v !== 88 + 70 * (Math.floor(i / 8) % 4)
    )
      throw Error('抽样表顺序不匹配')
    if (p.offset < 0) {
      if (!(p.start === 69 && p.predicted[0] < 0 && p.peaks.length === 0))
        throw Error('越界记录不符')
    } else {
      if (p.offset !== ptr || p.jacobian.length !== 4 || p.peaks.length !== 5)
        throw Error('像对索引不连续')
      ptr += 49 * 49 + 97 * 97
    }
  })
  if (ptr !== windows.length) throw Error('缺少地表样本')
  return { meta, windows }
}
export const scoreAt = (x: number, y: number) => (y + 32) * 65 + x + 32
export function getPeak(field: Float64Array, radius: Radius | 0) {
  const result = { x: 0, y: 0, score: -Infinity }
  for (let j = radius ? -radius : 0; j <= radius; j++)
    for (let i = radius ? -radius : 0; i <= radius; i++) {
      const score = field[scoreAt(i, j)]
      if (score > result.score) Object.assign(result, { score, x: i, y: j })
    }
  return result
}
export function correlate(values: Float32Array, p: Patch) {
  if (p.offset < 0) return null
  const chip = values.subarray(p.offset, p.offset + 49 ** 2)
  const target = values.subarray(
    p.offset + 49 ** 2,
    p.offset + 49 ** 2 + 97 ** 2,
  )
  const template = new Float64Array(33 * 33)
  const [a, b, c, d] = p.jacobian
  const det = a * d - b * c
  let mean = 0,
    n = 0
  // Apply the inverse local image Jacobian, not a scale taken from the
  // distance to the asteroid's centre. All input coordinates are centres.
  for (let j = -16; j <= 16; j++)
    for (let i = -16; i <= 16; i++) {
      const u = (d * i - b * j) / det + 24,
        v = (a * j - c * i) / det + 24
      const x = Math.floor(u),
        y = Math.floor(v),
        dx = u - x,
        dy = v - y
      if (!(x >= 0 && x < 48 && y >= 0 && y < 48)) throw Error('仿射模型越界')
      const k = 49 * y + x
      const value =
        (1 - dx) * ((1 - dy) * chip[k] + dy * chip[k + 49]) +
        dx * ((1 - dy) * chip[k + 1] + dy * chip[k + 50])
      mean += value
      template[n++] = value
    }
  const delta = template.map((x) => x - mean / n)
  const norm = delta.reduce((a, b) => a + b * b, 0)
  if (!(norm > 0)) throw Error('模板缺少有效纹理')
  // 65 × 65 independent candidate placements. A direct sum gives an
  // independent check of the archive script's FFT on the full square.
  const field = new Float64Array(65 * 65)
  for (let j = 0; j <= 64; j++)
    for (let i = 0; i <= 64; i++) {
      let sum = 0,
        square = 0,
        cross = 0,
        k = 0
      for (let v = 0; v < 33; v++) {
        let at = (j + v) * 97 + i
        for (let u = 0; u < 33; u++) {
          const z = target[at++]
          sum += z
          square += z * z
          cross += z * delta[k++]
        }
      }
      const variance = square - (sum * sum) / n
      if (!(variance > 0)) throw Error('搜索窗口没有亮度变化')
      field[j * 65 + i] = cross / Math.sqrt(norm * variance)
    }
  for (const [k, r] of ([0, ...limits] as const).entries()) {
    const { x, y, score } = getPeak(field, r)
    const [mx, my, z] = p.peaks[k]
    if (mx !== x || my !== y || Math.abs(z - score) > 1e-8)
      throw Error('相关值与影像版本不符')
  }
  return { field, template, target }
}
export function crop(target: Float32Array, { x, y }: Cell) {
  const dst = new Float32Array(33 ** 2)
  for (let j = 0; j < 33; j++) {
    const i = (j + 32 + y) * 97 + 32 + x
    dst.set(target.subarray(i, i + 33), 33 * j)
  }
  return dst
}
export function distance(p: Patch, x: number, y: number) {
  const [a, b] = p.predicted
  return Math.hypot(Math.round(a) + x - a, Math.round(b) + y - b)
}
function median(values: number[]) {
  const seq = [...values].sort((a, b) => a - b)
  const i = seq.length >> 1
  return seq.length % 2 ? seq[i] : (seq[i - 1] + seq[i]) / 2
}
export function compare(grid: Patch[], radius: Radius) {
  const index = limits.indexOf(radius) + 1
  const valid = grid.filter((p) => p.offset >= 0)
  const tops = valid.map((p) => p.peaks[index])
  const scores = tops.map((m) => m[2])
  return {
    count: valid.length,
    high: scores.filter((z) => z >= 0.9).length,
    boundary: tops.filter(
      ([x, y]) => Math.max(Math.abs(x), Math.abs(y)) === radius,
    ).length,
    median: median(scores),
    medianDistance: median(
      valid.map((p, i) => distance(p, tops[i][0], tops[i][1])),
    ),
  }
}
export function pairTable(meta: Pairs) {
  const csv = [
    'from_samcam,to_samcam,point,u,v,predicted_u,predicted_v,method,radius_px,du_px,dv_px,zncc,residual_px,at_limit',
  ]
  meta.grid.forEach((p, k) => {
    const base = [p.start, p.stop, 1 + (k % 32), p.u, p.v, ...p.predicted]
    if (p.offset < 0)
      csv.push([...base, 'outside', '', '', '', '', '', ''].join(','))
    p.peaks.forEach(([x, y, z], i) => {
      const r = i ? limits[i - 1] : 0
      csv.push(
        [
          ...base,
          i ? 'peak' : 'prediction',
          r,
          x,
          y,
          z,
          distance(p, x, y).toFixed(8),
          r > 0 && Math.max(Math.abs(x), Math.abs(y)) === r ? 1 : 0,
        ].join(','),
      )
    })
  })
  return csv.join('\n') + '\n'
}
export function scoreTable(field: Float64Array, p: Patch) {
  const csv = ['from_samcam,to_samcam,u,v,du_px,dv_px,target_u,target_v,zncc']
  for (let y = -32; y <= 32; y++)
    for (let x = -32; x <= 32; x++)
      csv.push(
        [
          p.start,
          p.stop,
          p.u,
          p.v,
          x,
          y,
          Math.round(p.predicted[0]) + x,
          Math.round(p.predicted[1]) + y,
          field[scoreAt(x, y)].toFixed(10),
        ].join(','),
      )
  return csv.join('\n') + '\n'
}
