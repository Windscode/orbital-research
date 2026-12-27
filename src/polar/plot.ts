import { interval, type Control } from './settings'
import type { PolarBin, PolarWindow } from './burst'
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
function nice(delta: number) {
  const base = 10 ** Math.floor(Math.log10(delta))
  const unit = delta / base
  return (
    (unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 2.5 ? 2.5 : unit <= 5 ? 5 : 10) *
    base
  )
}
export function chartDomain(curve: PolarBin[], s: Control) {
  const [start, stop] = interval(s)
  const bins = curve.filter((b) => b.hi > start && b.lo < stop)
  const x = (t: number) => (t - start) / (stop - start)
  const rate = (b: PolarBin) => (s.net ? b.netRate : b.rate)
  let min = 0,
    max = 1
  for (const bin of bins) {
    min = Math.min(min, rate(bin), s.net ? 0 : bin.bgRate)
    max = Math.max(max, rate(bin), s.net ? 0 : bin.bgRate)
  }
  const step = nice((max - min) / 4.5)
  const top = Math.ceil(max / step) * step,
    bottom = Math.floor(min / step) * step
  const y = (r: number) => (top - r) / (top - bottom)
  const yTicks = Array.from(
    { length: Math.round((top - bottom) / step) + 1 },
    (_, i) => top - step * i,
  )
  const xTicks: number[] = []
  if (start === -5 && stop === 55) xTicks.push(0, 10, 20, 30, 40, 50)
  else {
    const gap = nice((stop - start) / 6)
    for (let t = Math.ceil(start / gap) * gap; t <= stop; t += gap)
      xTicks.push(t)
  }
  const px = (a: number) => (1000 * a).toFixed(3)
  const py = (a: number) => (260 * a).toFixed(3)
  const histogram = bins
    .map((b) => 'V' + py(y(rate(b))) + 'H' + px(x(clamp(b.hi, start, stop))))
    .join('')
  const path = 'M0 ' + py(y(0)) + histogram
  const area = path + 'V' + py(y(0)) + 'Z'
  const background =
    'M' +
    bins
      .map((b) => px(x(0.5 * (b.lo + b.hi))) + ' ' + py(y(b.bgRate)))
      .join('L')
  const at = (t: number) =>
    bins[clamp(Math.floor((t - bins[0].lo) / s.step), 0, bins.length - 1)]
  return {
    start,
    stop,
    x,
    y,
    rate,
    yTicks,
    xTicks,
    area,
    path,
    background,
    at,
    bins,
  }
}

export function chartStep(
  x: number,
  key: string,
  step: number,
  extent: PolarWindow,
) {
  const [a, b] = extent
  if (key === 'Home') return a
  if (key === 'End') return b
  if (
    [
      'ArrowLeft',
      'ArrowDown',
      'PageDown',
      'ArrowRight',
      'ArrowUp',
      'PageUp',
    ].includes(key)
  ) {
    const dir = key.endsWith('Down') || key.endsWith('Left') ? -1 : 1
    return clamp(x + dir * step * (key.startsWith('Page') ? 10 : 1), a, b)
  }
  return null
}

export function arc(r: number, angle: number) {
  const a = (angle * Math.PI) / 180
  return [r * Math.cos(a), -r * Math.sin(a)].map((n) => Number(n.toFixed(3)))
}
export function wedge(a: number, b: number, r0: number, r1: number) {
  const inner = Math.max(0.01, Math.min(r0, r1)),
    outer = Math.max(0.01, Math.max(r0, r1))
  return (
    'M' +
    arc(inner, a) +
    'L' +
    arc(outer, a) +
    'A' +
    outer +
    ' ' +
    outer +
    ' 0 0 0 ' +
    arc(outer, b) +
    'L' +
    arc(inner, b) +
    'A' +
    inner +
    ' ' +
    inner +
    ' 0 0 1 ' +
    arc(inner, a) +
    'Z'
  )
}
export const percent = (x: number) => 100 * x + '%'
