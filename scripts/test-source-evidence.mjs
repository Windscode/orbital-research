import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createElement as h } from 'react'
import { renderToStaticMarkup as render } from 'react-dom/server'
import { loadTypeScript as load } from './load-typescript.mjs'
const read = (name) =>
  JSON.parse(readFileSync('research/' + name + '.json', 'utf8'))
const {
  default: Review,
  SourceEvidence,
  AccessLine,
} = load('src/SourceAccessReview.tsx')
const {
  intelligenceSources: sources,
  sourceMaintenancePacket,
  verificationLabels,
  readableEntry,
  matchesSource,
} = load('src/intelligenceLibrary.ts')
const { findResearchDetail } = load('src/reading.ts')
const { studyAt } = load('src/studyCatalog.ts')
const data = { resources: read('library'), lessons: read('learning') }
const snapshot = read('source-access-v19')
const entries = sources.filter((s) => s.verification.links)
const inspect = snapshot.entries.filter((e) => e.outcome === 'inspect')
assert.equal(entries.length, 21)
assert.equal(inspect.length, 15)
assert(inspect.every((e) => entries.some((s) => s.id === e.id)))
assert.equal(entries.filter(readableEntry).length, 9)
assert.equal(
  entries.filter((s) => s.verification.method === 'not-retrieved').length,
  7,
)
const log = render(h(Review, { sources, select() {} }))
assert(log.includes('阅读有限 · 12') && log.includes('栏目或正文可读 · 9'))
let count = 0,
  routes = 0
for (const s of sources) {
  const machine = snapshot.entries.find((e) => e.id === s.id)
  assert.equal(machine.url, s.url)
  assert.ok(verificationLabels[s.verification.method])
  assert(render(h(AccessLine, { id: s.id })).includes(snapshot.checkedOn))
  if (!s.verification.links) continue
  assert.equal(s.reviewedOn, '2026-12-27')
  const evidence = render(h(SourceEvidence, { source: s }))
  assert(
    evidence.includes(readableEntry(s) ? '查到的材料' : '主入口以外的查阅途径'),
  )
  for (const l of s.verification.links) {
    assert.equal(new URL(l.url).protocol, 'https:')
    assert(l.scope.length >= 3)
    assert(evidence.includes('href="' + l.url.replaceAll('&', '&amp;') + '"'))
    assert(evidence.includes(l.scope) && evidence.includes(l.label))
    count++
  }
  for (const [, url] of evidence.matchAll(/href="(#[^"]*)"/g)) {
    assert(
      findResearchDetail(url, data) ||
        studyAt(url) ||
        url.startsWith('#/project?section=lunar-eclipse'),
      url,
    )
    routes++
  }
  const packet = sourceMaintenancePacket([s], [], '测量')
  assert.deepEqual(packet.sourceChecks.entries, [machine])
  assert.equal(packet.sourceChecks.checkedOn, snapshot.checkedOn)
  assert.deepEqual(packet.sources, [s])
}
assert.equal(count, 46)
assert.equal(routes, 8)
for (const [id, term] of [
  ['ecss', '40-07C'],
  ['ccsds-publications', 'TRAJ_ID'],
  ['swedish-space-physics', 's43247-025-02399-7'],
  ['jpl-news', 'PIA26708'],
  ['zenodo', '17529967'],
  ['astrodynamics', 's42064-026-0319-3'],
]) {
  assert(
    matchesSource(
      sources.find((s) => s.id === id),
      term,
    ),
    id + ' ' + term,
  )
}
const refs = (id) => sources.find((s) => s.id === id).verification.links
const odm = refs('ccsds-publications')
assert(odm.some((r) => r.url.endsWith('502x0b3e1.pdf')))
assert(
  odm.some(
    (r) =>
      r.url.includes('502x0b3e2tc11.pdf') &&
      data.lessons
        .find((s) => s.id === 'orbit-data-messages')
        .sources.some((t) => t.url === r.url),
  ),
)
assert(refs('ecss').some((l) => l.url.includes('40-07c-rev-1')))
assert(refs('ecss').some((l) => l.url.includes('40-08c-')))
assert(
  refs('swedish-national-data-service').some(
    (l) => l.url.endsWith('/2024-442/3') && l.scope === '本次未取得',
  ),
)
assert.equal(refs('nasaspaceflight')[0].scope, '仅标题')
console.log('Source reading and automatic snapshot separated', {
  entries: entries.length,
  count,
  routes,
})
