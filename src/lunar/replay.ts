import { clamp, type Orbit, defaultTime } from './geometry'

/** A bookmark keeps milliseconds. Whole seconds can fall on the wrong side
 * of a limb crossing. The cover buttons land at the first visible tenth. */
export const bookmarkSecond = (time: number) => Math.round(time * 1000) / 1000
export const afterCrossing = (time: number) => Math.ceil(time * 10) / 10

export function replayAddress(hash: string, time: number) {
  const [route, query] = hash.split('?')
  if (!['', '#', '#/', '#/home'].includes(route)) return
  const params = new URLSearchParams(query)
  if (['read', 'model', 'edition', 'exposure'].some((key) => params.has(key)))
    return
  const stamp = bookmarkSecond(time)
  if (!params.has('t') && stamp === defaultTime) return
  params.set('t', String(stamp))
  return '#/home?' + params
}

export function replayTime(hash: string, orbit: Pick<Orbit, 'span'>) {
  const raw = new URLSearchParams(hash.split('?')[1]).get('t')
  return raw?.trim() && Number.isFinite(+raw)
    ? clamp(+raw, 0, orbit.span)
    : defaultTime
}
