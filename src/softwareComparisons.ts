import type { ToolCard } from './directoryData'

export const comparisons = [
  {
    id: 'jwst',
    title: 'JWST 定轨',
    tools: ['ansys-odtk', 'freeflyer'],
    source: 'https://ntrs.nasa.gov/citations/20220010259',
  },
  {
    id: 'x57',
    title: 'X-57 外形',
    tools: ['openvsp', 'siemens-nx'],
    source: 'https://ntrs.nasa.gov/citations/20210011034',
  },
  {
    id: 'ctx',
    title: 'CTX 制图',
    tools: ['usgs-isis', 'ames-stereo-pipeline', 'gdal'],
    source: 'https://stac.astrogeology.usgs.gov/docs/data/mars/ctxdtms/',
  },
]

export function comparisonFor(ids: string[]) {
  return comparisons.find((c) => ids.length === c.tools.length && c.tools.every((id) => ids.includes(id)))
}

// AAS 22-611, Table 4. Published scalar delta-v in m/s.
export const maneuvers = [
  { name: 'MCC-1a', prelaunch: 20.468, planned: 20.202, dvalos: 19.904, od: 20.046 },
  { name: 'MCC-1b', prelaunch: 2.518, planned: 2.780, dvalos: 2.752, od: 2.763 },
  { name: 'MCC-2', prelaunch: 1.267, planned: 1.468, dvalos: 1.461, od: 1.457 },
  { name: '合计', prelaunch: 24.253, planned: 24.450, dvalos: 24.117, od: 24.266 },
]

// The paper gives three decimal places. Scale in mm/s before normalizing
// the signed deltas to percentages of the available width.
export function maneuverPlot(entry: typeof maneuvers[number]) {
  const values: [string, number][] = [
    ['发射前预测', entry.prelaunch],
    ['机动计划', entry.planned],
    ['多普勒初估', entry.dvalos],
    ['事后定轨', entry.od],
  ]
  const deltas = values.map(([, value]) => Math.round(1000 * (value - entry.planned)))
  const extent = 50 * Math.max(1, Math.ceil(Math.max(...deltas.map(Math.abs)) / 50))
  const rows = values.map(([label, value], index) => {
    const delta = deltas[index]
    const width = Math.abs(delta) / extent * 50
    return { label, value, diff: delta / 1000, width, left: delta < 0 ? 50 - width : 50 }
  })
  return { rows, extent: extent / 1000 }
}

// NASA/TM–20210011034, §§2.7.1–3. Grouped by subsection and flap angle.
// These are the initial grids in millions, before leading-edge refinement.
export const x57Meshes = [
  { name: '巡航', angle: 0, cells: 165, faces: 1.2 },
  { name: '起飞', angle: 10, cells: 176, faces: 1.4 },
  { name: '着陆', angle: 30, cells: 174, faces: 1.3 },
]

// USGS CTX DTM usability example. A 3 m net elevation discrepancy on flat ground.
export function apparentSlope(baselineMetres: number) {
  return Math.atan(3 / baselineMetres) * 180 / Math.PI
}

export const comparisonRows: { name: string; value: (r: ToolCard) => string }[] = [
  { name: '工程阶段', value: (r) => r.workflow?.join(' / ') || r.category },
  { name: '输入', value: (r) => r.inputs || '参见原始文档' },
  { name: '输出', value: (r) => r.outputs || '参见原始文档' },
  { name: '适用边界', value: (r) => r.limitations || '参见原始文档' },
  { name: '许可', value: (r) => r.license },
  { name: '语言与接口', value: (r) => r.language },
]

export function comparisonCsv(resources: ToolCard[]) {
  const rows = [
    ['选型依据', ...resources.map((r) => r.title)],
    ...comparisonRows.map((row) => [row.name, ...resources.map(row.value)]),
    ['官方文档', ...resources.map((r) => r.docsUrl)],
    ['核查日期', ...resources.map((r) => r.verifiedOn)],
    ['工程记录与参考资料', ...resources.map((r) => (r.usageEvidence ?? [])
      .map((e) => [e.evidenceType, e.organization, e.context, e.sourceUrl].join(' · ')).join('\n'))],
  ]
  const quote = (value: string) => '"' + value.replace(/^([=+@\-\t\r])/u, "'$1").replace(/"/g, '""') + '"'
  return '\uFEFF' + rows.map((row) => row.map(quote).join(',')).join('\r\n') + '\r\n'
}
