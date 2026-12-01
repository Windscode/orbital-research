export type Run = 'a_coarse' | 'a_fine' | 'b_coarse' | 'b_fine'
export type Branch = 'pre_peak' | 'post_peak'
export type SourceId = Run | 'experiment' | 'abaqus'
export type Point = [number, number, number] // source row, displacement mm, force kN
export type Histories = {
  curves: Record<SourceId, Point[]>
  sources: Record<
    Run,
    {
      build: string
      incrementMm: number
      inputSha256: string
      printSha256: string
      zeroRawGripMm: number
    }
  >
  runs: Record<
    Run,
    {
      peak_kN: number
      pre_peak_travel_mm: number
      post_peak_travel_mm: number
      post_seating_grip_work_J: number
    }
  >
  dataFile: string
  archiveSha256: string
}
export type Gauge = {
  direction: string
  a: string
  b: string
  ax: number
  ay: number
  bx: number
  by: number
  length: number
  observed: number | null
  frame: number[]
  faces: Record<Run, [number | null, number | null]>
}
export type Optics = Record<Branch, Gauge[]> & {
  cameraRefKN: number
  workbook: string
  workbookSha256: string
}
export const runs: Run[] = ['a_coarse', 'a_fine', 'b_coarse', 'b_fine']
export const branches: Branch[] = ['pre_peak', 'post_peak']
export const runLabels: Record<Run, string> = {
  a_coarse: '2.23 · 0.125 mm',
  a_fine: '2.23 · 0.100 mm',
  b_coarse: '2.21 · 0.125 mm',
  b_fine: '2.21 · 0.100 mm',
}
export function crossings(rows: Point[], force: number, branch: Branch) {
  const maximum = Math.max(...rows.map((row) => row[2]))
  const peaks = rows.flatMap((row, i) => (row[2] === maximum ? [i] : []))
  const start = branch === 'pre_peak' ? 0 : peaks[peaks.length - 1]
  const end = branch === 'pre_peak' ? peaks[0] : rows.length - 1
  const hits: { lo: number; hi: number; x: number }[] = []
  if (start === undefined || end === undefined || start >= end) return hits
  const ascending = branch === 'pre_peak'
  if (rows[start][2] === force)
    hits.push({ lo: rows[start][0], hi: rows[start][0], x: rows[start][1] })
  for (let i = start; i < end; i++) {
    const a = rows[i],
      b = rows[i + 1]
    const bracket = ascending
      ? a[2] < force && b[2] >= force
      : a[2] > force && b[2] <= force
    if (bracket) {
      const t = (force - a[2]) / (b[2] - a[2])
      hits.push({
        lo: t === 1 ? b[0] : a[0],
        hi: b[0],
        x: a[1] + t * (b[1] - a[1]),
      })
    }
  }
  return hits
}
export function opticalStats(gauges: Gauge[], run: Run, face: 0 | 1) {
  const valid = gauges.filter(
    (g) => g.observed !== null && g.faces[run][face] !== null,
  )
  const squared = valid.reduce(
    (s, g) => s + ((g.faces[run][face]! - g.observed!) * 100) ** 2,
    0,
  )
  return {
    valid: valid.length,
    total: gauges.length,
    rms: valid.length ? Math.sqrt(squared / valid.length) : null,
  }
}
export function bearingSelection(p: URLSearchParams) {
  const requested = p.get('run') as Run
  const load = Number(p.get('load') || 120)
  const index = Number(p.get('gauge') || 74) - 1
  return {
    run: runs.includes(requested) ? requested : ('a_coarse' as Run),
    branch:
      p.get('branch') === 'post_peak'
        ? ('post_peak' as Branch)
        : ('pre_peak' as Branch),
    load: Number.isInteger(load) && load >= 105 && load <= 130 ? load : 120,
    gauge: Number.isInteger(index) && index >= 0 && index < 218 ? index : 73,
    face: p.get('face') === 'plus' ? (1 as const) : (0 as const),
  }
}
