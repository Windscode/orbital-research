import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadTypeScript } from './load-typescript.mjs'

const read = (name) => JSON.parse(readFileSync(new URL('../research/' + name + '.json', import.meta.url)))
const resources = read('library')
const tasks = read('tool-tasks-v16')
const examples = read('software-field-notes-v24')
const { directoryDefaults, toolDirectoryHash, readToolRoute } = loadTypeScript('src/toolDirectoryRoute.ts')
const { matrixAccess, matrixDomains, countSoftwareMatrix } = loadTypeScript('src/softwareMatrixData.ts')
const { resourceAccess, accessLabels } = loadTypeScript('src/resourceAccess.ts')
const { softwareIndex, selectSoftware } = loadTypeScript('src/softwareSelection.ts')
const { comparisons, comparisonFor, maneuvers, x57Meshes, apparentSlope, maneuverPlot, comparisonCsv } =
  loadTypeScript('src/softwareComparisons.ts')

const application = (e) => ['官方案例', '官方任务资料', '机构公开应用记录'].includes(e.evidenceType)
const index = softwareIndex(resources, application)
const resourceIds = resources.map((r) => r.id)
const taskIds = tasks.map((t) => t.id)
const ids = (entries) => entries.map((entry) => entry.id)
const exampleIds = new Set(ids(examples))
const base = selectSoftware(index, directoryDefaults)
assert.deepEqual(base.results, resources)
assert.equal(base.examples, examples.length)
assert.equal(base.applications, resources.filter((r) => r.usageEvidence.some(application)).length)

// Every non-zero matrix cell should predict the list after a click. Each
// one-dimensional count ignores its own current selection and keeps the others.
let checked = 0
for (const task of [null, ...tasks]) {
  for (const depth of ['全部内容', '有工程实例', '含操作步骤', '资源索引']) {
    for (const applications of [false, true]) {
      const filters = { ...directoryDefaults, depth, applications }
      const selected = selectSoftware(index, filters, task?.tools)
      const cells = countSoftwareMatrix(selected.matrix)
      assert.equal(selected.taskCount, task?.tools.length ?? resources.length)
      assert.equal(cells.flat().reduce((a, b) => a + b, 0), selected.results.length)
      for (const [i, category] of matrixDomains.entries()) {
        for (const [j, accessKey] of matrixAccess.entries()) {
          const access = accessLabels[accessKey]
          const subset = selectSoftware(index, { ...filters, category, access }, task?.tools)
          const scoped = resources.filter((r) =>
            r.category === category && resourceAccess(r) === accessKey && (!task || task.tools.includes(r.id)))
          const isExample = (r) => exampleIds.has(r.id)
          const hasApplication = (r) => r.usageEvidence.some(application)
          const depthOK = (r) => depth === '全部内容' ||
            (depth === '有工程实例' ? isExample(r) : Boolean(r.starterWorkflow?.length) === (depth === '含操作步骤'))
          const evidenceOK = (r) => !applications || hasApplication(r)
          assert.equal(cells[i][j], subset.results.length)
          assert.deepEqual(subset.matrix, selected.matrix)
          assert.deepEqual(subset.spectrum, selected.matrix.filter((r) => resourceAccess(r) === accessKey))
          assert.deepEqual(subset.results, scoped.filter(depthOK).filter(evidenceOK))
          assert.equal(subset.examples, scoped.filter(evidenceOK).filter(isExample).length)
          assert.equal(subset.applications, scoped.filter(depthOK).filter(hasApplication).length)
          checked++
        }
      }
    }
  }
}

const search = (query) => selectSoftware(index, { ...directoryDefaults, query })
for (const note of examples) {
  for (const file of note.files ?? []) {
    assert.ok(ids(search(file.path.split('/').at(-1)).results).includes(note.id), file.path)
  }
}
for (const [query, expected] of [
  ['instrument-panel.bdf', ['pynastran']],
  ['su2-flow.vtu.gz', ['su2', 'llnl-visit']],
  ['W1866600688_1.IMG', ['jpl-vicar']],
  ['Ｍ６７', ['gaia-archive', 'cds-aladin', 'stilts']],
  ['OpenVSP X-57', ['openvsp', 'siemens-nx']],
  ['MRO GDAL CTX', ['gdal']],
]) {
  const subset = search(query)
  assert.deepEqual(ids(subset.results).sort(), expected.sort())
  assert.deepEqual(subset.matrix, subset.results)
  assert.equal(subset.examples, expected.filter((id) => exampleIds.has(id)).length)
}
assert.deepEqual(search('no-such-mission-data-2026').results, [])

for (const group of comparisons) {
  const records = group.tools.map((id) => resources.find((r) => r.id === id))
  assert.equal(comparisonFor(group.tools.toReversed()), group)
  assert.equal(comparisonFor(group.tools.slice(1)), undefined)
  const filters = { ...directoryDefaults, query: '观测 MRO', applications: true }
  const hash = toolDirectoryHash('#/resources?task=od', filters, group.tools, true)
  assert.deepEqual(readToolRoute(hash, taskIds, resourceIds), {
    task: 'od', compare: group.tools, showCompare: true, filters,
  })
  const csv = comparisonCsv(records)
  assert.ok(csv.startsWith('\uFEFF"选型依据"'))
  assert.ok(csv.endsWith('\r\n'))
  assert.ok(csv.includes(group.source))
  for (const record of records) {
    assert.ok(record.usageEvidence.some((e) => application(e) && e.sourceUrl === group.source), record.id)
    assert.ok(csv.includes(record.docsUrl))
    assert.ok(csv.includes(record.title))
  }
}
const specialCell = comparisonCsv([{ ...resources[0], title: '=x,"value"' }])
assert.ok(specialCell.includes("\"'=x,\"\"value\"\"\""))

// AAS 22-611 table 4. Preserve the published total, bound every plotted
// bar symmetrically and cover the -0.333 m/s case that exceeds ±0.300.
for (const key of ['prelaunch', 'planned', 'dvalos', 'od']) {
  assert.equal(maneuvers.slice(0, 3).reduce((sum, m) => sum + m[key], 0).toFixed(3), maneuvers[3][key].toFixed(3))
}
for (const m of maneuvers) {
  const { rows, extent } = maneuverPlot(m)
  for (const { value, diff, width, left } of rows) {
    assert.equal(diff.toFixed(3), (value - m.planned).toFixed(3))
    assert.ok(Math.abs(diff) <= extent)
    assert.ok(width >= 0 && width <= 50 && left >= 0 && left + width <= 100)
    assert.equal(diff < 0 ? left + width : left, 50)
  }
}
assert.equal(maneuverPlot(maneuvers[3]).rows[2].diff, -0.333)
assert.equal(maneuverPlot(maneuvers[3]).extent, 0.350)
assert.deepEqual(x57Meshes.map((m) => [m.angle, m.cells, m.faces]), [[0, 165, 1.2], [10, 176, 1.4], [30, 174, 1.3]])
assert.equal(apparentSlope(20).toFixed(2), '8.53')
assert.equal(apparentSlope(200).toFixed(2), '0.86')
for (let m = 40; m <= 200; m += 20) assert.ok(apparentSlope(m) < apparentSlope(m - 20))

console.log('PASS: ' + resources.length + ' tools, ' + examples.length + ' examples, ' + base.applications +
  ' tools with public applications, ' + checked + ' filter combinations, all case files and three sourced comparison plates.')
