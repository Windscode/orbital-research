import { siteSettings, siteQuery } from '../relay/address'
import { defaults, maxStep, minStep, type Settings } from './thermal'

export const inferenceRoute = '#/project?section=thermal-inference'

export function parseThermal(hash: string): Settings {
  const query = new URLSearchParams(hash.split('?')[1])
  const value = (key: string) =>
    query.getAll(key).length === 1 ? query.get(key) : null
  const digits = value('packets')
  const packets =
    digits === 'all'
      ? null
      : digits === 'none'
        ? []
        : digits && /^[1-8]{1,8}$/.test(digits)
          ? Array.from(new Set(digits.split('').map(Number))).sort(
              (a, b) => a - b,
            )
          : defaults.packets
  const g = value('g')
  const point = g && /^[0-8](?:\.\d{1,2})?$/.test(g) ? Math.round(+g * 100) : 0
  const q = value('q')
  return {
    site: siteSettings(query, defaults.site),
    packets,
    clock: value('at') === 'received' ? 'received' : 'sample',
    channels: value('sensor') === 'AB' ? 'AB' : 'A',
    q: q === '1' ? 1 : q === '0.1' ? 0.1 : defaults.q,
    probe: point >= minStep && point <= maxStep ? point / 100 : null,
  }
}
export function experimentAddress(s: Settings) {
  return (
    inferenceRoute +
    '&packets=' +
    (s.packets === null ? 'all' : s.packets.join('') || 'none') +
    '&sensor=' +
    s.channels +
    '&at=' +
    s.clock +
    '&q=' +
    s.q +
    siteQuery(s.site) +
    (s.probe === null ? '' : '&g=' + s.probe)
  )
}
export function receptionAddress(s: Settings, record: number, at: number) {
  return (
    '#/project?section=reception' +
    siteQuery(s.site) +
    '&record=' +
    record +
    '&step=' +
    Math.round(at * 10)
  )
}
export const canUpdate = (hash: string) => {
  const [path, query] = hash.split('?')
  const p = new URLSearchParams(query)
  return (
    path === '#/project' &&
    p.get('section') === 'thermal-inference' &&
    !p.has('model') &&
    !p.has('read')
  )
}
