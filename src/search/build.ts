import {
  containsSearchTerm,
  foldSearch,
  indexedAliases,
} from '../researchSearch'
import {
  branchLimit,
  bucket,
  bucketCount,
  encodeRows,
  pageSize,
  prefixLimit,
  type BodyBlock,
  type Postings,
} from './shards'
import type { SearchDocument } from './documents'

// Build time only. All row numbers preserve the original display order,
// including ties in rankResearchSearch. No user input becomes a file name.
export function makePreview(documents: SearchDocument[]) {
  const counts: Record<string, number> = {}
  for (const d of documents) counts[d.label] = (counts[d.label] ?? 0) + 1
  return {
    counts,
    first: documents
      .slice(0, pageSize)
      .map(({ searchText, ...heading }) => heading),
    ids: documents.map((d) => d.id),
  }
}

export function partitionText(documents: SearchDocument[]) {
  const bodies: BodyBlock[] = []
  const block: number[] = []
  const words: Postings[] = Array.from({ length: bucketCount }, () =>
    Object.create(null),
  )
  const aliases: Record<string, number[]> = Object.create(null)
  const vocabulary = indexedAliases()
  const encoder = new TextEncoder()
  const roots = new Map<string, number[]>()
  let bytes = 0
  const normalized = documents.map(({ id, searchText }, row) => {
    const size = encoder.encode(searchText).byteLength
    if (!bodies.length || bytes + size > 58000) {
      bodies.push(Object.create(null))
      bytes = 0
    }
    bytes += size
    block.push(bodies.length - 1)
    bodies[block[row]][id] = searchText
    const text = foldSearch(searchText)
    // "iss" is a bounded spacecraft name, but still a prefix of "issue".
    for (const term of vocabulary) {
      const rows = (aliases[term] ??= [])
      if (containsSearchTerm(text, term)) rows.push(row)
    }
    const seen = new Set<string>()
    for (const token of text.split(/\s+/u)) {
      for (let i = 0; i < token.length; i++) {
        seen.add(token[i])
        if (i + 1 < token.length) seen.add(token.slice(i, i + 2))
      }
    }
    for (const key of seen) {
      const ids = roots.get(key)
      if (ids) ids.push(row)
      else roots.set(key, [row])
    }
    return text
  })

  // Store frequent extensions of broad prefixes, including intermediate
  // keystrokes. Stop branching once a few original texts can settle a query.
  function add(table: Postings, term: string, rows: number[]) {
    table[term] = encodeRows(rows)
    if (
      term.length < 2 ||
      term.length >= prefixLimit ||
      rows.length <= branchLimit
    )
      return
    const following = new Map<string, number[]>()
    for (const row of rows) {
      const text = normalized[row]
      for (let i = text.indexOf(term); i >= 0; i = text.indexOf(term, i + 1)) {
        const c = text[i + term.length]
        if (!c || /\s/u.test(c)) continue
        const ids = following.get(c)
        if (!ids) following.set(c, [row])
        else if (ids.at(-1) !== row) ids.push(row)
      }
    }
    for (const [c, ids] of following) {
      if (ids.length > 1) add(table, term + c, ids)
    }
  }
  for (const [key, rows] of roots) add(words[bucket(key)], key, rows)
  return { words, bodies, block, aliases }
}
