import { MAX_BYTES, normalizeLines, parseKvn, utc } from './kvn'
import type { Document, Method, Note, Record6, Segment, Vector6 } from './kvn'

export const CASES = [
  { id: 'shared', title: '共用端点', at: 150, intro: '两段各有 5 行。120、180、240 s 都写了两次，只有 180 s 同时可用。' },
  { id: 'tilt', title: '平面变更', at: 180, intro: '180 s 时轨道面瞬时转过 1°。交接处位置连续，两侧的速度不同。' },
  { id: 'gap', title: '可用缺口', at: 180, intro: '150 s 之后、210 s 之前都不准查询。试试两个边界和中间的重复样本。' },
  { id: 'overlap', title: '可用重叠', at: 180, intro: '两段都把 150 至 210 s 列为可用。样本可以重叠，可用区间却有冲突。' },
  { id: 'order', title: '段内乱序', at: 150, intro: '只对调 A 段的两条状态行。比较文本次序和时间轴上的位置。' },
  { id: 'units', title: '速度错填', at: 240, intro: '把 B 段 240 s 行的 m/s 数值直接写进 km/s 列。检查速度差，再看位置差。' },
] as const
export type CaseId = (typeof CASES)[number]['id']
export const REFERENCE = {
  epoch: Date.UTC(2026, 0, 1, 12) / 1000,
  radius: 7000,
  mu: 398600.4418,
  boundary: 180,
}
export const RATE = Math.sqrt(REFERENCE.mu / REFERENCE.radius ** 3)
export const SPEED = RATE * REFERENCE.radius
export const MIDPOINT_BIAS = REFERENCE.radius * (1 - Math.cos(RATE * 30))
export type Example = { id: CaseId; method: Method }
export type Model = Document & { example?: Example }
export type Inspection = { ok: true; model: Model } | { ok: false; error: Note }

export function truth(t: number, tilted = false): Vector6 {
  const r = REFERENCE.radius
  if (!tilted) {
    const c = Math.cos(RATE * t), s = Math.sin(RATE * t)
    return [r * c, r * s, 0, -SPEED * s, SPEED * c, 0]
  }
  // Rotate the orbital basis about the radial direction at the handover.
  const c = Math.cos(RATE * REFERENCE.boundary), s = Math.sin(RATE * REFERENCE.boundary)
  const q = Math.cos(Math.PI / 180), z = Math.sin(Math.PI / 180)
  const u = Math.cos(RATE * (t - REFERENCE.boundary)), v = Math.sin(RATE * (t - REFERENCE.boundary))
  return [
    r * (c*u - s*q*v), r * (s*u + c*q*v), r * z*v,
    -SPEED * (c*v + s*q*u), SPEED * (c*q*u - s*v), SPEED * z*u,
  ]
}

export function makeKvn(id: CaseId, method: Method = 'LINEAR') {
  const tag = (offset: number) => utc(REFERENCE.epoch + offset)
  const delta = id === 'gap' ? 30 : id === 'overlap' ? -30 : 0
  const lines = [
    'CCSDS_OEM_VERS = 3.0',
    'COMMENT Synthetic exercise only. Not for operational use. Originator is a local label.',
    'COMMENT Circular orbit, radius 7000 km, GM 398600.4418 km^3/s^2. No measurements.',
    'COMMENT Test case: ' + id + '. File may contain intentional defects.',
    ...(id === 'tilt' ? ['COMMENT Instantaneous 1 degree plane change at 12:03:00 UTC.'] : []),
    'CREATION_DATE = 2026-01-01T11:00:00',
    'ORIGINATOR = ORBITAL-TRAINING',
  ]
  for (const b of [false, true]) {
    const offsets = b ? [120,180,240,300,360] : id === 'order' ? [0,60,180,120,240] : [0,60,120,180,240]
    lines.push('', 'META_START', 'OBJECT_NAME = UNKNOWN', 'OBJECT_ID = UNKNOWN',
      'CENTER_NAME = EARTH', 'REF_FRAME = EME2000', 'TIME_SYSTEM = UTC',
      'START_TIME = ' + tag(offsets[0]),
      'USEABLE_START_TIME = ' + tag(b ? 180 + delta : 0),
      'USEABLE_STOP_TIME = ' + tag(b ? 360 : 180 - delta),
      'STOP_TIME = ' + tag(offsets.at(-1)!),
      'INTERPOLATION = ' + method,
      'INTERPOLATION_DEGREE = ' + (method === 'LINEAR' ? 1 : 3),
      'META_STOP')
    for (const t of offsets) {
      const values = truth(t, b && id === 'tilt')
      if (b && id === 'units' && t === 240) {
        for (let i = 3; i < 6; i++) values[i] *= 1000
      }
      lines.push([tag(t), ...values.map(n => n.toFixed(11))].join(' '))
    }
  }
  return lines.join('\n') + '\n'
}

