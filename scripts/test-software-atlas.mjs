import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadTypeScript } from './load-typescript.mjs'

const file = (path) => readFileSync(new URL('../' + path, import.meta.url))
const base = 'public/data/tool-atlas/'
assert.match(file(base + 'optical-ring.geo').toString(), /Mesh.Algorithm3D = 1/)
const native = file(base + 'optical-ring.msh')
  .toString()
  .trim()
  .split(/\r?\n/)
assert.equal(native[1], '4.1 0 8')
const nums = (line) => line.trim().split(/\s+/).map(Number)
let cursor = native.indexOf('$Nodes') + 1
const [nodeBlocks, nodes] = nums(native[cursor++])
const nativeIds = new Map()
for (let i = 0; i < nodeBlocks; i++) {
  const [, , parametric, size] = nums(native[cursor++])
  assert.equal(parametric, 0)
  const ids = native.slice(cursor, cursor + size).map(Number)
  cursor += size
  for (const id of ids) {
    const coord = nums(native[cursor++])
    nativeIds.set(coord.map(Math.fround).join(','), id)
  }
}
assert.equal(nativeIds.size, nodes)
const key = (ids) => ids.toSorted((a, b) => a - b).join('/')
const nativeFaces = new Set(),
  nativeCells = new Set()
cursor = native.indexOf('$Elements') + 1
const [elementBlocks] = nums(native[cursor++])
for (let i = 0; i < elementBlocks; i++) {
  const [, , type, size] = nums(native[cursor++])
  for (let j = 0; j < size; j++) {
    const line = nums(native[cursor++])
    if (type === 2) nativeFaces.add(key(line.slice(1)))
    else if (type === 4) nativeCells.add(key(line.slice(1)))
  }
}
const bytes = file(base + 'optical-ring.mesh')
const { readOpticalMesh } = loadTypeScript('src/softwareMesh.ts')
const mesh = readOpticalMesh(Uint8Array.from(bytes).buffer)
assert.equal(mesh.nodeCount, nodes)
assert.equal(mesh.cellCount, nativeCells.size)
assert.equal(mesh.triangleCount, nativeFaces.size)
const coords = [],
  ids = []
for (let i = 0; i < nodes; i++) {
  const point = [0, 1, 2].map((axis) =>
    bytes.readFloatLE(16 + i * 12 + axis * 4),
  )
  const id = nativeIds.get(point.join(','))
  assert.ok(id)
  ids.push(id)
  coords.push(point)
}
let offset = 16 + nodes * 12
for (let i = 0; i < mesh.cellCount; i++) {
  const nodeIds = [0, 1, 2, 3].map((j) => bytes.readUInt16LE(offset + 2 * j))
  offset += 8
  assert.ok(nativeCells.delete(key(nodeIds.map((j) => ids[j]))))
  const [p0, ...v] = nodeIds.map((i) => coords[i])
  const [a, b, c] = v.map((p) => p.map((q, j) => q - p0[j]))
  const volume =
    (a[0] * (b[1] * c[2] - b[2] * c[1]) +
      a[1] * (b[2] * c[0] - b[0] * c[2]) +
      a[2] * (b[0] * c[1] - b[1] * c[0])) /
    6
  assert.ok(volume > 0.0001, 'nonpositive tetrahedron')
}
for (let i = 0; i < mesh.triangleCount; i++) {
  const nodeIds = [0, 1, 2].map((j) => bytes.readUInt16LE(offset + 2 * j))
  offset += 6
  assert.ok(nativeFaces.delete(key(nodeIds.map((j) => ids[j]))))
}
assert.equal(nativeCells.size + nativeFaces.size, 0)
const sections = mesh.section.filter((face) => face.section)
assert.ok(
  sections.length > 0 &&
    sections.every(
      (f) => f.points.length >= 3 && f.points.every((p) => p[1] === 1),
    ),
)
assert.ok(mesh.section.every((f) => f.points.every((p) => p[1] <= 1)))
const library = JSON.parse(file('research/library.json'))
const { matrixDomains, matrixAccess, countSoftwareMatrix } = loadTypeScript(
  'src/softwareMatrixData.ts',
)
const { resourceAccess } = loadTypeScript('src/resourceAccess.ts')
for (const selection of [
  library,
  ...JSON.parse(file('research/tool-tasks-v16.json')).map((t) =>
    library.filter((r) => t.tools.includes(r.id)),
  ),
]) {
  const rows = countSoftwareMatrix(selection)
  assert.equal(
    rows.flat().reduce((a, b) => a + b, 0),
    selection.length,
  )
  for (const [i, row] of rows.entries())
    for (const [j, count] of row.entries()) {
      assert.equal(
        count,
        selection.filter(
          (r) =>
            r.category === matrixDomains[i] &&
            resourceAccess(r) === matrixAccess[j],
        ).length,
      )
    }
}
const marks = JSON.parse(file('research/software-marks.json'))
assert.equal(marks.length, new Set(marks.map((m) => m.id)).size)
for (const record of marks) {
  assert.ok(library.some((r) => r.id === record.id) && record.owner.length > 1)
  assert.ok(
    record.page.startsWith('https://') &&
      record.original.startsWith('https://'),
  )
  assert.match(record.sourceSha256, /^[a-f0-9]{64}$/)
  const webp = file('public/images/software-marks/' + record.id + '.webp')
  assert.equal(webp.toString('ascii', 0, 4), 'RIFF')
  assert.equal(webp.toString('ascii', 8, 12), 'WEBP')
  assert.equal(webp.readUInt32LE(4) + 8, webp.length)
}
console.log(
  `Software atlas: ${nodes} native nodes, ${mesh.cellCount} positive tetrahedra, ${mesh.triangleCount} boundary triangles, ${sections.length} clipped cells, ${marks.length} official identities and all matrix counts verified.`,
)
