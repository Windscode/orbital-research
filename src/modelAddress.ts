export function modelAddress(context: string, id?: string, part?: string) {
  const [path, query] = (context || '#/vehicles').split('?')
  const p = new URLSearchParams(query)
  p.delete('read')
  p.delete('model')
  p.delete('part')
  if (id) {
    p.set('model', id)
    if (part) p.set('part', part)
  }
  return path + (p.size ? '?' + p : '')
}
