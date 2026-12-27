import { fieldNotes } from '../softwareFieldData'

const ids = new Set(fieldNotes.map(n => n.id))
const known = (id: string) => ids.has(id) ? id : fieldNotes[0].id
const params = (hash: string) => new URLSearchParams(hash.slice(hash.indexOf('?') + 1))

function choice<T extends string | number>(initial: T, options: readonly T[]) {
  return (raw: string) => options.find(value => String(value) === raw) ?? initial
}
function range(initial: number, low: number, high: number, step = 1) {
  // Only the plate thickness has decimal ticks. Check them as integer tenths.
  const scale = step === 0.1 ? 10 : 1
  return (raw: string) => {
    if (!(scale === 1 ? /^\d{1,4}$/ : /^\d(?:\.\d)?$/).test(raw)) return initial
    const n = Number(raw)
    return n >= low && n <= high && (n * scale - low * scale) % (step * scale) === 0
      ? n : initial
  }
}

// All values are selections in public, versioned samples. The original files
// and these bounds are checked together by test-workbench-links.mjs.
const readers = {
  step: choice('input', ['input', 'operation', 'check'] as const),
  mode: choice('iof', ['iof', 'dn'] as const),
  raw: range(0, 0, 1),
  row: choice<number>(512, [256, 512, 768]),
  col: range(512, 1, 1024),
  record: range(500, 1, 756),
  cut: choice<number>(1, [0.5, 1, 2]),
  thickness: range(2, 1, 5, 0.1),
  periods: choice<number>(50, [1, 5, 10, 25, 50]),
  sample: range(3600, 0, 7200),
  contact: range(1, 0, 2),
  scene: range(0, 0, 4),
  x: range(120, 0, 240),
  y: range(90, 0, 180),
  point: range(1, 1, 5),
  capacity: range(300, 0, 600, 5),
  mast: range(8, 2, 60, 2),
  cycles: range(6, 1, 12),
}
export type TrialKey = keyof typeof readers
export type Trial = { [K in TrialKey]: ReturnType<typeof readers[K]> }
export type NumericField = Exclude<TrialKey, 'step' | 'mode'>

export function movePixel(key: string, row: number, col: number, rows: number[], width: number) {
  const index = rows.indexOf(row)
  switch (key) {
    case 'ArrowLeft': return { col: Math.max(1, col - 1) }
    case 'ArrowRight': return { col: Math.min(width, col + 1) }
    case 'ArrowUp': return { row: rows[Math.max(0, index - 1)] }
    case 'ArrowDown': return { row: rows[Math.min(rows.length - 1, index + 1)] }
    case 'Home': return { col: 1 }
    case 'End': return { col: width }
    default: return undefined
  }
}

const camera = ['row', 'col', 'mode', 'raw'] as const
const stars = ['record', 'cut', 'raw'] as const
const mars = ['scene', 'x', 'y'] as const
const controls: Record<string, readonly TrialKey[]> = {
  'jpl-vicar': camera, 'rms-opus': camera,
  'gaia-archive': stars, 'cds-aladin': stars, stilts: stars,
  pynastran: ['thickness', 'raw'], 'rebound-nbody': ['periods', 'raw'],
  spiceypy: ['sample', 'contact'], cosmographia: ['sample'],
  'lroc-quickmap': ['sample'], 'moon-data-cn': ['sample'],
  jmars: mars, 'mars-ode': mars,
  'ilrs-edc': ['point'], 'nasa-ion': ['capacity'], 'ansys-stk': ['mast'],
  'comsol-multiphysics': ['cycles'],
}
export const trialKeys = (id: string): readonly TrialKey[] =>
  Object.hasOwn(controls, id) ? controls[id] : []

function value<K extends TrialKey>(p: URLSearchParams, key: K): Trial[K] {
  const raw = p.getAll(key)
  return readers[key](raw.length === 1 ? raw[0] : '') as Trial[K]
}
export function readTrial<K extends TrialKey>(hash: string, key: K) {
  return value(params(hash), key)
}

function publicParams(id: string, input: URLSearchParams) {
  const output = new URLSearchParams({ bench: known(id) })
  const step = value(input, 'step')
  if (step !== 'input') output.set('step', step)
  for (const key of trialKeys(known(id))) {
    const current = value(input, key)
    if (key !== 'raw' || current === 1) output.set(key, String(current))
  }
  return output
}

// Start the shared URL from scratch. Directory searches, history state, file
// names, reader overlays and unknown keys must never reach the clipboard.
export function shareTrialUrl(id: string, href: string) {
  const url = new URL(href)
  const root = ['http:', 'https:'].includes(url.protocol) ? url.origin + url.pathname : ''
  return root + '#/resources?' + publicParams(id, params(url.hash))
}

function context(p: URLSearchParams) {
  const kept = new URLSearchParams(p)
  kept.delete('bench')
  for (const key of Object.keys(readers)) kept.delete(key)
  return kept
}
export function editTrialHash(hash: string, patch: Partial<Trial>) {
  const p = params(hash), id = p.get('bench')
  if (!/^#\/?resources\/?\?/.test(hash) || !id) return hash
  const kept = context(p)
  for (const [key, val] of Object.entries(patch)) p.set(key, String(val))
  const output = publicParams(id, p)
  kept.forEach((v, k) => output.append(k, v))
  return '#/resources?' + output
}

export function changeBenchHash(hash: string, next: string) {
  const p = params(hash)
  if (next === p.get('bench') && ids.has(next)) return hash
  const output = new URLSearchParams({ bench: known(next) })
  const kept = context(p)
  for (const key of ['read', 'model', 'part', 'assembly', 'spot', 'cabin']) kept.delete(key)
  kept.forEach((v, k) => output.append(k, v))
  return '#/resources?' + output
}

export function benchPlateHash(hash: string, plate: string) {
  const output = context(params(hash))
  output.delete('read')
  output.delete('plan')
  output.set('plate', plate)
  return '#/resources?' + output
}

export function trialSummary(id: string, hash: string) {
  const p = params(hash)
  const n = (k: NumericField) => value(p, k)
  switch (trialKeys(id)[0]) {
    case 'row': return '第 ' + n('row') + ' 行 · 第 ' + n('col') + ' 列 · ' +
      (value(p, 'mode') === 'dn' ? '未标定 DN' : '标定 I/F')
    case 'record': return '记录 ' + n('record') + ' · 自行半径 ' + n('cut') + ' mas/yr'
    case 'thickness': return '板厚 ' + n('thickness').toFixed(1) + ' mm'
    case 'periods': return '积分时长 ' + n('periods') + ' × 2π'
    case 'sample': return '起点后 ' + n('sample') + ' s' +
      (id === 'spiceypy' ? ' · ' + ['首条亮边', '圆心', '完整圆面'][n('contact')] : '')
    case 'scene': return '第 ' + (n('scene') + 1) + ' 景 · 像元 (' + n('x') + ', ' + n('y') + ')'
    case 'point': return '下里站 · 第 ' + n('point') + ' 窗'
    case 'capacity': return '缓存上限 ' + n('capacity') + ' MB'
    case 'mast': return '天线高度 ' + n('mast') + ' m'
    case 'cycles': return '传播 ' + n('cycles') + ' 圈'
    default: return ''
  }
}
