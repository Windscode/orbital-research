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
import { directoryStyles } from './directoryStyles'
import type { ResearchMedia } from './media'
import type { BenchTool, LessonDirectory, ToolCard } from './directoryData'
import {
  catalogRoutes,
  pageCatalog,
  readerCatalog,
  requestedProfile,
} from './catalogRoutes'
import type { CatalogPart, CatalogRoute } from './catalogRoutes'

export interface ResearchCatalog {
  mediaItems: ResearchMedia[]
  lessonIndex: LessonDirectory
  toolIndex: ToolCard[]
  benchTools: BenchTool[]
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
  lessonIndex: { lessons: [], domains: [], edgeCount: 0 },
  toolIndex: [],
  benchTools: [],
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
  // These slices are exclusive to one view each. Start its lazy components
  // with the data so waiting for pageStatus doesn't add a network round trip.
  lessonIndex: cachedResource(async () => {
    const [cards] = await Promise.all([
      import('virtual:orbital-lesson-index'),
      import('./KnowledgeDirectory'),
      import('./ReadingWorkspace'),
      import('./StudyArchive'),
      directoryStyles('lessonIndex'),
    ])
    return { lessonIndex: cards.default }
  }),
  toolIndex: cachedResource(async () => {
    const [cards] = await Promise.all([
      import('virtual:orbital-tool-index'),
      import('./ResearchHub'),
      import('./ResourceDirectory'),
      directoryStyles('toolIndex'),
    ])
    return { toolIndex: cards.default }
  }),
  benchTools: cachedResource(async () => {
    const [tools] = await Promise.all([
      import('virtual:orbital-bench-tools'),
      import('./ResearchHub'),
      import('./SoftwareFieldDesk'),
      directoryStyles('benchTools'),
    ])
    return { benchTools: tools.default }
  }),
  briefings: cachedResource(async () => {
    const { default: records } = await import('../research/briefings.json')
    return {
      briefings: records
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date)) as Briefing[],
    }
  }),
  graph: cachedResource(async () => {
    const [data] = await Promise.all([
      import('../research/knowledge-graph.json'),
      import('./KnowledgeMap'),
      directoryStyles('graph'),
    ])
    return { graph: data.default as KnowledgeGraphData }
  }),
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
const lessonTable = cachedResource(
  async () => (await import('virtual:orbital-lesson-pages')).default,
)
const toolTable = cachedResource(
  async () => (await import('virtual:orbital-tool-pages')).default,
)
function useRecords<T extends { id: string }>(
  table: { load: () => Promise<ReadonlyMap<string, () => Promise<T | T[]>>> },
  id: string | null,
  attempt: number,
) {
  const [records, setRecords] = useState<ReadonlyMap<string, T>>(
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
      const read = (await table.load()).get(key)
      if (!read) {
        if (current) setMiss(key)
        return
      }
      const result = await read()
      const rows = Array.isArray(result) ? result : [result]
      if (!rows.some(row => row.id === key)) throw new Error('Unexpected catalog page')
      if (current) setRecords(previous => {
        const next = new Map(previous)
        for (const row of rows) next.set(row.id, row)
        return next
      })
    }
    get(id).catch(() => {
      if (current) setFailed(id)
    })
    return () => {
      current = false
    }
  }, [table, id, ready, attempt])
  // Keep visited records available for history traversal without fetching the
  // entire catalog. A stale resolution never replaces the active selection.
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
  const kind = readerCatalog(params)
  const readerParts = useCatalogRequest(
    kind,
    loaded,
    setLoaded,
    attempt,
  )
  const id = params.get('read')?.split('/')[1] ?? null
  const profile = useRecords<Vehicle>(profileTable, requestedProfile(params), attempt)
  const lesson = useRecords<Lesson>(lessonTable, kind === 'lesson' ? id : null, attempt)
  const tool = useRecords<Resource>(toolTable, kind === 'resource' ? id : null, attempt)
  const states = [readerParts, profile.status, lesson.status, tool.status]
  const readerStatus = states.includes('error') ? 'error'
    : states.includes('loading') ? 'loading' : 'ready'
  const data: ResearchCatalog = useMemo(
    () =>
      Object.assign({ ...homeCatalog }, ...Object.values(loaded), {
        vehicles: Array.from(profile.records.values()),
        lessons: Array.from(lesson.records.values()),
        resources: Array.from(tool.records.values()),
      }),
    [loaded, profile.records, lesson.records, tool.records],
  )
  return {
    data,
    pageStatus,
    readerStatus,
    retry: () => setAttempt((n) => n + 1),
  }
}
