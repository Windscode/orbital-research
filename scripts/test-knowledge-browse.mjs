import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { build } from 'vite'
import { loadTypeScript as load } from './load-typescript.mjs'

const json = (name) =>
  JSON.parse(readFileSync('research/' + name + '.json', 'utf8'))
const graph = json('knowledge-graph'),
  lessons = json('learning')
const { rankResearchSearch } = load('src/researchSearch.ts')
const { lessonText } = load('src/directoryData.ts')
const { browsePage, libraryAddress, chartAddress, notesPerPage, sliceMatches } =
  load('src/knowledgeBrowse.ts')
const { researchHash, sharedArticleHash } = load('src/reading.ts')
const { constellationLayout, project, limitCamera, fitCamera, mapLabels } =
  load('src/constellationLayout.ts')
const params = (href) => new URLSearchParams(href.split('?')[1])
const entries = lessons.map(({ id, title, category, summary }, i) => ({
  id,
  title,
  label: category,
  summary,
  searchText: lessonText(lessons[i]),
}))
const hits = (query) => rankResearchSearch(entries, query)
assert.equal(hits('日面').length, 5)
assert.ok(hits('日面').some((n) => n.id === 'finite-sun'))
const field = graph.domains[1]
assert.equal(params(chartAddress(field, '', 1)).get('domain'), field.id)
assert.ok(!params(chartAddress(field, '日面', 1)).has('domain'))
assert.equal(
  params(chartAddress(field, '日面', 1)).get('libraryField'),
  field.label,
)
for (const query of [
  '日面',
  '轨道',
  'SPICE',
  '仿真',
  'α + β?',
  '',
  'C#&/工具?',
]) {
  const rows = hits(query),
    batches = []
  for (
    let i = 1;
    i <= Math.max(1, Math.ceil(rows.length / notesPerPage));
    i++
  ) {
    const chart = chartAddress(undefined, query, i)
    const q = params(chart)
    assert.equal(q.get('libraryQuery') || '', query)
    const p = browsePage(q, rows.length)
    assert.equal(p.page, i)
    const target = { kind: 'lesson', item: { id: 'finite-sun' } }
    const read = researchHash('knowledge', target, chart)
    assert.equal(researchHash('knowledge', null, read), chart)
    assert.equal(
      sharedArticleHash(target),
      '#/knowledge?read=lesson%2Ffinite-sun',
    )
    const directory = params(
      libraryAddress('全部', q.get('libraryQuery'), p.page),
    )
    assert.deepEqual(browsePage(directory, rows.length), p)
    assert.equal(directory.get('q') || '', query)
    batches.push(...sliceMatches(rows, i))
  }
  assert.deepEqual(batches, rows)
}
for (const bad of ['NaN', '1/2', '2.3', '-2', '0', '1e38'])
  assert.equal(browsePage(new URLSearchParams({ page: bad }), 50).page, 1)
assert.deepEqual(
  browsePage(new URLSearchParams('view=graph&libraryPage=99'), 39),
  { page: 4, pages: 4 },
)

// Execute the bundled React components, including nested chart and list renderers.
// Keep React external so both renderToStaticMarkup and the map use the same hooks.
const { output } = await build({
  configFile: false,
  logLevel: 'silent',
  esbuild: { jsx: 'automatic' },
  base: '/orbital-research/',
  build: {
    ssr: 'src/KnowledgeMap.tsx',
    write: false,
    rollupOptions: { output: { format: 'cjs', inlineDynamicImports: true } },
  },
})
const exports = {}
new Function(
  'exports',
  'require',
  output.find((o) => o.type === 'chunk' && o.isEntry).code,
)(exports, createRequire(import.meta.url))
const prior = globalThis.location,
  win = globalThis.window
