import { EARTH_RADIUS } from '../orbit'
import { missionState, DEG } from '../orbitMission'
import { transferPlan, type TransferInput } from '../orbitTransfer'

export const geo = { initial: 400, target: 35786, plane: 28.5 }
export type TransferState = {
  task: TransferInput
  angle: number | null
  phase: number
}
function number(raw: string | null, lo: number, hi: number, otherwise: number) {
  if (
    raw !== null &&
    /^\d{1,7}(?:\.\d{1,15})?$/.test(raw) &&
    +raw >= lo &&
    +raw <= hi
  )
    return +raw
  return otherwise
}
export function readTransfer(hash: string): TransferState {
  const q = new URLSearchParams(hash.split('?')[1])
  const initial = number(q.get('from'), 200, 80000, geo.initial)
  const target = number(q.get('to'), 200, 80000, geo.target)
  const plane = number(q.get('tilt'), 0, 60, geo.plane)
  const task =
    Math.min(initial, target) > 36000 ? geo : { initial, target, plane }
  const angle = number(q.get('split'), 0, task.plane, -1)
  return {
    task,
    angle: angle < 0 ? null : angle,
    phase: task.initial === task.target ? 0 : number(q.get('coast'), 0, 100, 0),
  }
}
const fixed = (x: number) => x.toFixed(12).replace(/\.?0+$/, '')
export function transferHash(
  { task, angle, phase }: TransferState,
  base = new URLSearchParams(),
) {
  const q = new URLSearchParams(base)
  q.set('experiment', 'transfer')
  for (const k of ['from', 'to', 'tilt', 'split', 'coast', 'altitude'])
    q.delete(k)
  if (task.initial !== geo.initial) q.set('from', fixed(task.initial))
  if (task.target !== geo.target) q.set('to', fixed(task.target))
  if (task.plane !== geo.plane) q.set('tilt', fixed(task.plane))
  if (angle !== null) q.set('split', fixed(angle))
  if (phase > 0 && task.initial !== task.target) q.set('coast', fixed(phase))
  return '#/lab?' + q
}
export const choices = [800, 8000, 20200, 35786]
export const defaultGoal = 8000
export const startPhase = 46
export function readProgress(hash: string) {
  return number(
    new URLSearchParams(hash.split('?')[1]).get('coast'),
    0,
    100,
    startPhase,
  )
}
export function readGoal(hash: string) {
  const q = new URLSearchParams(hash.split('?')[1])
  const raw = number(q.get('altitude'), 800, 35786, defaultGoal)
  return Number.isInteger(raw) ? raw : defaultGoal
}
export function goalHash(
  altitude: number,
  base = new URLSearchParams(),
  phase = startPhase,
) {
  const q = new URLSearchParams(base)
  for (const k of ['experiment', 'coast', 'from', 'to', 'tilt', 'split'])
    q.delete(k)
  if (phase !== startPhase) q.set('coast', fixed(phase))
  if (altitude === defaultGoal) q.delete('altitude')
  else q.set('altitude', String(altitude))
  return '#/lab' + (q.size ? '?' + q : '')
}

// Orthographic projection of the equatorial plane. Positive Y is in front.
// The Earth renderer has the same 38° vantage and 18° camera roll.
export const origin = [382, 248]
const c = Math.cos(18 * DEG),
  s = Math.sin(18 * DEG),
  foreshorten = Math.sin(38 * DEG)
export function previewPlan(target: number) {
  const task = { initial: 400, target, plane: 0 }
  const plan = transferPlan(task, 0)
  const r1 = EARTH_RADIUS + task.initial,
    r2 = EARTH_RADIUS + task.target
  const scale = Math.min(164 / EARTH_RADIUS, 352 / r2)
  const radius = EARTH_RADIUS * scale
  const project = (x: number, y: number) => [
    origin[0] + scale * (-c * x + s * y * foreshorten),
    origin[1] + scale * (s * x + c * y * foreshorten),
  ]
  const initial = project(r1, 0),
    final = project(-r2, 0)
  const arc = (start: number[], stop: number[], a: number, b: number) =>
    'M' +
    start.join(' ') +
    'A' +
    a * scale +
    ' ' +
    b * scale * foreshorten +
    ' -18 0 0 ' +
    stop.join(' ')
  const path = arc(initial, final, (r1 + r2) / 2, Math.sqrt(r1 * r2))
  const circle = (r: number) => ({
    back: arc(project(-r, 0), project(r, 0), r, r),
    front: arc(project(r, 0), project(-r, 0), r, r),
  })
  function position(phase: number) {
    const elapsed = (plan.guides.coastTime * phase) / 100
    const state = missionState(plan.config, elapsed)
    const [x, y] = state.position
    return {
      point: project(x, y),
      elapsed,
      altitude: state.radius - EARTH_RADIUS,
      speed: state.speed,
    }
  }
  return {
    scale,
    radius,
    initial,
    final,
    path,
    departure: circle(r1),
    target: circle(r2),
    plan,
    position,
    project,
  }
}
export function flightClock(seconds: number) {
  const t = Math.round(seconds)
  return [Math.floor(t / 3600), Math.floor((t % 3600) / 60), t % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
}
