import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadTypeScript } from './load-typescript.mjs'

const graph = JSON.parse(
  readFileSync(
    new URL('../research/knowledge-graph.json', import.meta.url),
    'utf8',
  ),
)
const { layoutKnowledgeGraph, domainConnections, sectorLabels, focusLayout } =
  loadTypeScript('src/graphLayout.ts')
const membership = new Map(graph.nodes.map((n) => [n.id, n.domain]))
for (const relation of ['all', 'prerequisite', 'coupling', 'validation']) {
  const pairs = domainConnections(graph, relation)
  const expected = graph.edges.filter(
    (e) =>
      membership.get(e.from) !== membership.get(e.to) &&
      (relation === 'all' || e.type === relation),
  )
  assert.deepEqual(new Set(pairs.flatMap((p) => p.edges)), new Set(expected))
  assert.equal(
    pairs.reduce((n, p) => n + p.edges.length, 0),
    expected.length,
  )
  for (const p of pairs)
    for (const e of p.edges)
      assert.deepEqual([membership.get(e.from), membership.get(e.to)].sort(), [
        p.a,
        p.b,
      ])
}
for (const width of [294, 364, 451, 680]) {
  const compact = width < 530,
    chart = layoutKnowledgeGraph(graph, 'all', compact, width)
  const labels = sectorLabels(chart, compact)
  assert.equal(chart.nodes.length, graph.nodes.length)
  for (const sector of chart.groups) {
    const marks = chart.nodes.filter((n) => n.domain === sector.id)
    assert.equal(marks.length, sector.count)
    assert.ok(
      marks.every((n) => n.angle > sector.start && n.angle < sector.end),
    )
    const label = labels.get(sector.id)
    const textWidth = sector.label.length * (compact ? 13 : 14)
    assert.ok(
      label.right
        ? label.x + textWidth <= chart.width
        : label.x - textWidth >= 0,
    )
    assert.ok(label.y >= 20 && label.y <= chart.height - 23)
  }
  for (const right of [true, false]) {
    const side = [...labels.values()]
      .filter((n) => n.right === right)
      .sort((a, b) => a.y - b.y)
    assert.ok(side.slice(1).every((n, i) => n.y - side[i].y >= 32 - 1e-8))
  }
  for (const note of graph.nodes) {
    const linked = graph.edges.filter(
      (e) => e.to === note.id || e.from === note.id,
    )
    const ids = new Set(linked.map((e) => (e.from === note.id ? e.to : e.from)))
    const local = focusLayout(
      graph.nodes.filter((n) => ids.has(n.id)),
      chart.width,
      compact ? 354 : 421,
    )
    assert.deepEqual(new Set(local.nodes.map((n) => n.id)), ids)
    for (const left of [true, false]) {
      const side = local.nodes
        .filter((n) => n.left === left)
        .sort((a, b) => a.y - b.y)
      assert.ok(side.slice(1).every((n, i) => n.y - side[i].y >= 25))
    }
  }
}
console.log(
  'PASS knowledge atlas: all cross-discipline edge memberships, complete lesson coverage, all domain sectors, four chart widths, individual concept neighborhoods and margin label separation.',
)
