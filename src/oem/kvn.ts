/** Deliberately small OEM 3.0 KVN profile. Local text in, plain values out.
 *  Standards checks, reader restrictions and model checks remain distinct.
 *  CCSDS 502.0-B-3 tables 5-2/5-3 and §§5.2.4, 7.3–7.8.
 */
export const MAX_BYTES = 32 * 1024
export const MAX_SPAN = 3600
export const MAX_SAMPLES = 32
export type Method = 'LINEAR' | 'LAGRANGE'
export type Vector6 = [number, number, number, number, number, number]
export type Record6 = { t: number; state: Vector6; line: number }
export type Note = {
  type: 'standard' | 'profile' | 'coverage' | 'physics'
  title: string
  detail: string
  lines: number[]
}
export type Segment = {
  name: 'A' | 'B'
  start: number
  stop: number
  begin: number
  end: number
  method: Method
  samples: Record6[]
  refs: { start: number; stop: number; begin: number; end: number; method: number; time: number }
  blocked?: Note
}
export type Document = {
  lines: string[]
  epoch: number // UTC seconds since Unix epoch. All data rows on one day, no leap second.
  span: number
  segments: Segment[]
  notes: Note[]
}
export type Parsed = { ok: true; document: Document } | { ok: false; error: Note }

const makeNote = (type: Note['type'], title: string, detail: string, ...lines: number[]): Note =>
  ({ type, title, detail, lines: [...new Set(lines.filter(n => n > 0))] })
class Invalid extends Error {
  constructor(readonly note: Note) { super(note.title) }
}
function reject(line: number, message: string, detail: string, type: Note['type'] = 'standard'): never {
  throw new Invalid(makeNote(type, message, detail, line))
}
function unsupported(line: number, message: string, detail: string): never {
  return reject(line, message, detail, 'profile')
}

export function utc(seconds: number) {
  return new Date(seconds * 1000).toISOString().slice(0, 19)
}

type Field = { value: string; line: number }
function epochOf(field: Field) {
  const { value, line } = field
  const match = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.0{1,14})?Z?$/.exec(value)
  if (!match || match[1].endsWith(':60')) {
    return unsupported(line, '时间超出读取范围', '本工具读取 UTC 日历日和整秒，可带 Z。暂不处理年积日、亚秒或闰秒。')
  }
  const n = Date.parse(match[1] + 'Z') / 1000
  if (!Number.isSafeInteger(n) || utc(n) !== match[1]) reject(line, '无效的日历时刻', '检查年、月、日和时分秒。')
  return n
}
function scalar(value: string, line: number) {
  const match = /^[+-]?(\d+)(?:\.(\d+))?(?:[Ee]([+-]?\d+))?$/.exec(value)
  if (!match) reject(line, '状态分量不是十进制数', '请检查数值写法。状态行不能附加单位、逗号或括号。')
  if (match[1].length + (match[2]?.length || 0) > 16 || (match[3] && (match[1].length !== 1 || !match[2]))) {
    reject(line, '数值位数或指数写法有误', '按 §7.5.6–7，定点数或尾数限 16 位数字。指数写法的尾数小数点前应有一位。')
  }
  const n = Number(value)
  if (!Number.isFinite(n) || Math.abs(n) > 1e9 || (n !== 0 && Math.abs(n) < 1e-15) ||
      (n === 0 && /[1-9]/.test(value.split(/[Ee]/)[0]))) {
    unsupported(line, '分量超出算例范围', '非零数值的绝对值须在 10⁻¹⁵ 到 10⁹ 之间。')
  }
  return n
}

export function normalizeLines(text: string) {
  return text.replace(/\r\n|\n\r|\r/g, '\n')
}

