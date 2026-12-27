// Keep the base page mounted when opening a reader or doing a full-text search.
export const catalogRoutes = {
  none: [],
  knowledge: ['lessons', 'graph', 'references', 'workflows'],
  tools: ['resources', 'workflows'],
  plan: ['workflows', 'routeLinks'],
  routes: ['dossiers', 'workflows', 'routeLinks'],
  vehicles: ['vehicles'],
  intelligence: ['briefings'],
  lesson: ['lessons', 'mediaItems', 'references', 'workflows', 'dossiers'],
  resource: ['resources', 'references', 'workflows', 'dossiers'],
  vehicle: ['vehicles', 'references', 'workflows', 'dossiers'],
  briefing: ['briefings', 'references', 'dossiers'],
  search: ['lessons', 'resources', 'vehicles', 'briefings', 'mediaItems', 'workflows', 'dossiers', 'references', 'searchExtras'],
} as const;

export type CatalogRoute = keyof typeof catalogRoutes;
export type CatalogPart = (typeof catalogRoutes)[CatalogRoute][number];

export function fleetRoom(params: URLSearchParams) {
  const mode = params.get('exhibit')
  if (mode === 'external' || mode === 'single' || mode === 'scale') return mode
  if (mode !== 'index') {
    if (['family', 'era', 'region', 'q', 'media'].some(key => params.has(key))) return 'single'
    if (params.has('pair')) return 'scale'
  }
  return params.has('pose') ? 'turntable' : 'index'
}

export function pageCatalog(page:string, params:URLSearchParams, workflows?:readonly {id:string}[]): CatalogRoute {
  if (page === 'knowledge' || page === 'intelligence') return page;
  if (page === 'resources') {
    const id = params.get('plan');
    // An invalid plan URL falls back to the complete tools directory.
    return id && !params.get('bench') && (!workflows || workflows.some(w=>w.id===id)) ? 'plan' : 'tools';
  }
  if (page === 'research' && (params.has('topic') || params.get('view') === 'routes')) return 'routes';
  return 'none';
}

export function readerCatalog(params:URLSearchParams): CatalogRoute {
  const read = params.get('read');
  if (!read) return params.get('model') ? 'vehicles' : 'none';
  const [kind, id, ...rest] = read.split('/');
  if (!id || rest.length) return 'none';
  return kind === 'lesson' || kind === 'resource' || kind === 'vehicle' || kind === 'briefing' ? kind : 'none';
}
