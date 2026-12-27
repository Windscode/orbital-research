import { used, type Row } from './archive'

export type Fit = { theta: number[]; mean: number[]; dev: number; cycles: number }
const stop = 1e-8

/** Coordinate optimization of the nonnegative Poisson means.
 * For normalized f_k, derivative at x is sum y_j/(other_j/f_kj+x) − 1.
 * At zero, a nonpositive derivative places the optimum on the boundary.
 * Otherwise a safeguarded Newton step stays in the monotone root bracket.
 * Only zero-observation log terms may be skipped. Their −mean terms still
 * contribute to the −1 in this equation, and to the reported deviance. */
export function fit(row: Row, fixedH?: number, seed?: number[]): Fit {
  if (fixedH !== undefined && (!Number.isFinite(fixedH) || fixedH < 0))
    throw new Error('Invalid H count')
  const { basis: b, counts: y, retained: n } = row
  const theta = seed?.slice() ?? [n * 0.65, n * 0.2, n * 0.1, n * 0.05]
  if (fixedH !== undefined) theta[1] = fixedH
  const x = new Float64Array(used),
    kount = new Float64Array(used)
  let cycle = 0
  for (; cycle < 480; cycle++) {
    let change = 0
    for (let k = 0; k < 4; k++) {
      if (k === 1 && fixedH !== undefined) continue
      let len = 0
      for (let j = 0; j < used; j++) {
        if (y[j] === 0 || b[k][j] === 0) continue
        let other = 0
        for (let h = 0; h < 4; h++) if (h !== k) other += b[h][j] * theta[h]
        x[len] = other / b[k][j]
        kount[len++] = y[j]
      }
      let zero = -1
      for (let i = 0; i < len; i++) zero += kount[i] / x[i]
      let next = 0
      if (zero > 0) {
        let lo = 0,
          hi = n
        next = theta[k] || 0.5
        for (let iter = 0; iter < 55; iter++) {
          let g = -1,
            minus = 0
          for (let i = 0; i < len; i++) {
            const v = 1 / (x[i] + next)
            g += kount[i] * v
            minus += kount[i] * v * v
          }
          if (Math.abs(g) < 1e-13 || hi - lo < 1e-12) break
          if (g > 0) lo = next
          else hi = next
          const trial = next + g / minus
          next = trial > lo && trial < hi ? trial : (lo + hi) / 2
        }
      }
      change = Math.max(change, Math.abs(next - theta[k]))
      theta[k] = next
    }
    if (change < stop) break
  }
  if (cycle === 480) throw new Error('NILS solver did not converge')
  let dev = 0
  const mean = Array.from({ length: used }, (_, j) => {
    const m = theta.reduce((a, t, k) => a + t * b[k][j], 0)
    dev += 2 * (m - y[j] + (y[j] > 0 ? y[j] * Math.log(y[j] / m) : 0))
    return m
  })
  if (!Number.isFinite(dev)) throw new Error('NILS nonfinite likelihood')
  return { theta, mean, dev, cycles: cycle + 1 }
}
export function compare(row: Row, cutoff: number) {
  const full = fit(row),
    reduced = fit(row, 0, full.theta),
    h = full.theta[1]
  const delta = Math.max(0, reduced.dev - full.dev)
  const ratio = (t: number) => Math.max(0, fit(row, t, full.theta).dev - full.dev)
  function cross(out: number) {
    let inside = h
    for (let j = 0; j < 27; j++) {
      const mid = (inside + out) / 2
      if (ratio(mid) > cutoff) out = mid
      else inside = mid
    }
    return (inside + out) / 2
  }
  let hi = h + Math.max(10, 3 * Math.sqrt(h + 1))
  while (ratio(hi) < cutoff) hi *= 2
  const lower = delta <= cutoff ? 0 : cross(0),
    upper = cross(hi)
  return { full, reduced, delta, lower, upper, ratio }
}
export type Comparison = ReturnType<typeof compare>
