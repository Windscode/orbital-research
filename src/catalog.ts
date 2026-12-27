import { useEffect, useMemo, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import bootstrap from '../research/home-bootstrap.json'
import type {
  Briefing,
  Detail,
  KnowledgeGraphData,
  Lesson,
  ResearchDossier,
  ResearchWorkflow,
  Resource,
  Vehicle,
} from './types'
import { cachedResource } from './cachedResource'
import type { ResearchMedia } from './media'
import {
  catalogRoutes,
  pageCatalog,
  readerCatalog,
  requestedProfile,
} from './catalogRoutes'
import type { CatalogPart, CatalogRoute } from './catalogRoutes'

export interface ResearchCatalog {
  mediaItems: ResearchMedia[]
  lessons: Lesson[]
  resources: Resource[]
  vehicles: Vehicle[]
  briefings: Briefing[]
  graph: KnowledgeGraphData
  workflows: ResearchWorkflow[]
  dossiers: ResearchDossier[]
  references: Record<
    string,
    { kind: Exclude<Detail['kind'], 'about'>; id: string; title: string }
  >
  routeLinks: {
    resourceCount: number
    lessons: Pick<Lesson, 'id' | 'title' | 'sources'>[]
    vehicles: Pick<Vehicle, 'id' | 'name' | 'sources'>[]
    resources: Pick<
      Resource,
      'id' | 'title' | 'url' | 'docsUrl' | 'license' | 'verifiedOn'
    >[]
    briefings: Pick<
      Briefing,
      'id' | 'title' | 'source' | 'date' | 'publishedOn'
    >[]
  }
}
export const homeHeadlines = bootstrap.briefings
export const homeCatalog: ResearchCatalog = {
  mediaItems: [],
  lessons: [],
  resources: [],
  vehicles: [],
  briefings: [],
  graph: { domains: [], nodes: [], edges: [], paths: [] },
  workflows: [],
  dossiers: [],
  references: {},
  routeLinks: {
    resourceCount: 0,
    lessons: [],
    resources: [],
    vehicles: [],
    briefings: [],
  },
}

// Each slice has one in-flight promise, even if a page and dialog all need it.
const slices = {
  lessons: cachedResource(async () => ({
    lessons: (await import('../research/learning.json')).default as Lesson[],
  })),
  resources: cachedResource(async () => ({
    resources: (await import('../research/library.json')).default as Resource[],
  })),
  briefings: cachedResource(async () => {
    const { default: records } = await import('../research/briefings.json')
    return {
      briefings: records
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date)) as Briefing[],
    }
  }),
  graph: cachedResource(async () => ({
    graph: (await import('../research/knowledge-graph.json'))
      .default as KnowledgeGraphData,
  })),
  mediaItems: cachedResource(async () => ({
    mediaItems: (await import('./media')).mediaItems,
  })),
  workflows: cachedResource(async () => ({
    workflows: (await import('../research/workflows.json'))
      .default as ResearchWorkflow[],
  })),
  dossiers: cachedResource(async () => ({
    dossiers: (await import('../research/research-dossiers-v10.json')).default
      .dossiers as ResearchDossier[],
  })),
  references: cachedResource(async () => ({
    references: (await import('virtual:orbital-references')).default,
  })),
  routeLinks: cachedResource(async () => ({
    routeLinks: (await import('virtual:orbital-route-links')).default,
  })),
} satisfies Record<
  CatalogPart,
  ReturnType<typeof cachedResource<Partial<ResearchCatalog>>>
>
type Loaded = Partial<Record<CatalogPart, Partial<ResearchCatalog>>>

function useCatalogRequest(
  route: CatalogRoute,
  loaded: Loaded,
  setLoaded: Dispatch<SetStateAction<Loaded>>,
  attempt: number,
) {
  const [failed, setFailed] = useState<CatalogRoute>()
  const ready = catalogRoutes[route].every((part) => loaded[part])
  useEffect(() => {
    if (ready) return
    let current = true
    setFailed(undefined)
    const reads = catalogRoutes[route].map(
      async (part) => [part, await slices[part].load()] as const,
    )
    Promise.all(reads).then(
      (values) => {
        if (current)
          setLoaded((previous) => ({
            ...previous,
            ...Object.fromEntries(values),
          }))
      },
      () => {
        if (current) setFailed(route)
      },
    )
    return () => {
      current = false
    }
  }, [route, ready, attempt, setLoaded])
  return ready ? 'ready' : failed === route ? 'error' : 'loading'
}

const profileTable = cachedResource(
  async () => (await import('virtual:orbital-profiles')).default,
)
function useProfile(id: string | null, attempt: number) {
  const [records, setRecords] = useState<ReadonlyMap<string, Vehicle>>(
    () => new Map(),
  )
  const [miss, setMiss] = useState<string>()
  const [failed, setFailed] = useState<string>()
  const ready = !id || miss === id || records.has(id)
  useEffect(() => {
    if (ready || !id) return
    let current = true
    setFailed(undefined)
    async function get(key: string) {
      const read = (await profileTable.load()).get(key)
      if (!read) {
        if (current) setMiss(key)
        return
      }
      const row = await read()
      if (row.id !== key) throw new Error('Unexpected vehicle record')
      if (current) setRecords((previous) => new Map(previous).set(key, row))
    }
    get(id).catch(() => {
      if (current) setFailed(id)
    })
    return () => {
      current = false
    }
  }, [id, ready, attempt])
  // Keep visited records available for history traversal without fetching the
  // entire fleet. A stale resolution never replaces the active selection.
  return {
    records,
    status: ready ? 'ready' : failed === id ? 'error' : 'loading',
  }
}

export function useResearchCatalog(page: string, params: URLSearchParams) {
  const [loaded, setLoaded] = useState<Loaded>({})
  const [attempt, setAttempt] = useState(0)
  const pageStatus = useCatalogRequest(
    pageCatalog(page, params, loaded.workflows?.workflows),
    loaded,
    setLoaded,
    attempt,
  )
  const readerParts = useCatalogRequest(
    readerCatalog(params),
    loaded,
    setLoaded,
    attempt,
  )
  const profile = useProfile(requestedProfile(params), attempt)
  const readerStatus =
    readerParts === 'error' || profile.status === 'error'
      ? 'error'
      : readerParts === 'ready'
        ? profile.status
        : readerParts
  const data: ResearchCatalog = useMemo(
    () =>
      Object.assign({ ...homeCatalog }, ...Object.values(loaded), {
        vehicles: Array.from(profile.records.values()),
      }),
    [loaded, profile.records],
  )
  return {
    data,
    pageStatus,
    readerStatus,
    retry: () => setAttempt((n) => n + 1),
  }
}
