import type { OsirisTimeline } from '../osirisPose'
import { osirisPoseAt } from '../osirisPose'
import type { Cell, Radius } from './registration'
import type { Lens } from './site'
import type { Clock } from './acceleration'

export type Section = 'photo' | 'flight' | 'imu' | 'pairs'
export type Sight = 'side' | 'above' | 'sensor' | 'wing'
export type Interval = 'all' | 'site' | 'close'
export type Session = {
  section: Section
  pair: 65 | 69
  patch: number
  reach: Radius
  probe: Cell | null
  frame: number
  t: number
  span: Interval
  lens: Lens
  u: number
  v: number
  sight: Sight
  lines: boolean
  sample: number
  from: number
  speed: number
  reference: Clock
}
const options = <T extends string>(v: string | null, opts: T[], fallback: T) =>
  opts.find((o) => o === v) ?? fallback
function number(input: string | null, lo: number, hi: number, other: number) {
  if (input === null || !/^\d{1,9}$/.test(input)) return other
  const n = Number(input)
  return n >= lo && n <= hi ? n : other
}
export function bounds(t: OsirisTimeline, span: Interval): [number, number] {
  const geometry = (i: number) =>
    Date.parse(t.frames[i].geometryUtc) - t.startMs
  return span === 'all'
    ? [0, t.endMs - t.startMs]
    : span === 'site'
      ? [geometry(0), geometry(13)]
      : [geometry(5), geometry(6)]
}
export function readSession(t: OsirisTimeline, hash: string): Session {
  const q = new URLSearchParams(hash.split('?')[1])
  const section = options<Section>(
    q.get('section'),
    ['photo', 'flight', 'imu', 'pairs'],
    'photo',
  )
  const frame = t.frames.findIndex(
    (f) => String(f.sourceIndex) === q.get('frame'),
  )
  const i = frame < 0 ? 5 : frame
  const time = Date.parse(t.frames[i].geometryUtc) - t.startMs
  const span = options<Interval>(q.get('span'), ['all', 'site', 'close'], 'all')
  const [min, max] = bounds(t, span)
  const selected = number(
    q.get('t'),
    min,
    max,
    Math.max(min, Math.min(time, max)),
  )
  const match = /^(-?\d{1,2}),(-?\d{1,2})$/.exec(q.get('probe') || '')
  const pair = q.get('pair') === '69' ? 69 : 65
  const patch = number(q.get('patch'), 1, 32, 22)
  const reach =
    ([4, 8, 16, 32] as const).find((r) => String(r) === q.get('reach')) ?? 32
  const probe =
    match &&
    !(pair === 69 && (patch - 1) % 8 <= 1) &&
    Math.max(Math.abs(+match[1]), Math.abs(+match[2])) <= reach
      ? { x: +match[1], y: +match[2] }
      : null
  return {
    pair,
    patch,
    probe,
    reach,
    section,
    frame: i,
    t: section === 'flight' ? selected : time,
    span,
    lens: options<Lens>(q.get('lens'), ['pitch', 'field'], 'pitch'),
    u: number(q.get('u'), 0, 1023, 238),
    v: number(q.get('v'), 0, 1023, 274),
    sight: options<Sight>(
      q.get('sight'),
      section === 'flight'
        ? ['wing', 'side', 'above']
        : ['side', 'above', 'sensor', 'wing'],
      section === 'flight' ? 'wing' : 'side',
    ),
    lines: q.get('lines') !== '0',
    sample: number(q.get('sample'), 1, 300, 261),
    from: number(q.get('from'), 49795, 49895, 49845),
    speed: number(q.get('speed'), 90, 110, 100),
    reference: options<Clock>(
      q.get('reference'),
      ['paper', 'label', 'geometry'],
      'paper',
    ),
  }
}
export function sessionHash(
  t: OsirisTimeline,
  s: Session,
  base = new URLSearchParams(),
) {
  const q = new URLSearchParams('view=bennu')
  if (s.section !== 'photo') q.set('section', s.section)
  if (s.section === 'flight') {
    q.set('t', String(s.t))
    if (s.span !== 'all') q.set('span', s.span)
  }
  if (s.section === 'photo') {
    q.set('frame', String(t.frames[s.frame].sourceIndex))
    if (s.u !== 238 || s.v !== 274) {
      q.set('u', String(s.u))
      q.set('v', String(s.v))
    }
    if (s.lens !== 'pitch') q.set('lens', s.lens)
  }
  if (s.section === 'pairs') {
    if (s.pair === 69) q.set('pair', '69')
    if (s.patch !== 22) q.set('patch', String(s.patch))
    if (s.reach !== 32) q.set('reach', String(s.reach))
    if (s.probe) q.set('probe', s.probe.x + ',' + s.probe.y)
  } else if (s.section === 'imu') {
    if (s.sample !== 261) q.set('sample', String(s.sample))
    if (s.speed !== 100) q.set('speed', String(s.speed))
    if (s.from !== 49845) q.set('from', String(s.from))
    if (s.reference !== 'paper') q.set('reference', s.reference)
  } else {
    if (s.sight !== (s.section === 'flight' ? 'wing' : 'side'))
      q.set('sight', s.sight)
    if (!s.lines) q.set('lines', '0')
  }
  for (const k of ['model', 'part', 'assembly', 'read'])
    if (base.has(k)) q.set(k, base.get(k)!)
  return '#/research?' + q
}
export const relative = (timeline: OsirisTimeline, i: number) =>
  Date.parse(timeline.frames[i].geometryUtc) - timeline.startMs
