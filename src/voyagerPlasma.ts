export const waveStem = 'vg1_pws_wf_2013-04-09T00_v1.0'
export const densityFiles = [
  'vg1-vlism-density-2012-2025',
  'vg2-vlism-density-2019-2025',
] as const
export const channelPaper =
  'https://space.physics.uiowa.edu/~dag/publications/2020_Observations_of_a_radial_density_gradient_in_the_very_local_interstellar_medium_by_Voyager2_ApJL.pdf'
export const interferencePaper =
  'https://space.physics.uiowa.edu/~dag/publications/2013_InSituObservationsOfInterstellarPlasmaWaveVoyager_Science.pdf'
export interface Spectrum {
  bins: number[]
  power: number[][]
  average: number[]
  epochs: string[]
  receive: string[]
}
export interface Mark {
  line: number
  utc: string
  frequency: number
  source: string
  density: number
  low: number
  high: number
  radius: number | null
  b: number | null
}
function optional(value: string) {
  const numeric = Number(value)
  return value.trim() !== '' && Number.isFinite(numeric) && numeric !== -9999
    ? numeric
    : null
}
// Header spelling differs between the two deliveries. Both PDS4 labels specify
// these field positions in their Table_Delimited definition.
export function parseDensity(source: string): Mark[] {
  const lines = source.trimEnd().split(/\r?\n/)
  if (!lines[0]?.startsWith('"SCET (UTC)","Marked_Value (Hz)"'))
    throw Error('不识别的密度表结构')
  return lines.slice(1).flatMap((line, index) => {
    if (!line.trim()) return []
    const col = line.split(',')
    if (col.length !== 22) throw Error('密度档案列数不符')
    const [frequency, density, low, high] = [1, 11, 14, 15].map((i) =>
      optional(col[i]),
    )
    if (
      frequency === null ||
      density === null ||
      low === null ||
      high === null ||
      !Number.isFinite(Date.parse(col[0]))
    )
      throw Error('无效的观测记录')
    return [
      {
        line: index + 2,
        utc: col[0],
        frequency,
        source: col[17],
        density,
        low,
        high,
        radius: optional(col[18]),
        b: optional(col[2]),
      },
    ]
  })
}
export const electronDensity = (hz: number) => (hz / 8980) ** 2
export function strongestBin(
  bins: number[],
  power: number[],
  low: number,
  high: number,
) {
  let best = -1
  bins.forEach((f, i) => {
    if (f >= low && f <= high && (best < 0 || power[i] > power[best])) best = i
  })
  if (best < 0) throw Error('所选频段没有数据')
  return best
}
