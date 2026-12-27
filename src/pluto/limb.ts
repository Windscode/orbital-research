import { size, type Archive, type Measurement, type Position, type Threshold } from './archive'
import { detector, rad, radiusPixels, tangent } from './geometry'

export type Transect = {
  angle: number
  direction: number
  origin: Position
  previous: number
  profile: number[]
  low: number
  high: number
  crossing: number
  point: Position
  used: boolean
}
export type Fit = Measurement & { lines: Transect[] }
const step = 0.25
const median = (a: number[]) => {
  const data = [...a].sort((a, b) => a - b)
  return (data[Math.floor((data.length - 1) / 2)] + data[Math.floor(data.length / 2)]) / 2
}

function sample(a: Archive, x: number, y: number) {
  const [u, v] = detector(a.camera, x, y)
  const i = Math.floor(u),
    j = Math.floor(v),
    dx = u - i,
    dy = v - j
  if (i < 0 || j < 0 || i >= size - 1 || j >= size - 1) return NaN
  const k = j * size + i
  return (
    ((1 - dx) * a.dn[k] + dx * a.dn[k + 1]) * (1 - dy) +
    ((1 - dx) * a.dn[k + size] + dx * a.dn[k + size + 1]) * dy
  )
}

/** Centre the first two columns. Eliminating the constant column gives a
 * 2x2 system, used for the initial algebraic fit and the four updates. */
function solve(rows: number[][]) {
  const n = rows.length
  let x = 0,
    y = 0,
    z = 0
  for (const row of rows) {
    x += row[0]
    y += row[1]
    z += row[2]
  }
  x /= n
  y /= n
  z /= n
  let xx = 0,
    yy = 0,
    xy = 0,
    xz = 0,
    yz = 0
  for (const row of rows) {
    const a = row[0] - x,
      b = row[1] - y,
      c = row[2] - z
    xx += a * a
    yy += b * b
    xy += a * b
    xz += a * c
    yz += b * c
  }
  const det = xx * yy - xy * xy
  if (!(det > 1e-10)) throw Error('Insufficient curvature for limb fit')
  const dx = (yy * xz - xy * yz) / det,
    dy = (xx * yz - xy * xz) / det
  return [dx, dy, z - dx * x - dy * y]
}

function fitCircle(lines: Transect[]) {
  const valid = lines.filter((l) => Number.isFinite(l.crossing))
  let take = valid
  for (let pass = 0; pass < 4; pass++) {
    if (take.length < 100) throw Error('Not enough unsaturated limb transects')
    let x = 0,
      y = 0
    for (const l of take) {
      x += l.point[0]
      y += l.point[1]
    }
    x /= take.length
    y /= take.length
    const [dx, dy, c] = solve(
      take.map(({ point: [i, j] }) => [2 * (i - x), 2 * (j - y), (i - x) ** 2 + (j - y) ** 2]),
    )
    x += dx
    y += dy
    let r = Math.sqrt(c + dx * dx + dy * dy)
    for (let n = 0; n < 4; n++) {
      const [ax, ay, dr] = solve(
        take.map(({ point: [i, j] }) => {
          const rho = Math.hypot(i - x, j - y)
          return [(i - x) / rho, (j - y) / rho, rho - r]
        }),
      )
      x += ax
      y += ay
      r += dr
    }
    const error = ({ point: [i, j] }: Transect) => Math.hypot(i - x, j - y) - r
    if (pass === 3) {
      for (const l of take) l.used = true
      const rms = Math.sqrt(take.reduce((s, l) => s + error(l) ** 2, 0) / take.length)
      return { centre: [x, y] as Position, radius: r, rms, keep: take.length }
    }
    const errors = valid.map(error),
      mid = median(errors)
    const limit = Math.max(0.65, 3.5 * 1.4826 * median(errors.map((e) => Math.abs(e - mid))))
    take = valid.filter((_, i) => Math.abs(errors[i] - mid) < limit)
  }
  throw Error('No fitted limb')
}

export function along(line: Pick<Transect, 'origin' | 'direction'>, r: number): Position {
  return [
    line.origin[0] + r * Math.cos(line.direction),
    line.origin[1] + r * Math.sin(line.direction),
  ]
}
export function level(line: Transect, fraction: number) {
  return line.low + ((line.high - line.low) * fraction) / 100
}
export function sampleRadius(line: Transect, n: number) {
  return line.previous + (n - (line.profile.length - 1) / 2) * step
}

function scan(
  a: Archive,
  origin: Position,
  previous: number,
  half: number,
  angle: number,
  fraction: Threshold,
) {
  const direction = a.frame.solarAngle + angle * rad
  const dx = Math.cos(direction),
    dy = Math.sin(direction)
  const profile: number[] = []
  let low = Infinity,
    high = -Infinity
  for (let i = -half; i <= half; i++) {
    const r = previous + i * step
    const value = sample(a, origin[0] + r * dx, origin[1] + r * dy)
    profile.push(value)
    low = Math.min(low, value)
    high = Math.max(high, value)
  }
  const threshold = low + ((high - low) * fraction) / 100
  let crossing = NaN
  if (high - low > 50) {
    for (let i = profile.length - 2; i >= 0; i--) {
      if (profile[i] >= threshold && profile[i + 1] < threshold) {
        crossing =
          previous +
          step * (i - half + (profile[i] - threshold) / (profile[i] - profile[i + 1]))
        break
      }
    }
  }
  const point = along({ origin, direction }, crossing)
  return {
    angle,
    direction,
    origin,
    previous,
    profile,
    low,
    high,
    crossing,
    point,
    used: false,
  }
}

/** Uses only DN, the archived mask and a regular-CK initial estimate. The
 * independent Python values in the manifest are test references, never inputs. */
export function measureLimb(a: Archive, fraction: Threshold): Fit {
  let origin = tangent(a.camera, a.frame.vectors.state)
  const expected = radiusPixels(a)
  let previous = expected
  const local = Math.max(16, Math.floor(0.16 * expected))
  for (const [i, half] of [104, local, local].entries()) {
    const lines = Array.from({ length: 161 }, (_, n) =>
      scan(a, origin, previous, half, n - 80, fraction),
    )
    const shape = fitCircle(lines)
    if (i === 2) {
      const km = a.frame.distanceKm * Math.sin(Math.atan(shape.radius / a.camera.focalPx))
      return { ...shape, km, lines }
    }
    origin = shape.centre
    previous = shape.radius
  }
  throw Error('Missing limb fit')
}
