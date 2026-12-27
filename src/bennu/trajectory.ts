import { osirisPoseAt, type OsirisTimeline } from '../osirisPose'
import { bounds, type Interval } from './session'
export type Timed = { time: number; value: number; sub: string }
export function segments(t: OsirisTimeline, span: Interval) {
  const [a, b] = bounds(t, span)
  const ms = [
    ...new Set([
      a,
      ...t.samples.map((r) => r[0]).filter((x) => x >= a && x <= b),
      b,
    ]),
  ].sort((x, y) => x - y)
  const list = ms.map((time) => ({
    time,
    p: osirisPoseAt(t, t.startMs + time)!,
  }))
  const split = (key: 'h' | 'v' | 'py' | 'ny') => {
    const out: Timed[][] = []
    for (const { time, p } of list) {
      const sub = (p.utcMs < t.joinMs ? 'a' : 'b') + (key === 'h' ? p.mesh : '')
      const value =
        key === 'h'
          ? p.radialHeightM
          : key === 'v'
            ? p.radialRateMps * 100
            : p[key][1]
      if (out.at(-1)?.[0].sub !== sub) out.push([])
      out.at(-1)!.push({ time, value, sub })
    }
    return out
  }
  return {
    a,
    b,
    h: split('h'),
    v: split('v'),
    py: split('py'),
    ny: split('ny'),
    join: t.joinMs - t.startMs,
  }
}
export function extent(data: Timed[][], floor: number) {
  let lo = Infinity,
    hi = -Infinity
  for (const part of data)
    for (const { value } of part) {
      lo = Math.min(lo, value)
      hi = Math.max(hi, value)
    }
  const pad = Math.max(floor, (hi - lo) * 0.12)
  return [lo - pad, hi + pad]
}
