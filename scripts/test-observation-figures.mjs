import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { loadTypeScript } from './load-typescript.mjs'
import { material } from './observation-readings.mjs'
const read = (f) => readFileSync(f, 'utf8')
const { figures } = material()
assert.deepEqual(
  JSON.parse(read('research/observation-readings-v28.json')),
  figures,
)
const { transmission, bands, retention, masks, epochs, motion, biasedRanges } =
  loadTypeScript('src/lessonFigures/observations.ts')
const close = (a, b, eps = 1e-10) =>
  assert(Math.abs(a - b) < eps, a + ' vs ' + b)
for (const p of [0, ...bands.map(([_, p]) => p)]) {
  for (let i = 0; i <= 100; i++) {
    const f = i / 100,
      { center, limb } = transmission(f, p)
    close(center + transmission(1 - f, p).limb, 1)
    assert(limb <= f + 1e-12 && center >= f - 1e-12 && limb >= 0 && center <= 1)
    if (p === 0) {
      close(center, f)
      close(limb, f)
    }
  }
  // Independent radial quadrature with equal projected areas, retaining one-fifth.
  let total = 0,
    middle = 0,
    outer = 0
  for (let i = 0; i < 100000; i++) {
    const r = Math.sqrt((i + 0.5) / 100000)
    const power = Math.sqrt(1 - r * r) ** p
    total += power
    if (i < 20000) middle += power
    if (i >= 80000) outer += power
  }
  const { center, limb } = transmission(0.2, p)
  close(center, middle / total, 1e-6)
  close(limb, outer / total, 1e-6)
}
for (const [mask, expected] of [
  [0, [3663, 199, 37, 2]],
  [masks.mask, [3446, 0, 0, 2]],
  [masks.dump, [3626, 162, 0, 2]],
  [masks.fire, [3464, 0, 0, 2]],
]) {
  assert.deepEqual(
    retention(mask).map((r) => r.kept),
    expected,
  )
}
const H = loadTypeScript('src/hiric/geometry.ts')
const geom = H.validate(JSON.parse(read('public/data/hiric/geometry.json')))
for (const i of epochs.keys()) {
  const state = H.observe(geom.epochs[i], H.defaultView)
  for (const mode of ['native', 'aligned', 'detail']) {
    const { points, scale, tick, delta, lengthDifference, parallax } = motion(
      i,
      mode,
    )
    close(parallax, state.start.parallax, 2e-6)
    close(delta, state.drift.total, 1e-6)
    close(lengthDifference, state.drift.lengthDifference, 2e-6)
    for (const [x, y] of mode === 'detail' ? [points[1], points[3]] : points)
      assert(x >= 28 && x <= 316 && y >= 22 && y <= 146)
    assert(tick * scale >= 17.9 && tick * scale <= 45)
    const gap = (i, j) =>
      Math.hypot(points[i][0] - points[j][0], points[i][1] - points[j][1]) /
      scale
    close(gap(0, 2), mode === 'native' ? parallax : 0)
    if (mode !== 'native') close(gap(1, 3), delta)
    assert(points[1][0] > points[0][0] && points[1][1] < points[0][1])
  }
}
const original = biasedRanges(0)
for (let b = -1000; b <= 1000; b += 10)
  biasedRanges(b).forEach(({ hts, sgf, difference }, i) => {
    close(hts - original[i].hts, b / 1000)
    close(sgf - original[i].sgf, b / 1000)
    close(difference, hts - sgf)
    close(difference, original[i].difference)
    assert(hts <= 7.1 && sgf >= -1)
  })
const module = loadTypeScript('src/lessonFigures/ObservationFigures.tsx')
for (const [id, symbol, href, number] of [
  ['finite-sun', 'Solar', 'project?section=lunar-eclipse', '25.58%'],
  ['quality-mask', 'Quality', 'research?view=k2-drift&amp;lc=108605', '3446'],
  ['angular-motion', 'Motion', 'research?view=hiric', '0.1974″'],
  [
    'range-residual',
    'RangeBias',
    'research?view=slr-forecast&amp;station=simosato&amp;point=3',
    '+4.586 m',
  ],
]) {
  assert(read('src/LessonArticle.tsx').includes("'" + id + "'"))
  assert(
    read('src/lessonFigures/LessonFigure.tsx')
      .replace(/\s+/g, '')
      .includes("'" + id + "':" + symbol),
  )
  const html = renderToStaticMarkup(createElement(module[symbol]))
  assert(html.includes('href="#/' + href + '"'), id)
  assert(html.includes(number), id + ' missing ' + number)
  assert.match(html, /role="img" aria-label=/)
  assert.match(html, /aria-live="polite"/)
  assert.match(html, /aria-pressed="true"/)
  assert.doesNotMatch(html, /NaN|undefined|Infinity/)
}
console.log(
  'PASS four observation figures: regenerated archive samples, solar quadrature, overlapping flags, tangent plane, 1,005 paired range offsets and four static lesson controls.',
)
