import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import sharp from 'sharp'
import { loadTypeScript } from './load-typescript.mjs'

const read = (f) => readFileSync(new URL('../' + f, import.meta.url))
const json = (f) => JSON.parse(read(f))
const graph = json('research/knowledge-graph.json')
const { constellationLayout, limitCamera, mapLabels, overview, project, zoomAt } = loadTypeScript(
  'src/constellationLayout.ts',
)
for (const [w, h] of [
  [288, 390],
  [366, 448],
  [732, 502],
  [1040, 526],
  [1370, 650],
]) {
  const layout = constellationLayout(graph, w, h)
  assert.equal(layout.stars.length, graph.nodes.length)
  assert.equal(layout.sectors.length, graph.domains.length)
  const places = new Set()
  for (const point of layout.stars) {
    assert.ok(point.x > 0 && point.x < w && point.y > 0 && point.y < h, point.id)
    assert.equal(
      point.degree,
      graph.edges.filter((e) => e.from === point.id || e.to === point.id).length,
    )
    places.add([point.x, point.y].join('/'))
  }
  assert.equal(places.size, layout.stars.length)
  const candidates = layout.sectors.map((s) => ({
    id: s.id,
    text: s.label,
    color: s.color,
    kind: 'sector',
    x: s.x,
    y: s.y - s.ry - 5,
  }))
  const labels = mapLabels(
    [
      ...candidates,
      ...layout.stars.filter((n) => n.main).map((n) => ({ ...n, kind: 'star', text: n.label })),
    ],
    w,
    h,
  )
  assert.equal(labels.filter((l) => l.kind === 'sector').length, graph.domains.length)
  assert.ok(labels.filter((l) => l.kind === 'star').length >= 7)
  for (const [i, l] of labels.entries()) {
    assert.ok(l.x >= 0 && l.y >= 0 && l.x + l.w <= w && l.y + l.h <= h)
    assert.ok(
      !labels
        .slice(i + 1)
        .some((k) => k.x < l.x + l.w && k.x + k.w > l.x && k.y < l.y + l.h && k.y + k.h > l.y),
    )
  }
  const pivot = { x: w * 0.61, y: h * 0.38 }
  const point = project(pivot, zoomAt(overview, 2, 0.61, 0.38), w, h)
  assert.ok(Math.abs(pivot.x - point.x) < 1e-6 && Math.abs(pivot.y - point.y) < 1e-6)
}
const extended = {
  ...graph,
  domains: [
    ...graph.domains,
    ...['radio', 'payload'].map((id) => ({ id, label: id, color: '#7ad', description: '' })),
  ],
  nodes: [
    ...graph.nodes,
    ...['radio', 'payload'].map((id) => ({ id, domain: id, label: id, level: 1 })),
  ],
}
const grown = constellationLayout(extended, 960, 540)
assert.notDeepEqual(
  [grown.byId.get('radio').x, grown.byId.get('radio').y],
  [grown.byId.get('payload').x, grown.byId.get('payload').y],
)
assert.equal(limitCamera({ x: 0.5, y: 0.5, zoom: 12 }).zoom, 4.5)
for (const plate of json('research/instrument-plates-v23.json').plates) {
  const bytes = read('public/' + plate.image)
  const info = await sharp(bytes).metadata()
  assert.deepEqual([info.width, info.height], plate.pixels)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), plate.sha256, plate.id)
  assert.ok(
    plate.resourceIds.length && plate.sources.length && plate.units && plate.method && plate.rights,
  )
}
for (const plate of json('research/media-editorial-v23.json')) {
  assert.equal(
    createHash('sha256')
      .update(read('public' + plate.src))
      .digest('hex'),
    plate.sha256,
    plate.id,
  )
  assert.match(plate.studyHref, /^#\//)
}
console.log(
  'PASS concept atlas: all connected notes, stable projected coordinates, five label layouts and zoom anchoring. Seven research plates checked against their native file digests.',
)
