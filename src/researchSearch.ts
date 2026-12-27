export interface SearchableResearch {
  id: string
  title: string
  summary: string
  searchText: string
  label: string
}

// Keep exact spelling meaningful for catalog identifiers and symbols such as C++.
// Only expand complete, unambiguous mission tokens. Never replace a science term
// in the middle of a longer query (e.g. "木星磁场").
const names = [
  ['国际空间站', 'iss', 'international space station'],
  ['天问二号', '天问2号', '天问2', 'tw-2', 'tianwen-2', 'tianwen2'],
  ['祝融号', '祝融', 'zhurong'],
  ['和平号', '和平空间站', 'mir'],
  [
    '维京一号',
    '维京1号',
    '海盗一号',
    '海盗1号',
    'viking 1',
    'viking-1',
    'viking1',
    'vl1',
  ],
  ['火星勘测轨道器', 'mro'],
  ['苔丝', '凌日系外行星巡天卫星', 'tess'],
  ['开普勒空间望远镜', '开普勒望远镜', 'kepler space telescope'],
  ['韦布', '韦伯', 'webb', 'jwst', '詹姆斯韦布', '詹姆斯韦伯'],
  ['赫歇尔', '赫谢尔', 'herschel'],
  ['普朗克', 'planck'],
  ['朱诺', '朱诺号', 'juno'],
  ['哈勃', 'hubble', 'hst'],
  ['盖亚', 'gaia'],
  ['旅行者一号', '旅行者1号', 'voyager-1', 'voyager1', 'voyager 1'],
  ['阿波罗', 'apollo'],
  ['月球勘测轨道器', 'lro'],
  ['洞察号', 'insight'],
  [
    '嫦娥六号',
    '嫦娥6号',
    '嫦娥6',
    '嫦娥六',
    'ce6',
    'ce-6',
    'change-6',
    "chang'e-6",
    "chang'e 6",
  ],
  [
    '嫦娥五号',
    '嫦娥5号',
    '嫦娥5',
    '嫦娥五',
    'ce5',
    'ce-5',
    'change-5',
    "chang'e-5",
    "chang'e 5",
  ],
  [
    '嫦娥三号',
    '嫦娥3号',
    '嫦娥3',
    '嫦娥三',
    'ce3',
    'ce-3',
    'change-3',
    "chang'e-3",
    "chang'e 3",
  ],
  ['天问一号', '天问1号', '天问1', 'tw-1', 'tianwen-1', 'tianwen1'],
  ['联盟号', 'soyuz'],
  ['东方一号', '东方1号', 'vostok-1', 'vostok 1'],
  ['露西号', '露西', 'lucy'],
  ['伽利略号', 'galileo'],
  ['卡西尼', 'cassini'],
  ['罗塞塔', '罗塞塔号', '罗塞塔探测器', 'rosetta'],
  ['水星探测器贝皮科伦坡', '贝皮科伦坡', 'bepicolombo'],
  ['osiris-rex', 'osiris-rex探测器', 'osirisrex'],
  ['欧几里得', 'euclid'],
]
const aliases = new Map(
  names.flatMap((group) => group.map((term) => [term, group] as const)),
)
const fold = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[‐‑–−]/gu, '-')
    .replace(/[’‘]/gu, "'")
const tokens = (text: string) => text.trim().split(/\s+/u).filter(Boolean)
// "iss" in mission and "mir" in mirror are not spacecraft. Treat short
// designators as words, but allow e.g. ISS电源, MIR/太阳翼 and CE-6_NILS.
const bounded = new Set([
  'iss',
  'mir',
  'lro',
  'mro',
  'tw-1',
  'tw-2',
  'ce6',
  'ce-6',
  'ce5',
  'ce-5',
  'ce3',
  'ce-3',
  'hst',
  'tess',
  'nils',
  'webb',
  'jwst',
  'vl1',
  'viking 1',
  'viking-1',
  'viking1',
  'voyager 1',
  'voyager-1',
  'voyager1',
])
function termOffset(text: string, term: string, from = 0) {
  let at = text.indexOf(term, from)
  if (!bounded.has(term)) return at
  while (at >= 0) {
    if (
      !/[a-z0-9]/.test(text[at - 1] ?? '') &&
      !/[a-z0-9]/.test(text[at + term.length] ?? '')
    )
      return at
    at = text.indexOf(term, at + 1)
  }
  return -1
}
const contains = (s: string, t: string) => termOffset(s, t) >= 0
const phraseSize = Math.max(
  ...Array.from(aliases.keys(), (t) => tokens(t).length),
)
function expandQuery(text: string) {
  const words = tokens(fold(text)),
    groups: string[][] = []
  for (let i = 0; i < words.length; ) {
    let end = Math.min(i + phraseSize, words.length)
    while (end > i + 1 && !aliases.has(words.slice(i, end).join(' '))) end--
    const term = words.slice(i, end).join(' ')
    groups.push([term, ...(aliases.get(term) ?? []).filter((t) => t !== term)])
    i = end
  }
  return groups
}

