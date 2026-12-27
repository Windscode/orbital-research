const direct = [
  'rpwi',
  'oem',
  'change3',
  'hiric',
  'k2-drift',
  'slr-forecast',
  'momag',
  'iss-power',
  'roper',
  'viking-stereo',
  'mcsa',
  'insight',
  'nils',
  'submm',
  'gaia',
  'junocam',
  'pluto',
  'hrsc',
  'lucy',
  'disr',
  'bennu',
  'polar',
  'sharad',
  'bepi',
  'rings',
  'soho',
  'tess',
  'space-weather',
  'apollo11',
  'mission',
  'estimation',
  'thermal',
  'examples',
] as const
const byData = [
  ['landsat7', 'landsat'],
  ['naca0012', 'aero'],
  ['galileo-asi', 'galileo'],
] as const
export function researchView(hash: string) {
  const p = new URLSearchParams(hash.split('?')[1]),
    view = p.get('view')
  if (p.has('topic') || view === 'routes') return 'routes' as const
  if (view === 'data')
    return byData.find((v) => v[0] === p.get('case'))?.[1] ?? 'data'
  return direct.find((key) => key === view) ?? 'index'
}
export function onAddress(fn: () => void) {
  window.addEventListener('hashchange', fn)
  window.addEventListener('popstate', fn)
  return () => {
    window.removeEventListener('hashchange', fn)
    window.removeEventListener('popstate', fn)
  }
}
export const readView = () => researchView(location.hash)
export function studyRestore(id: string) {
  history.replaceState(
    { ...history.state, studyReturn: { address: location.hash, id } },
    '',
    location.href,
  )
}