const METHODS: Method[] = ['LINEAR', 'LAGRANGE']
function identify(text: string): Example | undefined {
  // Never infer an analytical reference from an arbitrary originator or comment.
  const normalized = normalizeLines(text)
  for (const {id} of CASES) {
    for (const method of METHODS) {
      if (makeKvn(id, method) === normalized) return { id, method }
    }
  }
}

export function inspectBytes(bytes: Uint8Array): Inspection {
  if (bytes.byteLength > MAX_BYTES || bytes.some(n => n > 127)) {
    return { ok: false, error: { type: 'profile', title: '文件不在读取范围内', detail: '仅打开不超过 32 KiB 的纯 ASCII 文本，不含 BOM。', lines: [] } }
  }
  const text = new TextDecoder().decode(bytes)
  const parsed = parseKvn(text)
  if (!parsed.ok) return parsed
  const example = identify(text)
  const model = { ...parsed.document, example }
  if (example) {
    for (const s of model.segments) {
      for (const input of s.samples) {
        const measured = norm(input.state, 3)
        if (Math.abs(measured - SPEED) > 1e-8) {
          model.notes.push({ type: 'physics', title: '速度约为预期的 ' + (measured / SPEED).toFixed(0) + ' 倍',
            detail: '按 §7.7.2.1，速度列一律按 km/s 解释。文本可读，数值与给定圆轨道不符。', lines: [input.line] })
        }
      }
    }
  }
  return { ok: true, model }
}

export function fixture(id: CaseId, method: Method = 'LINEAR'): Model {
  const result = inspectBytes(new TextEncoder().encode(makeKvn(id, method)))
  if (!result.ok) throw new Error('Internal fixture error: ' + result.error.title)
  return result.model
}

export const norm = (v: Vector6, start: 0 | 3) => Math.hypot(v[start], v[start+1], v[start+2])
export const distance = (a: Vector6,b: Vector6,start: 0 | 3) =>
  Math.hypot(a[start] - b[start], a[start+1] - b[start+1], a[start+2] - b[start+2])

type Calculation = { state: Vector6; nodes: Record6[]; exact: boolean }
type Prediction = { vector: Vector6; dr: number; dv: number }
export type Value = Calculation & { segment: Segment; comparison?: Prediction }

function evaluate(segment: Segment, t: number, method: Method): Calculation {
  if (segment.blocked || t < segment.begin || t > segment.end) throw new Error('Not a usable epoch')
  const rows = segment.samples
  const right = rows.findIndex(sample => sample.t >= t)
  if (right < 0 || (right === 0 && rows[0].t !== t)) throw new Error('Extrapolation refused')
  if (rows[right].t === t) return {state: rows[right].state, nodes: [rows[right]], exact: true}
  const count = method === 'LINEAR' ? 2 : 4
  const first = Math.max(0, Math.min(rows.length - count, right - count/2))
  const nodes = rows.slice(first, first + count)
  if (nodes.length !== count) throw new Error('Insufficient interpolation support')
  const state: Vector6 = [0,0,0,0,0,0]
  for (const x of nodes) {
    let w = 1
    for (const y of nodes) if (y !== x) w *= (t - y.t) / (x.t - y.t)
    for (let i = 0; i < 6; i++) state[i] += w * x.state[i]
  }
  return { state, nodes, exact: false }
}