// The static full-text index must normalize and bound terms exactly like
// the local readers. Keep the vocabulary and matching rules in one place.
export {
  fold as foldSearch,
  expandQuery as searchGroups,
  contains as containsSearchTerm,
}
export const indexedAliases = () => [
  ...new Set([...aliases.keys(), ...bounded]),
]

export function matchesResearchTerms(text: string, query: string): boolean {
  const content = fold(text)
  return expandQuery(query).every((group) =>
    group.some((term) => contains(content, term)),
  )
}

// Use the same matching rules in ranked results, excerpts and highlighted text.
// Preserve the original display units, e.g. NFKC expands ㎜ to two code units.
export function highlightedSegments(text: string, query: string): string[] {
  const terms = new Set(
    expandQuery(query)
      .slice(0, 10)
      .flat()
      .filter((t) => t.length <= 80),
  )
  if (!terms.size) return [text]
  let content = ''
  const start: number[] = [],
    end: number[] = []
  let index = 0
  for (const ch of text) {
    const part = fold(ch)
    content += part
    for (let i = 0; i < part.length; i++) {
      start.push(index)
      end.push(index + ch.length)
    }
    index += ch.length
  }
  const runs: [number, number][] = []
  for (const term of terms) {
    for (
      let i = termOffset(content, term);
      i >= 0;
      i = termOffset(content, term, i + term.length)
    ) {
      runs.push([start[i], end[i + term.length - 1]])
    }
  }
  const output: string[] = []
  let pos = 0
  for (const [i, j] of runs.sort((a, b) => a[0] - b[0] || b[1] - a[1])) {
    if (j <= pos) continue
    if (i < pos) output[output.length - 1] += text.slice(pos, j)
    else output.push(text.slice(pos, i), text.slice(i, j))
    pos = j
  }
  return [...output, text.slice(pos)]
}

export function excerptTerms(entry: SearchableResearch, query: string) {
  const header = fold(entry.title + ' ' + entry.summary)
  return expandQuery(query).find(
    (group) => !group.some((term) => contains(header, term)),
  )
}

export function searchExcerpt(
  entry: SearchableResearch,
  query: string,
): string {
  const first = excerptTerms(entry, query)
  if (!first) return entry.summary
  const body = entry.searchText
    .normalize('NFKC')
    .replace(/https?:\/\/\S+/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim()
  const content = fold(body)
  const hit = first.find((term) => contains(content, term))
  if (!hit) return entry.summary
  const at = termOffset(content, hit)
  const start = Math.max(0, at - 32),
    end = Math.min(body.length, at + hit.length + 58)
  return (
    (start ? '…' : '') + body.slice(start, end) + (end < body.length ? '…' : '')
  )
}

// Normalize the long technical text once per record, including when the user
// switches type or returns to the reading queue. Records are immutable.
const folded = new WeakMap<
  SearchableResearch,
  { title: string; summary: string; body: string; id: string }
>()
function indexEntry(entry: SearchableResearch) {
  const previous = folded.get(entry)
  if (previous) return previous
  const index = {
    title: fold(entry.title),
    summary: fold(entry.summary),
    body: fold(entry.searchText),
    id: fold(entry.id),
  }
  folded.set(entry, index)
  return index
}
export function rankResearchSearch<T extends SearchableResearch>(
  entries: T[],
  query: string,
  bodyMatch?: (entry: T, term: string) => boolean | undefined,
): T[] {
  const normalized = fold(query).trim()
  if (!normalized) return entries
  const terms = expandQuery(normalized)
  const results: { entry: T; score: number }[] = []
  for (const entry of entries) {
    const { title, summary, body, id } = indexEntry(entry)
    let score =
      title === normalized
        ? 1000
        : id === normalized
          ? 440
          : contains(title, normalized)
            ? 120 + (60 * normalized.length) / title.length
            : 0
    for (const group of terms) {
      let best = -1
      for (const [i, t] of group.entries()) {
        const weight = contains(title, t)
          ? 30
          : id === t
            ? 26
            : contains(summary, t)
              ? 8
              : (bodyMatch?.(entry, t) ?? contains(body, t)) || contains(id, t)
                ? 2
                : -1
        if (weight > 0) best = Math.max(best, weight * (i === 0 ? 1 : 0.7))
        if (best === 30) break
      }
      if (best < 0) {
        score = -1
        break
      }
      score += best
    }
    if (score >= 0) results.push({ entry, score })
  }
  return results.sort((a, b) => b.score - a.score).map((item) => item.entry)
}