let components = 0
try {
  globalThis.window = { innerWidth: 320 }
  function render(query, page = 1, extra = '', partial = {}) {
    globalThis.location = { hash: chartAddress(undefined, query, page) + extra }
    const rows = hits(query),
      ids = sliceMatches(rows, page).map((n) => n.id)
    const library = {
      ids,
      query,
      total: rows.length,
      ...browsePage(params(location.hash), rows.length),
      ...partial,
    }
    const html = renderToStaticMarkup(
      createElement(exports.default, {
        graph,
        lessons,
        completed: [],
        library,
      }),
    )
    assert.doesNotMatch(html, /NaN|undefinedpx/)
    components++
    return { html, ids }
  }
  for (const query of ['日面', '轨道', '仿真']) {
    const rows = hits(query)
    for (let i = 1; i <= Math.ceil(rows.length / notesPerPage); i++) {
      const { html, ids } = render(query, i)
      assert.deepEqual(
        [...html.matchAll(/data-star="([^"]+)"/g)].map((m) => m[1]).sort(),
        [...ids].sort(),
      )
      assert.equal(
        (
          html.match(/class="sky-star" role="button"[^>]+tab[Ii]ndex="0"/g) ||
          []
        ).length,
        1,
      )
      const edges = graph.edges.filter(
        (e) => ids.includes(e.from) && ids.includes(e.to),
      )
      assert(html.includes(edges.length + ' 条关系</span>'))
      const chord = render(query, i, '&display=chord').html
      assert.equal(
        (chord.match(/class="ka-concept-node"/g) || []).length,
        ids.length,
      )
      const list = render(query, i, '&display=list').html
      const body = list
        .split('class="ka-list-mode"')[1]
        .split('class="ka-relations-filter"')[0]
      assert.equal((body.match(/<button\b/g) || []).length, ids.length)
      const names = ids.map((id) => graph.nodes.find((n) => n.id === id).label)
      assert.deepEqual(
        [...body.matchAll(/<strong>(.*?)<\/strong>/g)].map((m) => m[1]),
        names,
      )
    }
  }
  for (const [params, word] of [
    [{}, '没有匹配的笔记'],
    [{ failed: true }, '重试检索'],
    [{ loading: true }, '正在查找正文'],
  ]) {
    const { html } = render('testabcxyz431', 1, '', params)
    assert(html.includes(word) && !html.includes('data-star='))
  }
  const { html } = render('日面', 1, '&node=finite-sun')
  assert(
    html.includes('返回本页 5 篇') &&
      html.includes('直接关系') &&
      html.includes('阅读笔记'),
  )
  assert.equal(
    params(exports.atlasAddress({ display: 'chord' })).get('libraryQuery'),
    '日面',
  )
  assert.equal(
    params(exports.atlasAddress({ libraryQuery: null })).has('libraryQuery'),
    false,
  )
} finally {
  globalThis.location = prior
  globalThis.window = win
}

let fits = 0,
  positions = 0
for (const [w, h] of [
  [280, 370],
  [368, 447],
  [606, 430],
  [844, 390],
  [1280, 631],
]) {
  const layout = constellationLayout(graph, w, h)
  function check(ids, preferred) {
    const points = ids.map((id) => layout.byId.get(id))
    assert(points.length && points.every(Boolean))
    const cam = fitCamera(points, w, h, preferred, preferred ? 1.85 : 2.2)
    const bounded = limitCamera(cam)
    for (const k of ['x', 'y', 'zoom'])
      assert.ok(Math.abs(bounded[k] - cam[k]) < 1e-9)
    const pad = Math.min(26, w * 0.075, h * 0.075) - 1e-5
    const screen = points.map((n) => ({
      ...n,
      ...project(n, cam, w, h),
      text: n.label,
      kind: 'star',
    }))
    for (const n of screen) {
      assert(
        n.x >= pad && n.x <= w - pad && n.y >= pad && n.y <= h - pad,
        n.id + ' ' + w + ' ' + h,
      )
      positions++
    }
    const labels = mapLabels(screen, w, h, screen)
    for (const l of labels)
      for (const n of screen)
        assert(
          n.x < l.x - 3 ||
            n.x > l.x + l.w + 3 ||
            n.y < l.y - 3 ||
            n.y > l.y + l.h + 3,
        )
    fits++
  }
  for (const n of layout.stars)
    for (const kind of ['all', 'coupling', 'validation', 'prerequisite']) {
      const edges = graph.edges.filter(
        (e) =>
          (e.from === n.id || e.to === n.id) &&
          (kind === 'all' || e.type === kind),
      )
      check([...new Set([n.id, ...edges.flatMap((e) => [e.from, e.to])])], n)
    }
  for (const p of graph.paths) check(p.nodeIds)
  for (const d of graph.domains)
    check(graph.nodes.filter((n) => n.domain === d.id).map((n) => n.id))
  for (const q of ['日面', '轨道', '仿真'])
    for (
      let i = 1, rows = hits(q);
      i <= Math.ceil(rows.length / notesPerPage);
      i++
    )
      check(sliceMatches(rows, i).map((r) => r.id))
}
console.log('Knowledge search, shared result pages and camera fit:', {
  components,
  fits,
  positions,
})
