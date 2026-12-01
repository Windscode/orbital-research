import type { KnowledgeGraphData } from './types'

type Note = KnowledgeGraphData['nodes'][number]
type Domain = KnowledgeGraphData['domains'][number]
export type Edge = KnowledgeGraphData['edges'][number]
export type Relation = 'all' | Edge['type']
export const relationNames = {
  prerequisite: '先修',
  coupling: '耦合',
  validation: '验证',
}
export const relationInk = {
  prerequisite: '#79ddd0',
  coupling: '#94b5f4',
  validation: '#ffa37c',
}
export const domainInk: Record<string, string> = {
  foundations: '#aed6ef',
  orbits: '#71e3d7',
  gnc: '#aaa6f0',
  aero: '#ef9276',
  propulsion: '#e5bd79',
  structures: '#a3c97d',
  systems: '#dc9dba',
  methods: '#9daecb',
}
export type PlotNode = Note & {
  x: number
  y: number
  color: string
  width: number
  height: number
  angle: number
}
type PlotDomain = Domain & {
  x: number
  y: number
  width: number
  height: number
  start: number
  end: number
  angle: number
  count: number
}
export const around = (cx: number, cy: number, r: number, angle: number) => ({
  x: cx + r * Math.cos(angle),
  y: cy + r * Math.sin(angle),
})
export function ringArc(
  cx: number,
  cy: number,
  r: number,
  start: number,
  end: number,
) {
  const a = around(cx, cy, r, start),
    b = around(cx, cy, r, end)
  return `M ${a.x},${a.y} A ${r},${r} 0 ${end - start > Math.PI ? 1 : 0} 1 ${b.x},${b.y}`
}

/** The perimeter reserves a readable, proportional arc per discipline. Each mark is one note. */
export function layoutKnowledgeGraph(
  graph: KnowledgeGraphData,
  domain = 'all',
  compact = false,
  containerWidth = 390,
) {
  const domains = graph.domains.filter(
    (d) => domain === 'all' || d.id === domain,
  )
  const visible = graph.nodes.filter((n) =>
    domains.some((d) => d.id === n.domain),
  )
  const width = compact
    ? Math.max(278, Math.min(510, Math.round(containerWidth)))
    : 680
  const height = compact ? Math.max(294, Math.round(width * 0.94)) : 456,
    cx = width / 2,
    cy = height / 2
  const radius = compact ? Math.min(135, (width - 145) / 2) : 153,
    gap = domains.length === 1 ? 0.1 : 0.065
  const usable = Math.PI * 2 - gap * domains.length
  const nodes: PlotNode[] = [],
    groups: PlotDomain[] = []
  let start = -Math.PI * 0.63
  for (const d of domains) {
    const members = visible.filter((n) => n.domain === d.id)
    const span =
      usable *
      (0.28 / domains.length +
        (0.72 * members.length) / Math.max(1, visible.length))
    const color = domainInk[d.id] || d.color
    const positions = members.map((n, i) => {
      const angle = start + (span * (i + 0.5)) / members.length
      return {
        ...n,
        ...around(cx, cy, radius, angle),
        color,
        angle,
        width: 2,
        height: 2,
      }
    })
    const xs = positions.map((n) => n.x),
      ys = positions.map((n) => n.y)
    const minX = Math.min(cx, ...xs) - 6,
      minY = Math.min(cy, ...ys) - 50
    groups.push({
      ...d,
      color,
      start,
      end: start + span,
      angle: start + span / 2,
      count: members.length,
      x: minX,
      y: minY,
      width: Math.max(cx, ...xs) - minX + 6,
      height: Math.max(cy, ...ys) - minY + 10,
    })
    nodes.push(...positions)
    start += span + gap
  }
  return {
    width,
    height,
    cx,
    cy,
    radius,
    nodes,
    groups,
    focused: domain !== 'all',
  }
}

export function domainConnections(graph: KnowledgeGraphData, filter: Relation) {
  const membership = new Map(graph.nodes.map((n) => [n.id, n.domain]))
  const pairs = new Map<string, { a: string; b: string; edges: Edge[] }>()
  for (const edge of graph.edges) {
    if (filter !== 'all' && edge.type !== filter) continue
    const first = membership.get(edge.from),
      second = membership.get(edge.to)
    if (!first || !second || first === second) continue
    const [a, b] = [first, second].sort(),
      key = a + '/' + b
    const pair = pairs.get(key) || { a, b, edges: [] }
    pair.edges.push(edge)
    pairs.set(key, pair)
  }
  return [...pairs.values()].sort(
    (a, b) => b.edges.length - a.edges.length || a.a.localeCompare(b.a),
  )
}

/** Place labels on parallel margins; the middle stays available for incident relationships. */
export function focusLayout(notes: Note[], width: number, minHeight: number) {
  const half = Math.ceil(notes.length / 2),
    compact = width < 460
  const height = Math.max(minHeight, 2 * 50 + (half - 1) * (compact ? 32 : 38))
  const cx = width / 2,
    cy = height / 2
  const textWidth = Math.max(
    0,
    ...notes.map((n) =>
      [...n.label].reduce(
        (sum, c) => sum + (c.charCodeAt(0) > 255 ? 13 : 8),
        0,
      ),
    ),
  )
  const reachLimit = compact
    ? Math.min(55, Math.max(18, cx - textWidth - 19))
    : 110
  return {
    height,
    nodes: notes.map((n, i) => {
      const left = i < half,
        length = left ? half : notes.length - half
      const row = left ? i : i - half,
        unit = length < 2 ? 0 : (row / (length - 1) - 0.5) * 1.8
      const reach = reachLimit * (1 - 0.4 * unit * unit)
      return {
        ...n,
        x: cx + (left ? -reach : reach),
        y: cy + (unit * (height - 90)) / 2,
        left,
      }
    }),
  }
}

/** Route outside labels on each side independently, leaving space for the second line with the count. */
export function sectorLabels(
  layout: ReturnType<typeof layoutKnowledgeGraph>,
  compact: boolean,
) {
  const { width, height, cx, cy, radius, groups } = layout
  const labels = groups.map((group) => {
    const origin = around(cx, cy, radius + 13, group.angle)
    const right = Math.cos(group.angle) >= 0
    const labelWidth = group.label.length * (compact ? 13 : 14)
    const x = right
      ? Math.min(width - labelWidth - 8, origin.x + (compact ? 12 : 21))
      : Math.max(labelWidth + 8, origin.x - (compact ? 12 : 21))
    return { id: group.id, right, x, y: origin.y, origin }
  })
  for (const right of [true, false]) {
    const side = labels
      .filter((n) => n.right === right)
      .sort((a, b) => a.y - b.y)
    side.forEach((n, i) => {
      n.y = Math.max(i ? side[i - 1].y + 36 : 20, n.y)
    })
    for (let i = side.length - 1; i >= 0; i--) {
      side[i].y = Math.min(
        i === side.length - 1 ? height - 23 : side[i + 1].y - 36,
        side[i].y,
      )
    }
  }
  return new Map(labels.map((n) => [n.id, n]))
}
