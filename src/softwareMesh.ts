type Vec3 = [number, number, number]
type Face = { points: Vec3[]; normal: Vec3; section: boolean }
export type OpticalMesh = {
  surface: Face[]
  section: Face[]
  nodeCount: number
  cellCount: number
  triangleCount: number
}
const sectionY = 1

function normal(points: Vec3[]): Vec3 {
  const [a, b, c] = points
  const u = b.map((v, i) => v - a[i]),
    v = c.map((x, i) => x - a[i])
  const n: Vec3 = [
    u[1] * v[2] - u[2] * v[1],
    u[2] * v[0] - u[0] * v[2],
    u[0] * v[1] - u[1] * v[0],
  ]
  const len = Math.hypot(...n) || 1
  return [n[0] / len, n[1] / len, n[2] / len]
}
function planePoint(a: Vec3, b: Vec3): Vec3 {
  const t = (sectionY - a[1]) / (b[1] - a[1])
  return [a[0] + t * (b[0] - a[0]), sectionY, a[2] + t * (b[2] - a[2])]
}
function clipSurface(points: Vec3[]) {
  const kept: Vec3[] = []
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length]
    if (a[1] <= sectionY) kept.push(a)
    if (a[1] < sectionY !== b[1] < sectionY) kept.push(planePoint(a, b))
  })
  return kept
}
const cellEdges = [
  [0, 1],
  [0, 2],
  [0, 3],
  [1, 2],
  [1, 3],
  [2, 3],
]
export function readOpticalMesh(buffer: ArrayBuffer): OpticalMesh {
  const header = new DataView(buffer)
  if (buffer.byteLength < 16 || header.getUint32(0) !== 0x524e4731)
    throw new Error('网格文件头不匹配')
  const nodeCount = header.getUint32(4, true),
    cellCount = header.getUint32(8, true),
    triangleCount = header.getUint32(12, true)
  const cellsAt = 16 + nodeCount * 12,
    trianglesAt = cellsAt + cellCount * 8
  if (trianglesAt + triangleCount * 6 !== buffer.byteLength)
    throw new Error('网格数据不完整')
  const vertices = Array.from(
    { length: nodeCount },
    (_, i): Vec3 =>
      [0, 1, 2].map((axis) =>
        header.getFloat32(16 + i * 12 + axis * 4, true),
      ) as Vec3,
  )
  const surface: Face[] = [],
    section: Face[] = []
  for (let i = 0; i < triangleCount; i++) {
    const points = [0, 1, 2].map(
      (j) => vertices[header.getUint16(trianglesAt + i * 6 + j * 2, true)],
    )
    const n = normal(points)
    surface.push({ points, normal: n, section: false })
    const kept = clipSurface(points)
    if (kept.length >= 3)
      section.push({ points: kept, normal: n, section: false })
  }
  for (let i = 0; i < cellCount; i++) {
    const v = [0, 1, 2, 3].map(
      (j) => vertices[header.getUint16(cellsAt + i * 8 + j * 2, true)],
    )
    const points = cellEdges
      .filter(([a, b]) => v[a][1] < sectionY !== v[b][1] < sectionY)
      .map(([a, b]) => planePoint(v[a], v[b]))
    if (points.length < 3) continue
    const x = points.reduce((s, p) => s + p[0], 0) / points.length,
      z = points.reduce((s, p) => s + p[2], 0) / points.length
    points.sort(
      (a, b) => Math.atan2(a[2] - z, a[0] - x) - Math.atan2(b[2] - z, b[0] - x),
    )
    section.push({ points, normal: [0, 1, 0], section: true })
  }
  return { surface, section, nodeCount, cellCount, triangleCount }
}
const faceStyles = Array.from(
  { length: 64 },
  (_, i) =>
    `rgb(${56 + i * 2} ${113 + Math.round(i * 1.9)} ${124 + Math.round(i * 1.7)})`,
)
export function drawOpticalMesh(
  canvas: HTMLCanvasElement,
  mesh: OpticalMesh,
  cut: boolean,
  yaw: number,
  pitch: number,
) {
  const rect = canvas.getBoundingClientRect(),
    dpr = Math.min(2, window.devicePixelRatio || 1)
  if (!rect.width || !rect.height) return
  const w = Math.round(rect.width * dpr),
    h = Math.round(rect.height * dpr)
  if (w !== canvas.width || h !== canvas.height) {
    canvas.width = w
    canvas.height = h
  }
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, rect.width, rect.height)
  const sy = Math.sin(yaw),
    cy = Math.cos(yaw),
    sp = Math.sin(pitch),
    cp = Math.cos(pitch)
  const scale = Math.min(rect.width / 132, rect.height / 97)
  const project = ([x, y, z]: Vec3) => {
    const f = x * sy + y * cy
    return [
      rect.width / 2 + (x * cy - y * sy) * scale,
      rect.height * 0.5 + (f * sp - (z - 13) * cp) * scale,
      f * cp + (z - 13) * sp,
    ]
  }
  const faces = (cut ? mesh.section : mesh.surface)
    .map((face) => {
      const points = face.points.map(project)
      const depth = points.reduce((sum, p) => sum + p[2], 0) / points.length
      return { face, points, depth }
    })
    .sort((a, b) => a.depth - b.depth)
  ctx.lineJoin = 'round'
  for (const { face, points } of faces) {
    const [nx, ny, nz] = face.normal
    const light = Math.max(
      0,
      Math.min(1, 0.5 + 0.5 * (nx * -0.45 + ny * 0.28 + nz * 0.8)),
    )
    ctx.fillStyle = face.section
      ? '#ff965e'
      : faceStyles[Math.round(63 * light)]
    ctx.strokeStyle = face.section ? '#975733' : 'rgba(14,56,68,.64)'
    ctx.lineWidth = face.section ? 0.58 : 0.55
    ctx.beginPath()
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }
}
