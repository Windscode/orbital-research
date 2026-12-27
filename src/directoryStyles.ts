type Part = 'lessonIndex' | 'graph' | 'toolIndex' | 'benchTools'
type State = 'loaded' | 'failed' | 'stalled'

// Vite remembers stylesheet URLs even if the transfer failed. Native link
// errors don't bubble. A shared stylesheet may fail first in a different view.
const meta = typeof document !== 'undefined'
  && document.querySelector<HTMLMetaElement>('meta[name="orbital-directory-css"]')
const state = new WeakMap<HTMLLinkElement, State>()
const pending = new WeakMap<HTMLLinkElement, Promise<void>>()
if (meta) document.addEventListener('error', event => {
  const link = event.target
  if (link instanceof HTMLLinkElement && link.rel === 'stylesheet') state.set(link, 'failed')
}, true)

function sheet(path: string) {
  const href = new URL(path, document.baseURI).href
  const old = Array.from(document.head.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'))
    .find(link => link.href === href)
  if (old && pending.has(old)) return pending.get(old)
  const status = old && state.get(old)
  // A late response after a timeout is usable, even if its load event was lost.
  if (old && (status === 'loaded' || (old.sheet && status !== 'failed'))) return

  const link = old && (status === 'failed' || status === 'stalled')
    ? old.cloneNode(false) as HTMLLinkElement
    : old || document.createElement('link')
  const promise = new Promise<void>((resolve, reject) => {
    function finish(event?: Event) {
      clearTimeout(timeout)
      link.removeEventListener('error', finish)
      link.removeEventListener('load', finish)
      pending.delete(link)
      const result = !event ? 'stalled' : event.type === 'load' ? 'loaded' : 'failed'
      state.set(link, result)
      if (result === 'loaded') resolve()
      else reject(new Error('Directory stylesheet ' + result + ': ' + path))
    }
    // A missed load event can leave Vite's own import waiting indefinitely.
    // Return to the existing retry control. Never reload or retry on a timer.
    const timeout = setTimeout(finish, 30_000)
    link.addEventListener('load', finish)
    link.addEventListener('error', finish)
  })
  pending.set(link, promise)
  if (!old) {
    link.rel = 'stylesheet'
    link.crossOrigin = ''
    link.href = href
    document.head.appendChild(link)
  } else if (old !== link) {
    // Keep cascade order and the existing nonce, integrity and crossorigin.
    if (old.nonce) link.nonce = old.nonce
    old.replaceWith(link)
  }
  return promise
}

// Last item in each Promise.all, after Vite inserts the view's own links.
// Development uses in-memory CSS modules and has no production style index.
export function directoryStyles(part: Part) {
  if (!meta) return
  const index = JSON.parse(meta.content) as Record<Part, string[]>
  return Promise.all(index[part].map(sheet))
}
