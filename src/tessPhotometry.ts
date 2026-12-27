export type TessSample = {
  time: number[]
  cadence: number[]
  quality: number[]
  sap: number[]
  pdc: number[]
  pixels: number[][]
  mask: number[]
  center: number
}

function median(values: number[]) {
  const v = values.sort((a, b) => a - b)
  return v.length ? (v[(v.length - 1) >> 1] + v[v.length >> 1]) / 2 : NaN
}

// Background subtraction can leave signed electron rates. Keep the original
// rates for inspection even if the two windows cannot measure a relative dip.
export function measureTess(data: TessSample, mask: number[], corrected: boolean) {
  const sum = data.pixels.map((row) =>
    mask.length ? mask.reduce((v, i) => v + row[i], 0) : NaN,
  )
  const reference = corrected ? data.pdc : data.sap
  function contrast(values: number[]) {
    const subset = (inside: boolean) =>
      values.filter((v, i) => {
        const dt = Math.abs(data.time[i] - data.center)
        return data.quality[i] === 0 && Number.isFinite(v) && (inside ? dt <= 0.025 : dt >= 0.08)
      })
    const outer = median(subset(false))
    const inner = median(subset(true))
    const valid = outer > 0 && inner > 0
    return {
      outer,
      inner,
      valid,
      delta: valid ? (1 - inner / outer) * 100 : NaN,
      rel: valid ? values.map((v) => (v / outer - 1) * 100) : [],
    }
  }
  return { sum, local: contrast(sum), ref: contrast(reference), reference }
}
