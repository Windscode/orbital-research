import { useCallback, useEffect, useMemo, useState } from 'react'
import preview from 'virtual:orbital-search-preview'
import { cachedResource } from '../cachedResource'
import { useOptionalResource } from '../useOptionalResource'
import { rankResearchSearch } from '../researchSearch'
import {
  directoryRows,
  openSearch,
  type SearchEngine,
  type SearchRow,
} from './engine'
import { pageSize } from './shards'

const first = directoryRows(preview.first)
const directory = cachedResource(async () =>
  directoryRows((await import('virtual:orbital-search-headings')).default),
)
const index = cachedResource(async () =>
  openSearch((await import('virtual:orbital-search-text')).default),
)
const delay = 160
type Request = {
  query: string
  saved: Set<string> | undefined
  active: boolean
  attempt: number
}
type Response = {
  request: Request
  matches?: SearchRow[]
  store?: SearchEngine
}
const filter = (rows: SearchRow[], saved?: Set<string>) =>
  saved ? rows.filter((row) => saved.has(row.id)) : rows

export function useSearch(
  query: string,
  scope: string,
  limit: number,
  composing: boolean,
  saved: string[],
  savedOnly: boolean,
) {
  const [attempt, restart] = useState(0)
  const [response, setResponse] = useState<Response>()
  const [snippetIssue, setSnippetIssue] = useState<Request>()
  const savedSet = useMemo(() => new Set(saved), [saved])
  const queued = useMemo(
    () => preview.ids.filter((id) => savedSet.has(id)).length,
    [savedSet],
  )
  const active = !!query && !composing && (!savedOnly || queued > 0)
  const needsDirectory =
    active || (savedOnly ? queued > 0 : scope !== '全部' || limit > pageSize)
  const titles = useOptionalResource(directory, needsDirectory)
  const selected = savedOnly ? savedSet : undefined
  const request = useMemo(
    () => ({ query, saved: selected, active, attempt }),
    [query, selected, active, attempt],
  )

  useEffect(() => {
    if (!request.active) return
    let current = true
    const timer = setTimeout(async () => {
      try {
        const [rows, store] = await Promise.all([
          directory.load(),
          index.load(),
        ])
        if (!current) return
        const matches = await store.search(
          filter(rows, request.saved),
          request.query,
          () => current,
        )
        if (current) setResponse({ request, matches, store })
      } catch {
        if (current) setResponse({ request })
      }
    }, delay)
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [request])

  const current = response?.request === request ? response : undefined
  const matches = useMemo(
    () =>
      current?.matches ??
      rankResearchSearch(filter(titles.data ?? first, selected), query),
    [current, titles.data, selected, query],
  )
  const previewing = !titles.data && !savedOnly && !query
  const counts = useMemo(() => {
    if (previewing)
      return new Map(
        Object.entries({ 全部: preview.ids.length, ...preview.counts }),
      )
    const result = new Map<string, number>([['全部', matches.length]])
    for (const row of matches)
      result.set(row.label, (result.get(row.label) ?? 0) + 1)
    return result
  }, [matches, previewing])
  const failure = titles.failed
    ? '目录'
    : current && !current.matches
      ? '正文'
      : snippetIssue === request
        ? '摘录'
        : undefined
  const onSnippetError = useCallback(() => setSnippetIssue(request), [request])
  return {
    matches,
    counts,
    queued,
    size: preview.ids.length,
    store: current?.store,
    onSnippetError,
    loading: !failure && (titles.loading || (active && !current) || composing),
    failure,
    retry: () => {
      if (titles.failed) titles.retry()
      restart((n) => n + 1)
    },
  }
}
