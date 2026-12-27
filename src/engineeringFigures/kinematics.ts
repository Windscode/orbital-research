import {EARTH_MU, EARTH_RADIUS, keplerPosition} from '../orbit'

const rad = Math.PI / 180
const turn = 2 * Math.PI
const radius = EARTH_RADIUS + 400
const meanMotion = Math.sqrt(EARTH_MU / radius ** 3)
export const referencePeriod = turn / meanMotion

/** Symmetric unit projection directions, independent Gaussian errors of common known standard deviation.
 *  The observed pair is one illustrative realization. The underlying covariance is unchanged by that choice.
 */
export function projectionExample(angle: number, sigma: number, opposed: boolean) {
  if (!(angle >= 0 && angle <= 90 && sigma > 0 && Number.isFinite(sigma))) throw new RangeError('无效测量参数')
  const c = Math.cos(angle * rad / 2), s = Math.sin(angle * rad / 2)
  const b1 = sigma, b2 = opposed ? -sigma : sigma
  const largest = Math.SQRT2 * c / sigma, smallest = Math.SQRT2 * s / sigma
  const k95 = Math.sqrt(-2 * Math.log(.05)) // chi-square CDF, 2 degrees of freedom
  const x = (b1 + b2) / (2 * c)
  const y = angle ? (b1 - b2) / (2 * s) : 0 // minimum-norm representative of a line of solutions
  const residual = Math.hypot(c * x + s * y - b1, c * x - s * y - b2)
  return {
    c, s, b1, b2, largest, smallest, x, y, residual,
    condition: angle ? largest / smallest : null,
    ellipse: angle ? {rx: k95 / largest, ry: k95 / smallest} : null,
  }
}

/** Co-located on a circular reference orbit, only a positive transverse velocity offset.
 *  Positions are expressed in the reference radial-transverse basis, in km.
 */
export function relativeExample(deltaMps: number, turns: number) {
  if (!(deltaMps >= 0 && deltaMps <= 20 && turns >= 0 && turns <= 2)) throw new RangeError('无效相对运动参数')
  const u = deltaMps / 1000
  const angle = turn * turns, time = turns * referencePeriod
  const cos = Math.cos(angle), sin = Math.sin(angle)
  const linear = {
    x: 2 * u * (1 - cos) / meanMotion,
    y: u * (4 * sin - 3 * angle) / meanMotion,
  }
  const speed = Math.sqrt(EARTH_MU / radius) + u
  const a = 1 / (2 / radius - speed ** 2 / EARTH_MU)
  const e = 1 - radius / a
  const p = keplerPosition(Math.sqrt(EARTH_MU / a ** 3) * time, e)
  const exact = {
    x: a * (p.x * cos + p.y * sin) - radius,
    y: a * (p.y * cos - p.x * sin),
  }
  return {
    time, linear, exact, deltaA: a - radius,
    differenceM: Math.hypot(exact.x - linear.x, exact.y - linear.y) * 1000,
  }
}

export type Quaternion = [number, number, number, number]
export type Axis = [number, number, number]
export function compose([a,b,c,d]: Quaternion, [e,f,g,h]: Quaternion): Quaternion {
  return [
    a*e - b*f - c*g - d*h, a*f + b*e + c*h - d*g,
    a*g - b*h + c*e + d*f, a*h + b*g - c*f + d*e,
  ]
}
export function rotate(q: Quaternion, v: Axis): Axis {
  const [a,b,c,d] = q
  return compose(compose(q, [0,...v]), [a,-b,-c,-d]).slice(1) as Axis
}
export function rotationGap(a: Quaternion, b: Quaternion) {
  const [w,x,y,z] = compose([a[0], -a[1], -a[2], -a[3]], b)
  return 2 * Math.atan2(Math.hypot(x,y,z), Math.abs(w)) / rad
}
function axisAngle(angle: number, z: boolean): Quaternion {
  const c = Math.cos(angle * rad / 2), s = Math.sin(angle * rad / 2)
  return z ? [c, 0, 0, s] : [c, s, 0, 0]
}

export function attitudeExample(x: number, z: number, steps: number) {
  if (![x, z].every(Number.isFinite) || !Number.isInteger(steps) || steps < 1 || steps > 256) throw new RangeError('无效旋转参数')
  const qx = axisAngle(x, false), qz = axisAngle(z, true)
  const xThenZ = compose(qz, qx), zThenX = compose(qx, qz)
  const first = rotate(xThenZ, [1, 0, 0]), second = rotate(zThenX, [1, 0, 0])
  // A separate propagation check over one second at 90 degrees/s about +z.
  let q: Quaternion = [1, 0, 0, 0]
  for (let i = 0; i < steps; i++) {
    const trial = compose(q, [1, 0, 0, Math.PI / (4 * steps)])
    const length = Math.hypot(...trial)
    q = trial.map(v => v / length) as Quaternion
  }
  return {
    first, second, xThenZ, zThenX, gap: rotationGap(xThenZ, zThenX),
    euler: q, eulerError: rotationGap(q, axisAngle(90, true)),
  }
}
