import type { Band, Mode, Phase, Processed, Stats } from './signal'
import { bands, clamp, rate, timeAt, utcAt } from './signal'
import { locations, joints, type Point, type Joint } from './geometry'
import { eventStart } from '../marsSeis'
export type Scene = 'signal' | 'site'
export type Settings = {
  panel: Scene
  phase: Phase
  lag: number
  duration: number
  band: Band
  response: Mode
  at: number
  from: Point
  to: Point
  moment: number
  joint: Joint
}
export const defaults: Settings = {
  panel: 'signal',
  phase: 'P',
  lag: 0,
  duration: 15,
  band: 'high',
  response: 'full',
  at: 60,
  from: 'seisGround',
  to: 'wtsGround',
  moment: 3,
  joint: 'wrist',
}

export function readSettings(hash: string): Settings {
  const q = new URLSearchParams(hash.split('?')[1])
  const integer = (key: string, lo: number, hi: number, fallback: number) => {
    const value = q.get(key)
    return value && /^-?\d{1,5}$/.test(value)
      ? clamp(Number(value), lo, hi)
      : fallback
  }
  function key<T extends object>(table: T, k: string, fallback: keyof T) {
    const value = q.get(k)
    return value && Object.hasOwn(table, value) ? (value as keyof T) : fallback
  }
  const duration = integer('duration', 5, 45, 15)
  return {
    from: key(locations, 'from', defaults.from),
    to: key(locations, 'to', defaults.to),
    joint: key(joints, 'joint', defaults.joint),
    moment: integer('moment', 0, 7, defaults.moment),
    panel: q.get('panel') === 'site' ? 'site' : 'signal',
    phase: q.get('phase') === 'S' ? 'S' : 'P',
    lag: integer('lag', -60, 50, 0),
    duration,
    band: q.get('band') === 'low' ? 'low' : 'high',
    response: q.get('response') === 'gain' ? 'gain' : 'full',
    at: integer('at', 0, duration * rate - 1, defaults.at),
  }
}
export function signalAddress(state: Settings, context = '') {
  const q = new URLSearchParams({ view: 'insight' })
  for (const key of Object.keys(state) as Array<keyof Settings>) {
    if (state[key] !== defaults[key]) q.set(key, String(state[key]))
  }
  const params = new URLSearchParams(context.split('?')[1])
  for (const key of ['read', 'model', 'part', 'assembly'])
    if (params.has(key)) q.set(key, params.get(key)!)
  return '#/research?' + q.toString()
}
export function phaseTime(pick: string) {
  // Keep microseconds of the manual pick. Date.parse truncates the last
  // three decimals of QuakeML time stamps.
  const m = /^(2019-05-23T\d\d:\d\d:\d\d)(?:\.(\d{1,6}))?Z$/.exec(pick)
  if (!m) throw new RangeError('Unexpected phase time')
  const t =
    (Date.parse(m[1] + 'Z') - eventStart) / 1000 + Number('0.' + (m[2] ?? '0'))
  if (!Number.isFinite(t) || t < 61 || t > 380)
    throw new RangeError('Missing window around event')
  return t
}
export function exportMotion(
  state: Settings,
  data: Processed,
  w: Stats,
  pick: string,
) {
  const rows = [
    'utc,seconds_from_pick,phase,pick_utc,delay_s,length_s,frequency_corners_Hz,calibration,z_up_nm_per_s,north_nm_per_s,east_nm_per_s,u_nm_per_s,v_nm_per_s,w_nm_per_s',
  ]
  const start = phaseTime(pick)
  for (let i = w.lo; i < w.hi; i++) {
    rows.push(
      [
        '2019-05-23T' + utcAt(i) + 'Z',
        (timeAt(i) - start).toFixed(6),
        state.phase,
        pick,
        state.lag,
        state.duration,
        bands[state.band].join('|'),
        state.response,
        ...[...data.zne, ...data.uvw].map((v) => v[i].toFixed(10)),
      ].join(','),
    )
  }
  return rows.join('\r\n') + '\r\n'
}
