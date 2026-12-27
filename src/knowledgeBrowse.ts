export const notesPerPage = 12
export type MatchSet = {
  query: string
  field?: string
  ids: string[]
  total: number
  page: number
  pages: number
  loading: boolean
  failed: boolean
  retry: () => void
}
export function browsePage(params: URLSearchParams, count: number) {
  const requested = Number(
    params.get('view') === 'graph'
      ? params.get('libraryPage') || 1
      : params.get('page') || 1,
  )
  const pages = Math.max(1, Math.ceil(count / notesPerPage))
  return {
    page:
      Number.isSafeInteger(requested) && requested > 0
        ? Math.min(pages, requested)
        : 1,
    pages,
  }
}
export function libraryAddress(field: string, q: string, page = 1) {
  const p = new URLSearchParams()
  if (field !== '全部') p.set('field', field)
  if (q) p.set('q', q)
  if (page > 1) p.set('page', String(page))
  return '#/knowledge' + (p.size ? '?' + p : '')
}
export function chartAddress(
  field: { id: string; label: string } | undefined,
  query: string,
  page: number,
) {
  const p = new URLSearchParams({ view: 'graph' })
  if (field) {
    if (!query.trim()) p.set('domain', field.id)
    p.set('libraryField', field.label)
  }
  if (query.trim()) p.set('libraryQuery', query)
  if (page > 1) p.set('libraryPage', String(page))
  return '#/knowledge?' + p
}
export function sliceMatches<T extends { id: string }>(
  ranked: T[],
  page: number,
) {
  return ranked.slice((page - 1) * notesPerPage, page * notesPerPage)
}
