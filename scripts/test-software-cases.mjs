import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'

const root = new URL('../', import.meta.url)
const read = (path) => readFile(new URL(path, root))
const json = async (path) => JSON.parse(await read(path))
const folder = 'public/data/software-cases/'
const [notes, resources, results] = await Promise.all([
  json('research/software-field-notes-v24.json'),
  json('research/library.json'),
  json(folder + 'results.json'),
])
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
const resourceIds = new Set(resources.map(({ id }) => id))
assert.equal(new Set(notes.map(({ id }) => id)).size, notes.length)
for (const note of notes) {
  assert.ok(resourceIds.has(note.id), note.id)
  for (const key of ['caseTitle', 'family', 'question', 'input', 'operation', 'output', 'check', 'limit', 'status'])
    assert.ok(note[key]?.trim(), `${note.id}.${key}`)
  assert.ok(note.sources.length >= 2, note.id)
  for (const source of note.sources) {
    assert.equal(new URL(source.url).protocol, 'https:')
    assert.ok(source.label.trim())
  }
  for (const file of note.files ?? []) {
    assert.ok(file.path.startsWith('data/') && !file.path.includes('..'), file.path)
    assert.ok((await read('public/' + file.path)).length)
  }
}
for (const [file, digest] of Object.entries(results.sha256))
  assert.equal(hash(await read(folder + file)), digest, file)

const deck = (await read(folder + results.panel.file)).toString().split(/\r?\n/).map((row) => row.split(','))
const quad = deck.find(([card]) => card === 'CQUAD4')
const shell = deck.find(([card, id]) => card === 'PSHELL' && id === quad[2])
const material = deck.find(([card, id]) => card === 'MAT1' && id === shell[2])
const corners = quad.slice(3).map((id) =>
  deck.find(([card, node]) => card === 'GRID' && node === id).slice(3).map(Number),
)
const length = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]))
const area = length(corners[0], corners[1]) * length(corners[1], corners[2])
assert.equal(Number(shell[3]), results.panel.cases[0].thicknessM)
for (const panel of results.panel.cases) {
  assert.equal(panel.densityKgM3, Number(material[5]))
  assert.ok(Math.abs(panel.massKg - area * panel.thicknessM * panel.densityKgM3) < 1e-12)
  for (let axis = 0; axis < 3; axis++) {
    const mean = corners.reduce((sum, p) => sum + p[axis], 0) / 4
    assert.ok(Math.abs(panel.centroidM[axis] - mean) < 1e-13)
  }
}
const csv = (await read(folder + results.orbits.file)).toString().trim().split(/\r?\n/)
assert.equal(csv.shift(), 'steps_per_2pi,periods_of_2pi,heliocentric_position_error,relative_energy_error')
const comparisons = csv.map((line) => line.split(',').map(Number))
const { stepsPer2Pi, epochs } = results.orbits
assert.equal(comparisons.length, stepsPer2Pi.length * epochs.length)
for (const epoch of epochs) {
  const errors = stepsPer2Pi.map((steps) => {
    const rows = comparisons.filter(([s, time]) => s === steps && time === epoch)
    assert.equal(rows.length, 1)
    assert.ok(rows[0][2] > 0 && rows[0][3] > 0)
    return rows[0][2]
  })
  assert.ok(errors[2] < errors[1] && errors[1] < errors[0])
}

const pos = (await read(folder + results.receiver.file)).toString()
const rows = pos.trim().split(/\r?\n/).filter((line) => !line.startsWith('%'))
assert.equal(rows.length, results.receiver.solutionCount)
assert.match(pos, /Q=1:fix,2:float,3:sbas,4:dgps,5:single/)
const counts = {}
for (const line of rows) {
  const parts = line.trim().split(/\s+/)
  assert.equal(parts[5], '5')
  counts[parts[6]] = (counts[parts[6]] ?? 0) + 1
}
assert.deepEqual(counts, results.receiver.satellitesUsed)
const vtk = gunzipSync(await read(folder + results.su2.fieldFile))
assert.equal(hash(vtk), results.su2.rawSha256)
const vtkHeader = vtk.subarray(0, 6000).toString('latin1')
assert.match(vtkHeader, /NumberOfPoints="5233"/)
assert.match(vtkHeader, /NumberOfCells="10216"/)
assert.match(vtkHeader, /Name="Mach"/)
const history = (await read(folder + results.su2.historyFile)).toString().trim().split(/\r?\n/)
assert.equal(history.length, results.su2.lastIteration + 2)
const last = history.at(-1).split(',').map(Number)
assert.equal(last[2], results.su2.lastIteration)
assert.equal(last[3], results.su2.log10DensityResidual)
console.log(`Software field notes: ${notes.length} linked cases, native BDF mass and centroid, ${comparisons.length} integrations, ${rows.length} GNSS solutions, and the original SU2 field and residuals verified.`)