export function findFrame(timeline: OsirisTimeline, offset: number) {
  return timeline.frames.reduce(
    (winner, _, i) =>
      Math.abs(relative(timeline, i) - offset) <
      Math.abs(relative(timeline, winner) - offset)
        ? i
        : winner,
    0,
  )
}
export function changeSection(
  t: OsirisTimeline,
  s: Session,
  next: Section,
): Partial<Session> {
  if (next === s.section) return {}
  if (s.section === 'pairs' && next === 'photo') {
    const frame = s.pair === 69 ? 5 : 4
    return {
      section: next,
      frame,
      t: relative(t, frame),
      sight: 'side',
      lens: 'pitch',
      lines: true,
      u: 116 + 114 * ((s.patch - 1) % 8),
      v: 88 + 70 * Math.floor((s.patch - 1) / 8),
    }
  }
  if (next === 'photo') {
    const frame = s.section === 'flight' ? findFrame(t, s.t) : s.frame
    return { section: next, frame, t: relative(t, frame), sight: 'side' }
  }
  if (next === 'flight') {
    const [a, b] = bounds(t, s.span)
    return {
      section: next,
      sight: 'wing',
      span: s.t < a || s.t > b ? 'site' : s.span,
    }
  }
  return { section: next }
}
export const utc = (ms: number) => new Date(ms).toISOString().slice(11, 23)
export function poseTable(t: OsirisTimeline, framesOnly = false) {
  const list = framesOnly
    ? t.frames.map((_, i) => relative(t, i))
    : t.samples.map((r) => r[0])
  const source = new Map(t.frames.map((f, i) => [relative(t, i), f]))
  const header =
    'utc_geometry,source_index,start_utc,od294,mesh,x_m,y_m,z_m,vx_mps,vy_mps,vz_mps,centre_distance_m,speed_mps,radial_rate_mps,radius_m,radial_height_m,global_radius_m,local_radius_m,py_ig_deg,py_og_deg,ny_ig_deg,ny_og_deg,qx,qy,qz,qw'
  return (
    [
      header,
      ...list.map((ms) => {
        const p = osirisPoseAt(t, t.startMs + ms)!,
          f = source.get(ms)
        return [
          new Date(p.utcMs).toISOString(),
          f?.sourceIndex ?? '',
          f?.utc ?? '',
          p.utcMs < t.joinMs ? 'before' : 'after',
          p.mesh,
          ...p.positionM,
          ...p.velocityMps,
          p.centerDistanceM,
          p.speedMps,
          p.radialRateMps,
          p.surfaceRadiusM,
          p.radialHeightM,
          p.globalRadiusM,
          p.localRadiusM ?? '',
          ...p.py,
          ...p.ny,
          ...p.scToBennu,
        ].join(',')
      }),
    ].join('\n') + '\n'
  )
}
