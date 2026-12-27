export const modes = [
  {label: '仅左侧受力', forces: [1, 0]},
  {label: '两侧同向', forces: [1, 1]},
  {label: '两侧反向', forces: [1, -1]},
] as const

/** Two 1 kg sliders, three 100 N/m springs. Displacements are in metres. */
export function modalExample(load: number, forceN: number, dampingPercent: number) {
  if (!Number.isInteger(load) || !modes[load] || !(forceN >= 0 && forceN <= 2) ||
    !(dampingPercent > 0 && dampingPercent <= 100)) throw new RangeError('无效载荷或阻尼')
  const [f1, f2] = modes[load].forces.map(v => v * forceN)
  const first = (f1 + f2) / (2 * 100)
  const second = (f1 - f2) / (2 * 300)
  const state = (u1: number, u2: number) => ({u1, u2, compressionN: 100 * (u1 - u2)})
  const zeta = dampingPercent / 100
  return {
    f1, f2, full: state(first + second, first - second), truncated: state(first, first),
    // Independent steady response at 10 rad/s with 0.01 N harmonic force applied to EACH mass.
    amplitude: .01 / (2 * zeta * 100),
  }
}

export const craft = {
  mass: 120, x: 1.6, y: 1.2, z: .8,
  hinge: .85, panelLength: 2.2, panelWidth: .9, panelMass: 8,
}

type Panel = {mass: number; side: number; dx: number; dy: number; x: number; y: number}

/** Uniform box and two thin, uniform rectangular panels. Hinges parallel to z.
 *  Accumulate second moments of position, then I = tr(C) 1 − C about the common mass center.
 */
export function inertiaExample(left: number, right: number, extraPercent: number) {
  if (![left, right].every(x => x >= 0 && x <= 90) || !(extraPercent >= 0 && extraPercent <= 100)) {
    throw new RangeError('构型参数超出范围')
  }
  const {mass, x, y, z, hinge, panelLength: length, panelWidth: width, panelMass} = craft
  const panels: Panel[] = [left, right].map((degrees, i) => {
    const theta = degrees * Math.PI / 180, side = i ? 1 : -1
    const dx = side * length * Math.cos(theta), dy = length * Math.sin(theta)
    return {
      mass: panelMass * (i ? 1 + extraPercent / 100 : 1), side, dx, dy,
      x: side * hinge + dx / 2, y: dy / 2,
    }
  })
  const totalMass = mass + panels[0].mass + panels[1].mass
  const cx = panels.reduce((sum,p) => sum + p.mass * p.x, 0) / totalMass
  const cy = panels.reduce((sum,p) => sum + p.mass * p.y, 0) / totalMass
  let xx = mass * (x*x/12 + cx*cx), yy = mass * (y*y/12 + cy*cy)
  let xy = mass * cx * cy, zz = mass * z*z/12
  for (const p of panels) {
    xx += p.mass * (p.dx**2/12 + (p.x-cx)**2)
    yy += p.mass * (p.dy**2/12 + (p.y-cy)**2)
    xy += p.mass * (p.dx*p.dy/12 + (p.x-cx)*(p.y-cy))
    zz += p.mass * width*width/12
  }
  const ixx = yy + zz, iyy = xx + zz, izz = xx + yy, ixy = -xy
  const mean = (ixx + iyy) / 2, diff = Math.hypot((ixx - iyy) / 2, ixy)
  const highAxis = diff < 1e-12 ? null : Math.atan2(2 * ixy, ixx - iyy) / 2
  const principal = [mean - diff, mean + diff, izz].sort((a,b) => a-b)
  return {panels, totalMass, cx, cy, ixx, iyy, izz, ixy, highAxis, principal, low: mean-diff, high: mean+diff}
}

export const stefan = 5.670374419e-8

/** Parallel coaxial disks, Howell C-41. Rationalized expression avoids cancellation at large gaps.
 *  The black case is exact. Diffuse-gray cases use one uniform radiosity per face.
 */
export function diskExchange(r1: number, r2: number, gap: number, t1: number, t2: number, sky: number, epsilon: number) {
  if (![r1, r2, gap, t1, t2, sky, epsilon].every(Number.isFinite) ||
    Math.min(r1, r2, gap, epsilon) <= 0 || Math.min(t1, t2, sky) < 0 || epsilon > 1) throw new RangeError('无效辐射交换参数')
  const sum = r1*r1 + r2*r2 + gap*gap
  const root = Math.hypot(gap*gap, Math.SQRT2*gap*r1, Math.SQRT2*gap*r2, r1*r1 - r2*r2)
  const f12 = 2 * r2*r2 / (sum + root), f21 = 2 * r1*r1 / (sum + root)
  const a1 = Math.PI * r1*r1, a2 = Math.PI * r2*r2
  const env = stefan * sky ** 4, rho = 1 - epsilon
  const b1 = epsilon * stefan * t1**4 + rho * (1 - f12) * env
  const b2 = epsilon * stefan * t2**4 + rho * (1 - f21) * env
  const det = 1 - rho*rho * f12*f21
  const j1 = (b1 + rho * f12 * b2) / det, j2 = (b2 + rho * f21 * b1) / det
  const q12 = a1 * f12 * (j1 - j2)
  const q1 = a1 * (j1 - (f12 * j2 + (1 - f12) * env))
  const q2 = a2 * (j2 - (f21 * j1 + (1 - f21) * env))
  const qEnv = a1 * (1 - f12) * (j1 - env) + a2 * (1 - f21) * (j2 - env)
  return {f12, f21, a1, a2, j1, j2, q12, q1, q2, qEnv}
}
