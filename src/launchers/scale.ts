import rows from '../../research/launcher-scale-v26.json'

export const launchers = rows
export type Launcher = (typeof launchers)[number]
export type Pair = [string, string]
export type Settings = { pair: Pair; focus: 0 | 1; cut: boolean; level: number }
export const lowerEngines = (r: Launcher) => r.count + r.boosters * r.each
export const maxHeight = 130
export function findLauncher(id: string) {
  return launchers.find((row) => row.id === id)!
}
export const examples: {
  pair: Pair
  title: string
  level: number
  note: string
}[] = [
  {
    pair: ['falcon-9', 'falcon-heavy'],
    title: '同样高的两枚火箭',
    level: 12,
    note: '把横切线拉到 60 米。两枚箭的标准整流罩在图上等宽。再回到 12 米，观察一级筒段两边多出的结构。',
  },
  {
    pair: ['sls-block-1', 'new-glenn'],
    title: '相差约三十厘米',
    level: 35,
    note: '整箭只差约 0.3 米，外形差别却很明显。SLS 的中段还并联着两枚固体助推器，向上会收窄到 Orion。',
  },
  {
    pair: ['h3', 'ariane-6'],
    title: '四枚助推器',
    level: 7,
    note: '两型高度相近，各有四枚固体助推器。底视能分清芯级的发动机数，横切则能解释为什么侧视数不全助推器。',
  },
  {
    pair: ['long-march-5', 'ariane-6'],
    title: '液体与固体',
    level: 1,
    note: '从最低喷口往上 1 米。长征五号每枚助推器下方有两只喷管，阿丽亚娜 64 每枚只有一只。',
  },
  {
    pair: ['saturn-v', 'starship'],
    title: '百米级组合体',
    level: 80,
    note: '80 米处，土星五号已收窄到直径约 6.6 米的 S-IVB 段。星舰的上级仍保持九米级直径。注意逃逸塔也计入总高度。',
  },
  {
    pair: ['falcon-9', 'electron'],
    title: '一级都有九台',
    level: 0.35,
    note: '靠近尾部对照九只喷管的排布。发动机数相同，直筒直径却相差约三倍。不能从喷口数推算总推力。',
  },
]
export const initial: Settings = {
  pair: examples[0].pair,
  level: examples[0].level,
  focus: 0,
  cut: false,
}
export function matchExample(pair: Pair) {
  return examples.find((v) => pair.every((x) => v.pair.includes(x)))
}
export function replaceLauncher(pair: Pair, i: 0 | 1, id: string): Pair {
  const next: Pair = [...pair]
  if (next[1 - i] === id) next[1 - i] = next[i]
  next[i] = id
  return next
}
export const round = (v: number) => Number(v.toFixed(2))
export const clip = (v: number) => round(Math.max(0, Math.min(maxHeight, v)))
export function ceiling(pair: Pair, cut: boolean) {
  if (!cut) return maxHeight
  const height = Math.max(...pair.map((id) => findLauncher(id).height))
  return 10 * Math.ceil((height + 1.5) / 10)
}
export function updateSettings(s: Settings, patch: Partial<Settings>) {
  const next = { ...s, ...patch }
  const max = ceiling(next.pair, next.cut)
  if (
    next.cut &&
    patch.level === undefined &&
    (!s.cut || patch.pair) &&
    next.pair.every((id) => next.level >= findLauncher(id).height)
  ) {
    next.level = matchExample(next.pair)?.level ?? initial.level
  }
  next.level = Math.min(max, clip(next.level))
  return next
}
export function readSettings(q: URLSearchParams): Settings {
  const ids = q.get('pair')?.split(',')
  const pair: Pair =
    ids?.length === 2 && ids[0] !== ids[1] && ids.every(findLauncher)
      ? [ids[0], ids[1]]
      : initial.pair
  const num = q.get('level') || ''
  const level =
    /^\d{1,3}(?:\.\d{1,2})?$/.test(num) && +num <= maxHeight
      ? +num
      : (matchExample(pair)?.level ?? initial.level)
  return {
    pair,
    level: Math.min(level, ceiling(pair, q.get('cut') === '1')),
    focus: q.get('next') === 'b' ? 1 : 0,
    cut: q.get('cut') === '1',
  }
}
export function launcherHash(s: Settings, p = new URLSearchParams()) {
  const q = new URLSearchParams(p)
  for (const k of [
    'pair',
    'level',
    'cut',
    'next',
    'align',
    'basis',
    'pos',
    'pin',
  ])
    q.delete(k)
  q.set('exhibit', 'scale')
  q.set('axis', 'height')
  if (s.pair.join() !== initial.pair.join()) q.set('pair', s.pair.join())
  if (s.cut) q.set('cut', '1')
  if (s.level !== (matchExample(s.pair)?.level ?? initial.level))
    q.set('level', String(s.level))
  if (s.focus) q.set('next', 'b')
  return '#/vehicles?' + q.toString().replace(/%2C/gi, ',')
}
export function heightAt(
  position: number,
  span: number,
  records: Launcher[],
  snap = true,
  axis = maxHeight,
) {
  const raw = axis * (1 - position / span)
  if (snap) {
    const nearest = [0, axis, ...records.map((r) => r.height)].reduce((a, b) =>
      Math.abs(raw - a) <= Math.abs(raw - b) ? a : b,
    )
    if (Math.abs(raw - nearest) * span <= 4 * axis) return nearest
  }
  return Math.min(axis, clip(raw))
}
export function nudge(
  level: number,
  key: string,
  fine: boolean,
  axis = maxHeight,
) {
  if (key === 'Home') return 0
  if (key === 'End') return axis
  const d =
    key === 'ArrowUp' || key === 'ArrowRight' || key === 'PageUp'
      ? 1
      : key === 'ArrowDown' || key === 'ArrowLeft' || key === 'PageDown'
        ? -1
        : 0
  return d
    ? Math.min(
        axis,
        clip(level + d * (key.startsWith('Page') ? 5 : fine ? 0.01 : 0.1)),
      )
    : null
}
