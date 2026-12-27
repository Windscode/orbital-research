import type { SearchHeading } from './documents'

export const pageSize = 24
export const bucketCount = 96
export const branchLimit = 5
export const prefixLimit = 14
export type Postings = Record<string, string | number[]>
export type BodyBlock = Record<string, string>
export type Load<T> = () => Promise<T>
export type Preview = {
  first: SearchHeading[]
  ids: string[]
  counts: Record<string, number>
}
export type SearchManifest = {
  aliases: Postings
  block: number[]
  words: Load<Postings>[]
  bodies: Load<BodyBlock>[]
}

// Keep all extensions of one pair together, e.g. sp, spi, spic, spice.
// Use UTF-16 slices just like String.includes, including for symbols.
export function prefix(term: string) {
  return term.slice(0, 2)
}

// Rows are strictly increasing. Small deltas fit in one printable code unit,
// while a very large future directory can still carry a plain number list.
export function encodeRows(rows: number[]) {
  let previous = 0,
    output = ''
  for (const row of rows) {
    const unit = 35 + row - previous
    if (unit >= 0xd800) return rows
    output += String.fromCharCode(unit)
    previous = row
  }
  return output
}
export function rowSet(posting?: string | number[]) {
  if (typeof posting !== 'string') return new Set(posting)
  let previous = 0
  const rows = new Set<number>()
  for (let i = 0; i < posting.length; i++) {
    previous += posting.charCodeAt(i) - 35
    rows.add(previous)
  }
  return rows
}

// Deterministic load balancing only. Lookups always use the full string,
// so that two prefixes sharing a bucket cannot be mistaken for one another.
export function bucket(term: string) {
  let n = 0
  for (let i = 0; i < term.length; i++) n = n * 47 + term.charCodeAt(i)
  return Math.floor(((Math.imul(n, 2654435761) >>> 0) / 2 ** 32) * bucketCount)
}
