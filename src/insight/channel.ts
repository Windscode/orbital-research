import type { SeisAxis } from '../marsSeis'

export type Complex = [number, number]
export interface Transfer {
  scale: number
  poles: Complex[]
  zeros: Complex[]
  fir: { rate: number; values: number[] }[]
}
export type Instrument = Transfer & {
  axis: SeisAxis
  azimuth: number
  dip: number
  sensitivity: number
}

// Parse only the four stages present in XB.ELYSE.02.BH[UVW] in May 2019.
// A generic response can include arbitrary digital filters, non-zero correction,
// unequal stage rates or uncorrected delays. Reject those combinations here.
export function readTransfer(response: Element): Transfer {
  const all = (e: Element, tag: string) =>
    Array.from(e.getElementsByTagNameNS('*', tag))
  function one(e: Element, tag: string) {
    const nodes = all(e, tag)
    if (nodes.length !== 1) throw new Error('缺失或重复响应字段 ' + tag)
    return nodes[0]
  }
  const value = (e: Element) => {
    const text = e.textContent?.trim()
    if (!text || !Number.isFinite(Number(text)))
      throw new Error('响应数值不完整')
    return Number(text)
  }
  const number = (e: Element, tag: string) => value(one(e, tag))
  const tag = (e: Element, key: string) => one(e, key).textContent?.trim()
  const stages = all(response, 'Stage')
  if (
    stages.length !== 4 ||
    stages.some((e, i) => Number(e.getAttribute('number')) !== i + 1)
  )
    throw new Error('SEIS 响应级次有变化')
  const pz = one(stages[0], 'PolesZeros')
  if (
    tag(pz, 'PzTransferFunctionType') !== 'LAPLACE (RADIANS/SECOND)' ||
    tag(one(pz, 'InputUnits'), 'Name')?.toLowerCase() !== 'm/s'
  )
    throw new Error('仪器零极点的单位不符')
  function complex(key: string): Complex[] {
    return all(pz, key).map((e) => [number(e, 'Real'), number(e, 'Imaginary')])
  }
  const poles = complex('Pole'),
    zeros = complex('Zero')
  const scale = stages.reduce(
    (gain, stage) => gain * number(one(stage, 'StageGain'), 'Value'),
    number(pz, 'NormalizationFactor'),
  )
  if (
    scale <= 0 ||
    poles.length !== 5 ||
    zeros.length !== 4 ||
    number(pz, 'NormalizationFrequency') !== 0.1
  )
    throw new Error('响应增益或零极点个数不符')
  const filters = stages.slice(1).map((s, i) => {
    const co = one(s, 'Coefficients'),
      dec = one(s, 'Decimation')
    const values = all(co, 'Numerator').map(value)
    const rate = number(dec, 'InputSampleRate')
    if (
      tag(co, 'CfTransferFunctionType') !== 'DIGITAL' ||
      all(co, 'Denominator').length ||
      rate !== [500, 500, 100][i] ||
      number(dec, 'Factor') !== [1, 5, 5][i] ||
      number(dec, 'Correction') !== 0 ||
      number(dec, 'Offset') !== 0 ||
      values.length !== (i === 0 ? 1 : 241) ||
      values.some((x, j) => x !== values[values.length - 1 - j])
    )
      throw new Error('数字滤波器或延迟约定与记录不符')
    return { rate, values }
  })
  if (filters[0].values[0] !== 1) throw new Error('数字转换级的增益不符')
  return { scale, poles, zeros, fir: filters.slice(1) }
}
