// Keep the base page mounted when opening a reader or doing a full-text search.
export const catalogRoutes = {
  none: [],
  knowledge: ['lessonIndex', 'references', 'workflows'],
  knowledgeGraph: ['lessonIndex', 'graph', 'references', 'workflows'],
  tools: ['toolIndex', 'workflows'],
  bench: ['benchTools', 'workflows'],
  plan: ['workflows', 'routeLinks'],
  routes: ['dossiers', 'workflows', 'routeLinks'],
  vehicles: [],
  intelligence: ['briefings'],
  lesson: ['mediaItems', 'references', 'workflows', 'dossiers'],
  resource: ['references', 'workflows', 'dossiers'],
  vehicle: ['references', 'workflows', 'dossiers'],
  briefing: ['briefings', 'references', 'dossiers'],
} as const

export type CatalogRoute = keyof typeof catalogRoutes
export type CatalogPart = (typeof catalogRoutes)[CatalogRoute][number]

export function fleetRoom(params: URLSearchParams) {
  const mode = params.get('exhibit')
  if (mode === 'external' || mode === 'single' || mode === 'scale') return mode
  if (mode !== 'index') {
    if (
      ['family', 'era', 'region', 'q', 'media'].some((key) => params.has(key))
    )
      return 'single'
    if (params.has('pair')) return 'scale'
  }
  return params.has('pose') ? 'turntable' : 'index'
}

export function pageCatalog(
  page: string,
  params: URLSearchParams,
  workflows?: readonly { id: string }[],
): CatalogRoute {
  if (page === 'knowledge') return params.get('view') === 'graph' ? 'knowledgeGraph' : 'knowledge'
  if (page === 'intelligence') return page
  if (page === 'resources') {
    if (params.get('bench')) return 'bench'
    const id = params.get('plan')
    // An invalid plan URL falls back to the complete tools directory.
    return id &&
      (!workflows || workflows.some((w) => w.id === id))
      ? 'plan'
      : 'tools'
  }
  if (
    page === 'research' &&
    (params.has('topic') || params.get('view') === 'routes')
  )
    return 'routes'
  return 'none'
}

/** The detail reader wins over a model selector in an ambiguous URL. */
export function requestedProfile(params: URLSearchParams): string | null {
  const read = params.get('read')
  const id = read ? /^vehicle\/([^/]+)$/.exec(read)?.[1] : params.get('model')
  return id && /^[a-z0-9][a-z0-9-]*$/.test(id) ? id : null
}

export function readerCatalog(params: URLSearchParams): CatalogRoute {
  const read = params.get('read')
  if (!read) return params.get('model') ? 'vehicles' : 'none'
  const [kind, id, ...rest] = read.split('/')
  if (!id || rest.length) return 'none'
  return kind === 'lesson' ||
    kind === 'resource' ||
    kind === 'vehicle' ||
    kind === 'briefing'
    ? kind
    : 'none'
}
