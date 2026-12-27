import { cachedResource } from '../cachedResource'
import { foldSearch, rankResearchSearch, searchGroups } from '../researchSearch'
import type { SearchDocument, SearchHeading } from './documents'
import {
  branchLimit,
  bucket,
  prefix,
  prefixLimit,
  rowSet,
  type Postings,
  type SearchManifest,
} from './shards'

export type SearchRow = SearchDocument & { ordinal: number }
export const directoryRows = (headings: SearchHeading[]): SearchRow[] =>
  headings.map((heading, ordinal) => ({ ...heading, ordinal, searchText: '' }))

const parallel = 4
type Probe = { exact: boolean; rows?: Set<number> }

// Return a superset when the complete term is not indexed. In particular,
// a missing extension can designate a singleton omitted at build time.
function lookup(table: Postings, term: string) {
  let length = Math.min(prefixLimit, term.length)
  while (length > 2 && !Object.hasOwn(table, term.slice(0, length))) length--
  const head = term.slice(0, length)
  const rows = rowSet(Object.hasOwn(table, head) ? table[head] : undefined)
  return { rows, length, exact: length === term.length || !rows.size }
}

export function openSearch(manifest: SearchManifest) {
  const tables = manifest.words.map((load) => cachedResource(load))
  const bodies = manifest.bodies.map((load) => cachedResource(load))

  const block = (row: SearchRow) => bodies[manifest.block[row.ordinal]]
  function fill(row: SearchRow): SearchRow {
    const text = block(row).peek()?.[row.id]
    if (typeof text !== 'string') throw new Error('正文分片与目录不符')
    return { ...row, searchText: text }
  }
  async function read(row: SearchRow) {
    await block(row).load()
    return fill(row)
  }

  async function search(
    entries: SearchRow[],
    query: string,
    current = () => true,
  ) {
    if (!entries.length || !query.trim()) return entries
    const terms = [...new Set(searchGroups(foldSearch(query).trim()).flat())]
    const ordinary = terms.filter((t) => !Object.hasOwn(manifest.aliases, t))
    // Even a large paste only initiates four dictionary requests. Terms
    // outside this budget are verified in the remaining candidate bodies.
    const keys = [...new Set(ordinary.map((t) => bucket(prefix(t))))].slice(
      0,
      parallel,
    )
    await Promise.all(keys.map((i) => tables[i].load()))
    if (!current()) return []

    const probes = new Map<string, Probe>()
    const extra = new Map<string, string>()
    for (const term of terms) {
      const table = tables[bucket(prefix(term))].peek()
      if (Object.hasOwn(manifest.aliases, term)) {
        probes.set(term, { exact: true, rows: rowSet(manifest.aliases[term]) })
      } else if (!table) {
        probes.set(term, { exact: false })
      } else {
        const probe = lookup(table, term)
        probes.set(term, probe)
        if (!probe.exact && probe.rows.size > branchLimit)
          extra.set(term, term.slice(probe.length - 1))
      }
    }
    // For a broad prefix, inspect the first unseen character together
    // with its predecessor. The two overlapping matches still need the
    // full document to prove the whole substring is contiguous.
    const follow = [
      ...new Set(Array.from(extra.values(), (t) => bucket(prefix(t)))),
    ]
      .filter((i) => !tables[i].peek())
      .slice(0, parallel - keys.length)
    await Promise.all(follow.map((i) => tables[i].load()))
    if (!current()) return []
    for (const [term, part] of extra) {
      const table = tables[bucket(prefix(part))].peek()
      if (!table) continue
      const additional = lookup(table, part).rows
      const rows = probes.get(term)!.rows!
      for (const i of rows) if (!additional.has(i)) rows.delete(i)
    }

    const uncertain = new Set<SearchRow>()
    const candidates = rankResearchSearch(entries, query, (row, term) => {
      const probe = probes.get(term)!
      if (probe.rows && !probe.rows.has(row.ordinal)) return false
      if (!probe.exact) uncertain.add(row)
      return true
    })
    const needed = candidates.filter((row) => uncertain.has(row))
    if (!needed.length) return candidates
    const pages = [...new Set(needed.map(block))].filter((page) => !page.peek())
    for (let i = 0; i < pages.length; i += parallel) {
      if (!current()) return []
      await Promise.all(pages.slice(i, i + parallel).map((page) => page.load()))
    }
    if (!current()) return []
    // Restore the catalog order before scoring again, preserving stable ties.
    const possible = new Set(candidates)
    const rows = entries
      .filter((row) => possible.has(row))
      .map((row) => (uncertain.has(row) ? fill(row) : row))
    return rankResearchSearch(rows, query, (row, term) =>
      row.searchText
        ? undefined
        : (probes.get(term)!.rows?.has(row.ordinal) ?? false),
    )
  }

  return { search, read }
}

export type SearchEngine = ReturnType<typeof openSearch>
