import type { ReaderTarget } from './reading'

// A plain click on a single-record link opens it over the current page.
// Contextual links (e.g. a filtered mission log) keep their full destination.
// The href always remains a standalone URL for copy, new tab and bookmarks.
export function inlineTarget(href: string) {
  if (!href.startsWith('#/')) return
  const [path, query] = href.slice(2).split('?')
  const p = new URLSearchParams(query)
  const model = p.get('model')
  if (
    path === 'vehicles' &&
    model &&
    /^[a-z0-9-]+$/i.test(model) &&
    [...p.keys()].every(
      (k) =>
        ['model', 'assembly', 'part', 'spot', 'cabin'].includes(k) &&
        p.getAll(k).length === 1,
    )
  ) {
    const spot = p.get('spot'),
      cabin = p.get('cabin')
    if ((spot && cabin) || ((spot || cabin) && !p.get('part'))) return
    if (spot && !/^[a-z0-9-]+$/.test(spot)) return
    return {
      type: 'model' as const,
      id: model,
      part: p.get('part') || undefined,
      assembly: p.get('assembly') || undefined,
      ...(spot ? { spot } : {}),
      ...(cabin ? { cabin } : {}),
    }
  }
  if (p.size !== 1 || !p.has('read')) return
  const [kind, id, ...rest] = (p.get('read') || '').split('/')
  if (rest.length || !id || !/^[\w.-]+$/.test(id)) return
  if (
    (kind === 'vehicle' && path === 'vehicles') ||
    (kind === 'briefing' && path === 'intelligence') ||
    (kind === 'resource' && path === 'resources') ||
    (kind === 'lesson' && path === 'knowledge')
  ) {
    return {
      type: 'read' as const,
      reader: { kind, item: { id } } as ReaderTarget,
    }
  }
}

export function followInline(event: MouseEvent) {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    event.shiftKey
  )
    return
  const link =
    event.target instanceof Element ? event.target.closest('a') : null
  if (
    !link ||
    link.target ||
    link.hasAttribute('download') ||
    link.hasAttribute('data-navigate')
  )
    return
  return inlineTarget(link.getAttribute('href') || '')
}
