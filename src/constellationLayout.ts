import type { KnowledgeGraphData } from './types'

type Graph = KnowledgeGraphData
export type Star = Graph['nodes'][number] & {
  x: number
  y: number
  degree: number
  main: boolean
}
export type Sector = Graph['domains'][number] & {
  x: number
  y: number
  rx: number
  ry: number
  count: number
}
export type Camera = { x: number; y: number; zoom: number }
export const overview: Camera = { x: 0.5, y: 0.5, zoom: 1 }

// Axes are local to this diagram. Related disciplines occupy adjacent regions.
// Both projections keep the same neighbourhoods as the reader changes focus.
const regions: Record<string, [number, number, number, number, string]> = {
  foundations: [0.16, 0.235, 0.245, 0.125, 'frames-and-time'],
  orbits: [0.487, 0.16, 0.7, 0.18, 'orbit-determination'],
  gnc: [0.8, 0.24, 0.78, 0.42, 'attitude-control'],
  aero: [0.856, 0.6, 0.78, 0.64, 'cfd-verification'],
  propulsion: [0.675, 0.8, 0.66, 0.86, 'electric-propulsion'],
  structures: [0.38, 0.79, 0.23, 0.89, 'thermal-control'],
  systems: [0.145, 0.59, 0.23, 0.665, 'ground-operations'],
  methods: [0.496, 0.49, 0.29, 0.4, 'verification-uncertainty'],
}
export function constellationLayout(
  graph: Graph,
  width: number,
  height: number,
) {
  const narrow = width < 620
  const occupied = graph.domains.flatMap((d) => {
    const known = regions[d.id]
    return known
      ? [
          {
            x: known[narrow ? 2 : 0] * width,
            y: known[narrow ? 3 : 1] * height,
          },
        ]
      : []
  })
  function nextRegion() {
    let best = { x: width / 2, y: height / 2 },
      distance = -1
    for (let row = 0; row < 5; row++)
      for (let col = 0; col < 6; col++) {
        const candidate = {
          x: width * (0.14 + col * 0.14),
          y: height * (0.16 + row * 0.17),
        }
        const clearance = Math.min(
          ...occupied.map((p) =>
            Math.hypot(candidate.x - p.x, candidate.y - p.y),
          ),
        )
        if (clearance > distance) {
          best = candidate
          distance = clearance
        }
      }
    occupied.push(best)
    return best
  }
  const degree = new Map<string, number>()
  for (const edge of graph.edges) {
    for (const id of [edge.from, edge.to])
      degree.set(id, (degree.get(id) || 0) + 1)
  }
  const stars: Star[] = []
  const sectors: Sector[] = []
  for (const [index, domain] of graph.domains.entries()) {
    const region = regions[domain.id]
    const { x, y } = region
      ? {
          x: region[narrow ? 2 : 0] * width,
          y: region[narrow ? 3 : 1] * height,
        }
      : nextRegion()
    const members = graph.nodes.filter((n) => n.domain === domain.id)
    const rx =
      width *
      (narrow ? 0.135 : 0.103) *
      Math.min(1.3, 0.64 + Math.sqrt(members.length) / 6)
    const ry =
      height *
      (narrow ? 0.067 : 0.097) *
      Math.min(1.35, 0.7 + Math.sqrt(members.length) / 6)
    sectors.push({ ...domain, x, y, rx, ry, count: members.length })
    const primary = members.find((n) => n.id === region?.[4]) || members[0]
    const others = members.filter((n) => n !== primary)
    for (const [i, node] of [primary, ...others].entries()) {
      if (!node) continue
      const angle = i * Math.PI * (3 - Math.sqrt(5)) + index * 0.83
      const r =
        i === 0 ? 0 : 0.39 + 0.65 * Math.sqrt(i / Math.max(1, others.length))
      stars.push({
        ...node,
        x: x + Math.cos(angle) * rx * r,
        y: y + Math.sin(angle) * ry * r,
        degree: degree.get(node.id) || 0,
        main: i === 0,
      })
    }
  }
  return { stars, sectors, byId: new Map(stars.map((n) => [n.id, n])) }
}
export function project(
  p: { x: number; y: number },
  camera: Camera,
  w: number,
  h: number,
) {
  return {
    x: (p.x - camera.x * w) * camera.zoom + w / 2,
    y: (p.y - camera.y * h) * camera.zoom + h / 2,
  }
}
export function limitCamera(c: Camera): Camera {
  const z = Math.max(0.8, Math.min(4.5, c.zoom))
  const guard = Math.min(0.46, 0.36 / z)
  return {
    zoom: z,
    x: Math.min(1.06 - guard, Math.max(guard - 0.06, c.x)),
    y: Math.min(1.06 - guard, Math.max(guard - 0.06, c.y)),
  }
}
// Invert project() on the padded rectangle and intersect its interval of valid
// centres with the pan limits. Clamping a camera *after* fitting its bounding
// box would silently crop a neighbour near the rim. No change to the data layout.
type Point = { x: number; y: number }
export function fitCamera(
  points: Point[],
  w: number,
  h: number,
  aim?: Point,
  maxZoom = 2.2,
): Camera {
  if (!points.length || w <= 0 || h <= 0) return overview
  const x = points.map((p) => p.x / w),
    y = points.map((p) => p.y / h)
  const xl = Math.min(...x),
    xr = Math.max(...x),
    yt = Math.min(...y),
    yb = Math.max(...y)
  const pad = Math.min(26, w * 0.075, h * 0.075)
  const px = aim ? aim.x / w : (xl + xr) / 2,
    py = aim ? aim.y / h : (yt + yb) / 2
  function tryZoom(zoom: number) {
    const edge = limitCamera({ x: 0, y: 0, zoom }).x
    const dx = (0.5 - pad / w) / zoom,
      dy = (0.5 - pad / h) / zoom
    const left = Math.max(edge, xr - dx),
      right = Math.min(1 - edge, xl + dx)
    const top = Math.max(edge, yb - dy),
      bottom = Math.min(1 - edge, yt + dy)
    if (left > right || top > bottom) return undefined
    return {
      x: Math.max(left, Math.min(right, px)),
      y: Math.max(top, Math.min(bottom, py)),
      zoom,
    }
  }
  let lo = 0.8,
    hi = Math.min(4.5, Math.max(lo, maxZoom))
  const ideal = tryZoom(hi)
  if (ideal) return ideal
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2
    if (tryZoom(mid)) lo = mid
    else hi = mid
  }
  return tryZoom(lo) || overview
}
export function zoomAt(c: Camera, zoom: number, u = 0.5, v = 0.5): Camera {
  const z = limitCamera({ ...c, zoom }).zoom
  return limitCamera({
    zoom: z,
    x: c.x + (u - 0.5) * (1 / c.zoom - 1 / z),
    y: c.y + (v - 0.5) * (1 / c.zoom - 1 / z),
  })
}
type Rect = { x: number; y: number; w: number; h: number }
export type ChartLabel = Rect & {
  id: string
  text: string
  kind: 'sector' | 'star'
  color: string
}
export function mapLabels(
  candidates: Omit<ChartLabel, 'w' | 'h'>[],
  w: number,
  h: number,
  keepClear: Point[] = [],
) {
  const labels: ChartLabel[] = []
  const hits = (a: Rect, b: Rect) =>
    a.x < b.x + b.w + 3 &&
    a.x + a.w + 3 > b.x &&
    a.y < b.y + b.h + 2 &&
    a.y + a.h + 2 > b.y
  const symbols = keepClear.map((p) => ({
    x: p.x - 5,
    y: p.y - 5,
    w: 10,
    h: 10,
  }))
  for (const c of candidates) {
    const title = c.kind === 'sector'
    const size = title ? (w < 620 ? 15 : 19) : w < 620 ? 12 : 13
    const lw =
      [...c.text].reduce(
        (n, ch) => n + (ch.charCodeAt(0) < 128 ? size * 0.64 : size),
        0,
      ) + 2
    const lh = size + 5
    const offsets = title
      ? [
          [-lw / 2, -lh],
          [-lw / 2, 2],
          [8, -lh],
          [-lw - 8, -lh],
        ]
      : [
          [10, -lh / 2],
          [9, -lh - 5],
          [-lw - 9, -lh / 2],
          [-lw / 2, 9],
          [-lw / 2, -lh - 8],
          [-lw - 9, -lh - 5],
          [9, 6],
          [-lw - 9, 6],
        ]
    for (const [dx, dy] of offsets) {
      const box = { x: c.x + dx, y: c.y + dy, w: lw, h: lh }
      if (
        box.x < 5 ||
        box.x + lw > w - 5 ||
        box.y < 3 ||
        box.y + lh > h - 3 ||
        symbols.some((s) => hits(s, box)) ||
        labels.some((l) => hits(l, box))
      )
        continue
      labels.push({ ...c, ...box })
      break
    }
  }
  return labels
}
