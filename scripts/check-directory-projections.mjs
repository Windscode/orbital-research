import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { posix } from 'node:path'
import { loadTypeScript } from './load-typescript.mjs'

const read = name => JSON.parse(readFileSync(new URL('../research/' + name, import.meta.url), 'utf8'))
const src = name => loadTypeScript('src/' + name + '.ts')
const { readingOrder } = src('readingOrder')
const { compareMedia } = src('mediaOrder')
const { softwareIndex } = src('softwareSelection')
const { directoryIndex, selectSoftware } = src('directorySelection')
const { comparisonCsv } = src('softwareComparisons')
const { directoryDefaults } = src('toolDirectoryRoute')
const { rankResearchSearch, searchExcerpt } = src('researchSearch')
const ids = rows => rows.map(row => row.id)
const moduleUrl = code => 'data:text/javascript;base64,' + Buffer.from(code).toString('base64')

async function checkPages(kind, expected, output) {
  const key = '\0virtual:orbital-' + kind + '-pages'
  const manifest = output.find(item => item.facadeModuleId === key)
  assert(manifest && manifest.dynamicImports.length > 1, key)
  // Resolve actual emitted import links in memory, without a server or writes.
  let code = manifest.code
  let largest = 0
  for (const name of [...manifest.imports, ...manifest.dynamicImports]) {
    const page = output.find(item => item.fileName === name)
    if (manifest.dynamicImports.includes(name)) {
      assert(page.facadeModuleId.startsWith('\0virtual:orbital-' + kind + '-page-'))
      largest = Math.max(largest, Buffer.byteLength(page.code))
    }
    const ref = './' + posix.relative(posix.dirname(manifest.fileName), name)
    assert(code.includes(ref), name)
    code = code.replaceAll(ref, moduleUrl(page.code))
  }
  const table = (await import(moduleUrl(code))).default
  assert.deepEqual([...table.keys()], ids(expected))
  assert.equal(new Set(table.values()).size, manifest.dynamicImports.length)
  assert.equal(table.get('__proto__'), undefined)
  for (const item of expected) {
    const rows = await table.get(item.id)()
    assert.deepEqual(rows.find(r => r.id === item.id), item, 'Restore article ' + item.id)
    assert(rows.every(r => table.get(r.id) === table.get(item.id)), 'Wrong page for ' + item.id)
  }
  assert(largest < 38000, 'Individual article chunk exceeded the mobile budget')
  return { count: table.size, pages: manifest.dynamicImports.length, largest }
}

export async function checkDirectoryProjections({ records, index, output }) {
  const cards = await index('lesson-index'), terms = await index('lesson-terms')
  const graph = read('knowledge-graph.json')
  const photos = readdirSync(new URL('../research/', import.meta.url))
    .filter(n => /^media-.*\.json$/.test(n)).sort().map(read).filter(Array.isArray).flat().sort(compareMedia)
  assert.equal(cards.edgeCount, graph.edges.length)
  assert.deepEqual(cards.domains, graph.domains.map(({id,label}) => ({id,label})))
  assert.deepEqual(ids(cards.lessons), ids(records.lesson))
  const lessons = records.lesson.map((l, i) => {
    const card = cards.lessons[i]
    for (const field of ['title', 'category', 'readTime', 'summary', 'prerequisites'])
      assert.deepEqual(card[field], l[field], l.id + ' ' + field)
    const photo = photos.find(p => p.lessonIds?.includes(l.id) && p.kind !== '生成概念')
    for (const field of ['src', 'alt', 'focus']) assert.equal(card.image?.[field], photo?.[field])
    assert(!card.body && !card.steps && !card.sources)
    assert.deepEqual(ids(readingOrder(records.lesson,l.id)), ids(readingOrder(cards.lessons,l.id)))
    const searchText = [l.category, ...l.body, ...(l.bodyHeadings || []), l.formula || ''].join(' ')
    assert.equal(terms[l.id], searchText, l.id)
    return {id:l.id,title:l.title,summary:l.summary,label:l.category,searchText}
  })
  const projected = cards.lessons.map(l => ({
    id:l.id,title:l.title,summary:l.summary,label:l.category,searchText:terms[l.id],
  }))
  for (const q of ['', '轨道', 'SPICE', ...records.lesson.map(l => l.body[0].slice(0, 8))]) {
    const expected = rankResearchSearch(lessons, q)
    const actual = rankResearchSearch(projected, q)
    assert.deepEqual(ids(actual), ids(expected), q)
    assert.deepEqual(actual.map(v => searchExcerpt(v,q)), expected.map(v => searchExcerpt(v,q)))
  }

  const tools = await index('tool-index'), extra = await index('tool-terms')
  const cases = await index('field-index'), examples = read('software-field-notes-v24.json')
  assert.deepEqual(await index('bench-tools'), records.resource.map(({id,title,tags}) => ({id,title,tags})))
  assert.deepEqual(cases, examples.map(({id,caseTitle,status,files}) =>
    ({id,caseTitle,status,fileCount:files?.length || 0})))
  const isApp = e => ['官方案例', '官方任务资料', '机构公开应用记录'].includes(e.evidenceType)
  const find = id => cases.find(row => row.id === id)
  const full = softwareIndex(records.resource, isApp)
  const compact = directoryIndex(tools,isApp,find,extra)
  const summary = directoryIndex(tools,isApp,find)
  const withoutRow = ({resource, ...fields}) => fields
  assert.deepEqual(compact.map(withoutRow), full.map(withoutRow))
  assert.deepEqual(summary.map(withoutRow), full.map(r => ({...withoutRow(r),searchText:''})))
  assert.deepEqual(ids(tools), ids(records.resource))
  assert.equal(comparisonCsv(tools), comparisonCsv(records.resource), 'All comparison evidence and fields')
  tools.forEach((card, i) => {
    const r = records.resource[i]
    assert(!('details' in card || 'starterWorkflow' in card || 'tags' in card))
    assert.equal(card.hasSteps, !!r.starterWorkflow?.length)
    for (const field of ['title','summary','license','usageEvidence','docsUrl','inputs','outputs','limitations'])
      assert.deepEqual(card[field], r[field])
  })
  for (const query of ['', 'SPICE', '轨道', ...examples.map(n => n.operation.slice(0,8))]) {
    for (const depth of ['全部内容', '有工程实例', '含操作步骤', '资源索引']) {
      const filters = {...directoryDefaults, query, depth}
      const a = selectSoftware(full, filters)
      const b = selectSoftware(query ? compact : summary, filters)
      for (const k of ['matrix','spectrum','results']) assert.deepEqual(ids(b[k]),ids(a[k]),query)
      for (const k of ['examples','applications','taskCount']) assert.equal(b[k],a[k])
    }
  }
  console.log('PASS directory text, reader pages, graph order, comparison CSV and filters', {
    lessons: await checkPages('lesson', records.lesson, output),
    tools: await checkPages('tool', records.resource, output),
  })
}
