export function modelAddress(
  context: string,
  id?: string,
  part?: string,
  assembly?: string,
  inside?: string,
  spot?: string,
) {
  // An empty fragment is the published homepage. A model opened on that
  // route must retain the same background when bookmarked or refreshed.
  const [path, query] = (context || '#/home').split('?')
  const p = new URLSearchParams(query)
  const phase = assembly ?? (p.get('model') === id ? p.get('assembly') : null)
  p.delete('assembly')
  p.delete('read')
  p.delete('model')
  p.delete('part')
  p.delete('cabin')
  p.delete('spot')
  if (id) {
    p.set('model', id)
    if (part) p.set('part', part)
    if (inside && part) p.set('cabin', inside)
    else if (spot && part) p.set('spot', spot)
    if (phase) p.set('assembly', phase)
  }
  return path + (p.size ? '?' + p : '')
}