function parse(text: string): Document {
  if (text.length > MAX_BYTES) unsupported(0, '文件过大', '上限为 32 KiB。')
  const normalized = normalizeLines(text)
  const lines = normalized.split('\n')
  if (lines.at(-1) === '') lines.pop()
  if (lines.length > 256) unsupported(0, '行数超出读取范围', '最多读取 256 个物理行，含空白行。')
  if (!lines.length) reject(0, '文件为空', '请使用导出的 OEM 文本。')
  if (!normalized.endsWith('\n')) reject(lines.length, '缺少行终止符', '§7.3.7 要求最后一行也以换行符结束。')
  const fields: Field[] = []
  lines.forEach((raw, i) => {
    if (raw.length > 254) reject(i + 1, '单行超过 254 字符', '§7.3.2 的长度限制不计行尾换行符。')
    if (/[^\x20-\x7e]/.test(raw)) reject(i + 1, '含非打印 ASCII 字符', '§7.3.4 的 KVN 行只接受可打印 ASCII 和空格，不能使用制表符。')
    if (raw.trim()) fields.push({ line: i + 1, value: raw.trim() })
  })
  let cursor = 0
  const here = (): Field => fields[cursor] || { line: lines.length, value: '' }
  const marker = (key: string) => {
    if (here().value !== key) unsupported(here().line, '此处需要 ' + key, '请检查结构和表 5-2、5-3 所列顺序。扩展字段可能超出读取范围。')
    cursor++
  }
  const comments = () => { while (here().value.startsWith('COMMENT ')) cursor++ }
  const nextKey = () => /^([A-Z][A-Z_0-9]*) *=/.exec(here().value)?.[1]
  function read(key: string): Field {
    const { value, line } = here()
    if (nextKey() !== key) unsupported(line, '预期字段 ' + key, '检查字段是否缺失、重复或顺序有误。本工具只接受指定的字段子集。')
    cursor++
    const contents = value.slice(value.indexOf('=') + 1).trim()
    if (!contents) reject(line, '赋值格式有误', '每行只能有一组非空的关键词和值。')
    if (contents.includes('=')) unsupported(line, '赋值内容含等号', '本工具不解析含多个等号的行。')
    return { line, value: contents }
  }
  function limit(field: Field, expected: string, key: string) {
    if (field.value !== expected) unsupported(field.line, '未支持的 ' + key, '本练习只读取 ' + expected + '。不支持的选项可能仍是有效的 OEM。')
  }

  limit(read('CCSDS_OEM_VERS'), '3.0', 'OEM 版本')
  comments()
  if (nextKey() === 'CLASSIFICATION') read('CLASSIFICATION')
  epochOf(read('CREATION_DATE'))
  read('ORIGINATOR')
  if (nextKey() === 'MESSAGE_ID') read('MESSAGE_ID')
  let epoch = 0
  let objectKey = ''
  const segments: Segment[] = []
  const notes: Note[] = []
  do {
    if (segments.length === 2) unsupported(here().line, '超过两段', '本工具仅比较一个或两个星历段。')
    marker('META_START')
    comments()
    const name = read('OBJECT_NAME')
    const id = read('OBJECT_ID')
    const currentObject = [name.value, id.value].map(v => v.replace(/[_ ]+/g, ' ')).join('\n')
    if (segments.length && currentObject !== objectKey) unsupported(id.line, '对象标识不一致', '§5.1.3 要求单一对象。本工具要求两个对象字段逐段一致。')
    objectKey = currentObject
    limit(read('CENTER_NAME'), 'EARTH', '中心天体')
    limit(read('REF_FRAME'), 'EME2000', '参考系')
    const system = read('TIME_SYSTEM')
    if (segments.length && system.value.toUpperCase() !== 'UTC') reject(system.line, '时间系统改变', '§5.2.4.5 要求整份 OEM 的时间系统保持一致。')
    limit(system, 'UTC', '时间系统')
    const first = read('START_TIME')
    const from = nextKey() === 'USEABLE_START_TIME' ? read('USEABLE_START_TIME') : first
    const until = nextKey() === 'USEABLE_STOP_TIME' ? read('USEABLE_STOP_TIME') : undefined
    const last = read('STOP_TIME')
    const interpolation = read('INTERPOLATION')
    const method = interpolation.value
    if (method !== 'LINEAR' && method !== 'LAGRANGE') unsupported(interpolation.line, '未支持的插值方法', '可用 LINEAR 一次或 LAGRANGE 三次。')
    if (nextKey() !== 'INTERPOLATION_DEGREE') reject(here().line, '没有插值次数', '表 5-3 要求给出 INTERPOLATION 时同时填写 INTERPOLATION_DEGREE。')
    const degree = read('INTERPOLATION_DEGREE')
    limit(degree, method === 'LINEAR' ? '1' : '3', '插值次数')
    marker('META_STOP')
    comments()
    if (!segments.length) epoch = epochOf(first)
    const offset = (value: Field) => epochOf(value) - epoch
    const start = offset(first), stop = offset(last), begin = offset(from), end = offset(until ?? last)
    if (start < 0 || stop > MAX_SPAN || Math.floor((epoch + stop) / 86400) !== Math.floor(epoch / 86400)) {
      unsupported(last.line, '超过演示时间范围', '两段须从首段起点计时，限同一 UTC 日内一小时。')
    }
    if (!(start < stop && begin >= start && begin <= end && end <= stop)) {
      reject(first.line, '时段边界不一致', '检查表 5-3 的起止时刻和可用范围。可用区间应包含在总区间内。')
    }
    if (begin === end) unsupported(from.line, '零时长可用区间', '本工具只比较有正时长的可用区间。')
    const samples: Record6[] = []
    let blocked: Note | undefined
    while (cursor < fields.length && here().value !== 'META_START') {
      const { value, line } = fields[cursor++]
      if (value === 'COVARIANCE_START') unsupported(line, '含协方差段', '本工具只处理位置、速度六个状态分量。')
      if (value.startsWith('COMMENT')) reject(line, '数据行之间插入了注释', '§7.8.9 允许在数据段开头注释，不能把注释放入连续的历元行之间。')
      if (samples.length >= MAX_SAMPLES) unsupported(line, '采样点过多', '每段最多读取 32 行状态。')
      const [stamp, ...rest] = value.split(/ +/)
      if (rest.length === 9) unsupported(line, '含加速度列', '本工具只读取历元和六个状态分量。')
      if (rest.length !== 6) reject(line, '状态列数不匹配', '§5.2.4 规定历元后依次为三列位置、三列速度，可另有三列加速度。单位不写入数据行。')
      const t = offset({ value: stamp, line })
      const state = rest.map(n => scalar(n, line)) as Vector6
      const prev = samples.at(-1)
      if (prev && t <= prev.t && !blocked) {
        blocked = makeNote('profile', '段内时刻未递增', '本工具要求同段时刻严格递增。保留原序，不自动排序或跨段补点。', prev.line, line)
      }
      if (t < start || t > stop) reject(line, '采样点超出总区间', '检查本段 START_TIME 与 STOP_TIME。')
      samples.push({ t, state, line })
    }
    if (new Set(samples.map(row => row.t)).size <= Number(degree.value)) {
      blocked = makeNote('standard', '本段采样点不足', '§5.2.4.7 要求满足推荐插值所需点数。本段至少需 ' + (Number(degree.value) + 1) + ' 个不同时刻。', degree.line)
    } else if (!blocked && (samples[0].t !== start || samples.at(-1)!.t !== stop)) {
      blocked = makeNote('profile', '总区间与样本不符', '本工具要求首末样本正好给出标注的总区间，不外推。', first.line, last.line)
    }
    if (blocked) notes.push(blocked)
    segments.push({
      name: segments.length === 0 ? 'A' : 'B', start, stop, begin, end, samples, method, blocked,
      refs: { start: first.line, stop: last.line, begin: from.line, end: (until ?? last).line, method: interpolation.line, time: system.line },
    })
  } while (cursor < fields.length)

  const [a,b] = segments
  if (b) {
    if (b.begin < a.begin || b.end < a.end) unsupported(b.refs.begin, '时段顺序不在本工具范围内', '本工具按先 A 后 B 的可用时间顺序读取两段。')
    const shared = Math.min(a.end, b.end) - b.begin
    if (shared > 0) notes.push(makeNote('standard', '可用区间重叠 ' + shared + ' s', '§5.2.4.4 允许相邻段共用端点，不能共用一段时长。冲突区内不选段。', a.refs.end, b.refs.begin))
    else if (shared < 0) notes.push(makeNote('coverage', '可用区间缺口 ' + (-shared) + ' s', '文件可以保留辅助样本。缺口内没有可用星历，两端仍可查询。', a.refs.end, b.refs.begin))
  }
  return { epoch, span: Math.max(...segments.map(s => s.stop)), segments, notes, lines }
}

export function parseKvn(text: string): Parsed {
  try { return { ok: true, document: parse(text) } }
  catch (e) {
    if (e instanceof Invalid) return { ok: false, error: e.note }
    throw e
  }
}
