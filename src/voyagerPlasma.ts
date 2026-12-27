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

// The plot and the capture selector share a fixed 18 Hz grid. Validate the
// derived file before rendering, including the scale required by the log plot.
export function readSpectrum(value: unknown): Spectrum {
  const s = value as Spectrum
  const validPower = (row: number[]) => Array.isArray(row) && row.length === 81 &&
    row.every(x => Number.isFinite(x) && x >= 0) && row.some(x => x > 0)
  const validTimes = (dates: string[]) => Array.isArray(dates) && dates.length === 155 &&
    dates.every(t => typeof t === 'string' && t.endsWith('Z') && Number.isFinite(Date.parse(t)))
  if (!s || !Array.isArray(s.bins) || s.bins.length !== 81 ||
      s.bins.some((f, i) => f !== 1800 + 18 * i) || !validPower(s.average) ||
      !Array.isArray(s.power) || s.power.length !== 155 || !s.power.every(validPower) ||
      !validTimes(s.epochs) || !validTimes(s.receive) || s.epochs.some((t, i) =>
        Date.parse(t) > Date.parse(s.receive[i]) || (i > 0 && Date.parse(t) <= Date.parse(s.epochs[i - 1]))))
    throw Error('PWS 频谱、采样时刻或接收记录缺失或不匹配')
  return s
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
  const marks = lines.slice(1).flatMap((line, index) => {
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
      frequency <= 0 || low < 0 || low > density || density > high ||
      !['epo', 'qtn'].includes(col[17]) ||
      !Number.isFinite(Date.parse(col[0])) || new Date(col[0]).toISOString() !== col[0]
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
  if (!marks.length) throw Error('密度档案缺少观测记录')
  return marks
}

/** Preserve duplicate epochs and the published row order. The workbench links
 * to one particular day on each spacecraft and offers both V1 data sources. */
export const catalogDates = ['2013-04-09', '2020-06-26'] as const
export function readCatalog(text: string, craft: number) {
  const marks = parseDensity(text)
  if (marks.length !== [755, 5][craft] || !marks.some(m => m.utc.startsWith(catalogDates[craft])) ||
      !marks.some(m => m.source === 'epo') || (craft === 0 && !marks.some(m => m.source === 'qtn')))
    throw Error('PWS 密度档案与指定航天器或观测日不符')
  return marks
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