function answer(segment: Segment, t: number, example?: Example, method = segment.method): Value {
  const calc = evaluate(segment, t, method)
  const vector = example ? truth(t, example.id === 'tilt' && segment.name === 'B') : undefined
  const comparison = vector && { vector, dr: distance(calc.state, vector, 0), dv: distance(calc.state, vector, 3) }
  return {...calc, segment, comparison}
}

export type Query = {
  status: 'outside' | 'excluded' | 'gap' | 'overlap' | 'blocked' | 'sample' | 'interpolated' | 'shared'
  title: string
  detail: string
  values: Value[]
  lines: number[]
  matches: Record6[]
}
export function query(model: Model, t: number): Query {
  const segments = model.segments
  const matches = segments.flatMap(s => s.samples.filter(row => row.t === t))
  const usable = segments.filter(s => s.begin <= t && s.end >= t)
  const avoid = (status: Query['status'], title: string, detail: string, lines: number[] = []): Query =>
    ({ status, title, detail, lines, values: [], matches })
  if (!Number.isFinite(t) || t < 0 || t > model.span) {
    return avoid('outside', '超出文件范围', '总区间以外没有可用样本。停止查询，不外推。')
  }
  if (!usable.length) {
    const [a,b] = segments
    if (b && t > a.end && t < b.begin) {
      return avoid('gap', '落在可用缺口', 'A 段到 ' + a.end + ' s 结束，B 段从 ' + b.begin + ' s 开始。不能跨段连线。', [a.refs.end,b.refs.begin])
    }
    const s = t < a.begin ? a : b ?? a
    return avoid('excluded', '不在可用区间', '即使有辅助样本，也不能把这个时刻的状态提供给使用方。', [s.refs.begin,s.refs.end])
  }
  if (usable.length > 1 && usable[0].end !== usable[1].begin) {
    return avoid('overlap', '可用区间冲突', '两个可用区间有正长度的交集。暂停冲突区内的查询，不能靠文件先后次序选段。', [usable[0].refs.end,usable[1].refs.begin])
  }
  const problem = usable.find(s => s.blocked)?.blocked
  if (problem) return avoid('blocked', problem.title, problem.detail, problem.lines)
  const values = usable.map(s => answer(s, t, model.example))
  const lines = values.flatMap(r => r.nodes.map(n => n.line))
  const common = { values, lines, matches }
  if (values.length > 1) {
    return { ...common, status: 'shared', title: '共用端点 · 分别求值', detail: '两个段都允许这个时刻。各算一次，保留交接前后两份状态，不取平均。' }
  }
  const item = values[0]
  const name = item.segment.name + ' 段'
  return item.exact
    ? { ...common, status:'sample', title: name + ' · 直接读取', detail:'查询命中原始行，不使用邻点。' }
    : { ...common, status:'interpolated', title: name + ' · 段内插值',
      detail: '只取 ' + name + '内的 ' + item.nodes.length + ' 个点。即使另一段有相同的采样时刻，也不借用。' }
}

/** Errors over one bracket inside a modelled segment. No interpolation across a gap. */
export function errorCurve(model: Model, t: number, result: Query) {
  if (!model.example || result.values.length !== 1) return
  const {segment} = result.values[0]
  const rows = segment.samples
  const right = rows.findIndex(r => t < r.t || (t === r.t && t === segment.end))
  if (right < 1) return
  const lower = Math.max(segment.begin, rows[right-1].t)
  const upper = Math.min(segment.end, rows[right].t)
  const overlaps = model.notes.some(note => note.type === 'standard')
  if (overlaps || upper <= lower) return
  const method = segment.method
  const compare = (x: number,m: Method) => answer(segment, x, model.example, m).comparison!.dr
  const step = (upper - lower) / 60
  const samples = Array.from({length:61}, (_,i) => compare(lower + i * step, method))
  const peak = Math.max(...samples)
  const alternative = compare(t, method === 'LINEAR' ? 'LAGRANGE' : 'LINEAR')
  return { lower, upper, samples, peak, method, alternative }
}
