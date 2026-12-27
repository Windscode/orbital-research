import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'
import { loadTypeScript as load } from './load-typescript.mjs'
const bytes = (f) => readFileSync('public/data/' + f)
const data = (f) => JSON.parse(bytes(f + '.json'))
const research = (f) => JSON.parse(readFileSync('research/' + f + '.json'))
const { routesFor } = load('src/articleLinks.ts')
const { sourceBriefings, sourceMaintenancePacket, intelligenceSources } = load(
  'src/intelligenceLibrary.ts',
)
const { studyAt } = load('src/studyCatalog.ts')
const briefs = research('briefings')
const entries = new Map(briefs.map((b) => [b.id, b]))
const sources = new Map(intelligenceSources.map((s) => [s.id, s]))
const packet = sourceMaintenancePacket(intelligenceSources, briefs, '观测复核')
const lines = new Map(packet.existingBriefings.map((row) => [row.id, row]))
const snapshot = research('source-access-v19')
for (const s of intelligenceSources) {
  const item = snapshot.entries.find((x) => x.id === s.id)
  assert.equal(item.url, s.url)
  assert.ok(['opened', 'api', 'inspect'].includes(item.outcome))
  if (item.outcome === 'api') {
    assert.equal(item.id, 'figshare-public')
    assert.equal(item.code, 200)
    assert.equal(new URL(item.final).hostname, 'api.figshare.com')
  }
  if (item.outcome === 'opened') assert.ok(item.title)
}
const urls = new Set()
let citations = 0,
  readings = 0
function linked(key, archive, study, published, event) {
  const b = entries.get(key)
  assert.deepEqual(
    [b.publishedOn, b.date, b.eventDate],
    [published, published, event],
  )
  assert.ok(b.eventDateNote && b.verifiedOn >= published)
  assert.ok(b.sourceIds.includes(archive))
  assert.equal(sources.get(archive).verification.method, 'page-read')
  assert.ok(sourceBriefings(archive, briefs).includes(b))
  for (const id of b.relatedResources)
    assert.ok(research('library').some((v) => v.id === id))
  assert.equal(b.technicalNotes.length, 3)
  const all = [b.source, ...b.additionalSources]
  for (const n of b.technicalNotes) {
    assert.ok(n.sources.length && n.detail && n.title)
    all.push(...n.sources)
  }
  for (const s of all) {
    assert.ok(s.title && new URL(s.url).protocol === 'https:')
    urls.add(s.url)
    citations++
  }
  assert.deepEqual(lines.get(key).sourceUrls, [
    ...new Set(all.map((t) => t.url)),
  ])
  const href = routesFor(key).find(
    (row) => studyAt(row.href)?.id === study,
  )?.href
  assert.ok(href, 'No way from ' + key + ' to the dataset')
  const body = b.technicalNotes.map((n) => n.detail).join('\n')
  return {
    href,
    contains: (...items) => {
      for (const value of items) {
        assert.ok(body.includes(value), key + ' missing ' + value)
        readings++
      }
    },
  }
}

// Regenerate quoted numerical values from the stored measurements. A missing
// row, changed quality selection, or shifted default must not silently change
// what opens from the relevant editorial note.
{
  const { href, contains } = linked(
    'tianwen-momag-turn',
    'ustc-momag',
    'momag',
    '2026-08-19',
    '2021-12-23',
  )
  const mag = load('src/momag/observations.ts')
  const { measurements } = mag.decode(data('momag/event'))
  const entry = mag.readView(href)
  const crossing = (ref) =>
    mag.firstFalling(mag.series(measurements, entry.pairing, ref))
  const e = crossing('empirical'),
    alternative = crossing('nocf')
  assert.equal(entry.index, e.after)
  assert.equal(crossing('cf'), null)
  const clock = (t) => new Date(t + mag.epoch).toISOString().slice(11, 23)
  for (const hit of [e, alternative]) {
    contains(
      '第 ' + (hit.before + 1) + '、' + (hit.after + 1) + ' 行',
      Math.round(hit.t1 / 1000) + ' 秒',
    )
  }
  contains(
    clock(e.t0),
    clock(e.t1),
    '+' + e.a.toFixed(3) + '°',
    '−' + Math.abs(e.b).toFixed(3) + '°',
    (3390 * (2.13 / 339 - 0.36 / 123)).toFixed(2) + ' 秒',
  )
}
{
  const { href, contains } = linked(
    'zhurong-roper-bandpass',
    'figshare-public',
    'roper',
    '2026-04-29',
    '2022-03-05',
  )
  const { decode } = load('src/roper/archive.ts')
  const { stack, transform } = load('src/roper/signal.ts')
  const v = load('src/roper/view.ts').readRadar(href)
  const archive = data('roper/roper-v27')
  const file = (p) => Uint8Array.from(bytes('roper/' + p)).buffer
  const line = archive.sections[v.sol]
  const run = decode(archive, v.sol, file(line.file), file('reference-v27.bin'))
  const selected = line.records[v.index],
    next = line.records[v.index + 1]
  assert.deepEqual(
    [v.sol, selected.record, v.sample, v.band],
    [288, 64, 199, 'diff'],
  )
  const separation = Math.hypot(...selected.xyz.map((x, i) => x - next.xyz[i]))
  const diff = stack(run, transform(run, true), false, true).metrics[1]
  contains(
    '第 ' + line.selfTest.join('、') + ' 条',
    separation.toFixed(3) + ' m',
    (100 * diff.relative).toFixed(3) + '%',
  )
}
{
  const { href, contains } = linked(
    'kepler-k2-roll-c05',
    'mast-archive',
    'k2-drift',
    '2020-09-24',
    '2015-05-18',
  )
  const k = load('src/k2/analysis.ts')
  const dataset = load('src/k2/archive.ts').unpack(
    data('k2/c05'),
    inflateSync(bytes('k2/c05.bin')),
  )
  const { lc } = load('src/k2/controls.ts').readState(href)
  const s = k.season(dataset)
  assert.ok(s.dump.slots.includes(lc - dataset.meta.first))
  const [w1, w3] = k.zoom(dataset, lc - dataset.meta.start).wheel.delta
  contains(
    String(lc),
    '+' + w1.toFixed(2) + ' rpm',
    '−' + Math.abs(w3).toFixed(2) + ' rpm',
    s.raw.slots.length + ' 个确定',
    s.dump.slots.length + ' 个卸载',
    s.uncertain.length + ' 个',
    ...dataset.stars.map((a) => String(a.meta.epic)),
  )
}
console.log('PASS three observation briefings', {
  citations,
  unique: urls.size,
  readings,
})
