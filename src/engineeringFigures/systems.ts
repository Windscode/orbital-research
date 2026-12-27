export const gridCases = [
  {label: 'NASA 进气道', values: [.97050, .96854, .96178]},
  {label: '振荡反例', values: [1.01, .99, 1.04]},
  {label: '增幅反例', values: [.90, .95, .98]},
] as const

/** Equal spacing ratio r=2, fine to coarse. Reject sequences unsupported by a monotone power law. */
export function gridExample(values: readonly number[]) {
  if (values.length !== 3 || values.some(x => !Number.isFinite(x))) throw new RangeError('需要三个有限网格结果')
  const [fine, medium, coarse] = values
  const d21 = medium - fine, d32 = coarse - medium
  const tolerance = 64 * Number.EPSILON * Math.max(...values.map(Math.abs))
  const ratio = Math.abs(d32) > tolerance ? d21 / d32 : null
  const blocked = (reason: string) => ({ratio, d21, d32, reason, fit: null})
  if (ratio === null || Math.abs(d21) <= tolerance) return blocked('相邻结果重合或差值过小，无法稳定估计阶次。')
  if (ratio < 0) return blocked('相邻差值异号。保留振荡记录，停止单调外推。')
  if (ratio >= 1 || Math.abs(d32 - d21) <= tolerance) return blocked('细化后的变化没有缩小，无法拟合正阶收敛。')
  if (Math.min(Math.abs(fine), Math.abs(medium)) <= tolerance) return blocked('归一化基准接近零，暂停相对 GCI 计算。')
  const rp = d32 / d21, order = Math.log2(rp)
  const extrapolated = fine - d21 / (rp - 1)
  const absolute = 1.25 * Math.abs(d21) / (rp - 1)
  const gci21 = absolute / Math.abs(fine)
  const gci32 = 1.25 * Math.abs(d32 / medium) / (rp - 1)
  return {ratio, d21, d32, reason: '', fit: {
    order, extrapolated, absolute, gci21, gci32, diagnostic: gci32 / (rp * gci21),
  }}
}

// A subset of NASA/TM—2010-216920, pp. 2–3. Join tables 1 and 2 by beam current AND voltage.
// Keep the rounded published values paired. No interpolated or extrapolated operating points.
export const nextRows = [
  {amps: 3.52, volts: 1800, thrustMilliN: 236, powerKW: 6.8, isp: 4190},
  {amps: 3.52, volts: 1567, thrustMilliN: 221, powerKW: 6.0, isp: 3910},
  {amps: 3.10, volts: 1800, thrustMilliN: 208, powerKW: 6.0, isp: 4150},
  {amps: 2.00, volts: 1800, thrustMilliN: 134, powerKW: 4.0, isp: 4310},
  {amps: 2.70, volts: 1021, thrustMilliN: 137, powerKW: 3.2, isp: 3130},
  {amps: 1.60, volts: 1800, thrustMilliN: 107, powerKW: 3.2, isp: 4190},
  {amps: 1.20, volts: 1800, thrustMilliN: 80, powerKW: 2.4, isp: 4000},
  {amps: 1.00, volts: 275, thrustMilliN: 26, powerKW: .5, isp: 1400},
] as const

export function nextBudget(row: number, dutyPercent: number) {
  if (!Number.isInteger(row) || !nextRows[row] || !(dutyPercent >= 0 && dutyPercent <= 100)) throw new RangeError('无效节流点或占空比')
  const {thrustMilliN, isp, powerKW} = nextRows[row]
  const thrust = thrustMilliN / 1000, ve = 9.80665 * isp
  const duration = 86400 * (dutyPercent / 100)
  const massRate = thrust / ve
  return {
    duration, ve, massRate, efficiency: thrust * ve / (2000 * powerKW),
    impulse: thrust * duration, mass: massRate * duration, energyKWh: powerKW * duration / 3600,
    busKW: powerKW / .92 + 1, // illustrative 92% PPU, 1 kW simultaneous auxiliary load
  }
}

/** A and B represent independent private failures. C alone removes both channels. */
export function commonCause(q: number, p: number) {
  if (![q, p].every(x => x >= 0 && x <= 1)) throw new RangeError('概率应在 0 至 1 之间')
  const rows = Array.from({length: 8}, (_, i) => {
    const a = Boolean(i & 2), b = Boolean(i & 1), c = Boolean(i & 4)
    return {a, b, c, failed: c || a && b, probability: (a ? q : 1-q) * (b ? q : 1-q) * (c ? p : 1-p)}
  })
  const privatePair = (1 - p) * q * q
  const top = p + privatePair, marginal = p + (1 - p) * q
  return {rows, top, privatePair, marginal, independentGuess: marginal ** 2}
}
