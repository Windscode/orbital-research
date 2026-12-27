import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {loadTypeScript} from './load-typescript.mjs'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const data = path => JSON.parse(read(path))
const briefs = data('research/briefings.json')
const byId = new Map(briefs.map(b => [b.id, b]))
const library = new Set(data('research/library.json').map(r => r.id))
const review = read('docs/BRIEFING_REVIEW_V26.md')
const {intelligenceSources, matchIntelligenceSource, sourceBriefings, sourceMaintenancePacket} =
  loadTypeScript('src/intelligenceLibrary.ts')
const packet = sourceMaintenancePacket(intelligenceSources, briefs, '复核')
const exported = new Map(packet.existingBriefings.map(row => [row.id, row]))
const sourceIds = new Set(intelligenceSources.map(s => s.id))
const urls = new Set()
const seen = new Set()
const covered = new Set()
let sections = 0
let notesOnly = 0
let dated = 0
let scheduled = 0
const validDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(s).toISOString().slice(0,10) === s

// Test the reviewed edition by ID. Future additions do not depend on file order.
assert.equal(byId.size, briefs.length)
for (const section of review.split('\n### ').slice(1)) {
  const id = section.match(/\[([a-z0-9-]+)\]/)?.[1]
  const b = byId.get(id)
  assert.ok(b && !covered.has(id), 'Missing or duplicate briefing ' + id)
  covered.add(id)
  assert.equal(b.publishedOn, b.date, id)
  assert.ok(b.dateNote || b.eventDateNote, id)
  for (const day of [b.publishedOn, b.verifiedOn, b.eventDate, b.scheduled?.date].filter(Boolean)) {
    assert.ok(validDate(day) && section.includes(day), id + ' date ' + day)
  }
  assert.ok(b.verifiedOn >= b.publishedOn && (!b.eventDate || b.verifiedOn >= b.eventDate), id)
  if (b.eventDate) dated++
  else if (b.scheduled) {
    assert.equal(b.eventDate, undefined, id)
    scheduled++
  } else assert.equal(b.eventDate, null, id)
  assert.ok(b.relatedResources.length && b.relatedResources.every(key => library.has(key)), id)
  assert.ok(b.sourceIds.every(key => sourceIds.has(key)), id)
  const notes = b.technicalNotes ?? []
  sections += notes.length
  for (const text of [b.summary, b.analysis, b.implication, ...notes.map(n => n.detail)]) {
    assert.ok(text.trim() && !seen.has(text), id + ' missing or repeated paragraph')
    seen.add(text)
  }
  assert.ok(notes.every(n => n.title && n.sources?.length), id + ' technical note citation')
  const main = [b.source, ...(b.additionalSources ?? [])]
  const all = [...main, ...notes.flatMap(n => n.sources)]
  const expected = [...new Set(all.map(s => s.url))]
  assert.equal(main.length, new Set(main.map(s => s.url)).size, id)
  notesOnly += expected.length - main.length
  for (const s of all) {
    assert.ok(s.title && new URL(s.url).protocol === 'https:', id)
    assert.ok(section.includes('](' + s.url + ')'), id + ' unreviewed reference ' + s.url)
    urls.add(s.url)
  }
  assert.deepEqual(exported.get(id)?.sourceUrls, expected, id + ' lost, reordered or repeated sources')
}
assert.deepEqual([covered.size, sections, urls.size, notesOnly, dated, scheduled], [49,82,170,8,37,1])

// A hosting platform alone cannot identify a project's release feed.
const mfem = byId.get('mfem-410-2026')
assert.equal(matchIntelligenceSource(mfem.source.url), undefined)
assert.ok(!sourceBriefings('openmdao-releases', briefs).includes(mfem))
assert.equal(matchIntelligenceSource('https://github.com/OpenMDAO/OpenMDAO/releases/tag/3.43.0')?.id, 'openmdao-releases')
const nested = {...mfem, technicalNotes:[{sources:[{url:'https://www.nasa.gov/news/'}]}]}
assert.ok(sourceBriefings('nasa-news', [nested]).includes(nested))

const chronology = (id, published, event) => {
  const b = byId.get(id)
  assert.deepEqual([b.publishedOn, b.eventDate], [published, event], id)
}
chronology('celestrak-catalog-format-2026','2020-05-27','2026-07-11')
chronology('spenvis-4614-2026','2025-06-26','2025-06-26')
chronology('nisar-science-phase-2025','2025-11-28','2026-11-06')
chronology('proba3-eclipse-2025','2025-06-16','2025-05-23')
chronology('artemis-ii-return-2026','2026-04-10','2026-04-11')
chronology('slim-landing-analysis-2024','2024-01-25','2024-01-19')

let checks = 0
function contains(id, ...values) {
  const b = byId.get(id)
  const prose = [b.title,b.summary,b.analysis,b.implication,...(b.technicalNotes ?? []).map(n=>n.detail)].join(' ')
  for (const value of values) {
    assert.ok(prose.includes(String(value)), id + ' missing ' + value)
    checks++
  }
}
const grouped = n => n.toLocaleString('en-US')
const seconds = (start, stop) => (Date.parse(stop) - Date.parse(start)) / 1000
const local = file => data('public/data/' + file)

// Reference products are checked independently by the LRO, bulletin, Swift and flight tests.
const {reference, interpolation, control} = local('lro/control.json')
contains('lro-spice-68', Math.round(reference.earth.center[1] - reference.sun.center[1]) + ' 秒',
  control.length + ' 个中点', interpolation.positionMm.midpointPeak.toFixed(1) + ' 毫米',
  interpolation.velocityMmPerS.midpointPeak.toFixed(4), interpolation.velocityMmPerS.peak.toFixed(3))
for (const build of data('research/orekit-build-v26.json').builds) {
  const header = Buffer.from(build.header.replaceAll(' ', ''), 'hex')
  contains('orekit-14-jvm', build.version, build.hipparchus, build.classes + ' 个类', '均为 ' + header.readUInt16BE(6))
}
const snapshots = local('terra-snow/comparison-2026-12-26.json').tiles
const production = key => local('terra-snow/' + snapshots.find(t => t.platform === key).file).DataGranule.ProductionDateTime
const delay = seconds(production('Aqua'), production('Terra'))
assert.equal(delay, 4*86400 + 9*3600 + 18*60 + 59)
contains('modis-last-day','4 天 9 小时 18 分 59 秒')
assert.equal(local('terra-snow/G4433983519-LANCEMODIS.json').TemporalExtent.RangeDateTime.BeginningDateTime,
  '2026-12-01T15:30:00.000Z')
const sample = data('research/voyager-light-time-v18.json').samples.find(s => s.utc === '2026-11-18 10:16')
contains('voyager-one-light-day',grouped(Math.round(sample.rangeKm)),grouped(sample.rangeKm / 299792.458),
  grouped(sample.downlinkMinutes * 60),'10 月 18、19 日','20 日信号自行恢复')
const curve = local('swift-grb050315/observation.json')
const first = name => curve.curve[0][curve.curveColumns.indexOf(name)]
contains('swift-science-mission-end-2026', grouped(curve.events.length), curve.gti.length + ' 行',
  curve.curve.length + ' 个时间箱', (first('RATERAW') - first('RATEBKG')).toFixed(3), first('RATECOR').toFixed(3))
const counts = read('public/data/change6-nils/nils_exm_matrix_surface.csv').trim().split(/\r?\n/)
  .slice(1).map(line => line.trim().split(/\s+/).map(Number))
assert.ok(counts.length === 48 && counts.every(row => row.length === 65))
const sum = row => row.slice(1).reduce((a,b) => a+b, 0)
const bin = counts[46]
assert.equal(bin[0],8.5)
contains('change6-nils-ions',grouped(sum(bin)),grouped(bin[2]),(100*bin[2]/sum(bin)).toFixed(2) + '%',
  grouped(counts.reduce((total,row) => total+sum(row),0)),Math.round(sum(bin)/43.3)+' 次/秒','低于 19.7%')

// Published examples. Keep measured times separate from illustrative assumptions.
const mio = '2026-12-09T22:47:00Z'
contains('bepi-separation', ['2026-12-09T22:59','2026-12-09T23:37','2026-12-10T00:36']
  .map(end => seconds(mio,end + ':00Z') / 60).join('、') + ' 分钟')
contains('bepicolombo-rehearsal-2026', Math.pow(75/58,2/3).toFixed(3))
contains('artemis-ii-volunteer', Math.round(1200/34) + '%', Math.round(1200/18) + '%')
contains('centaur-artemis-development-2026',(Math.log(2.5)/Math.log(2)).toFixed(2))
contains('dragonfly-simulated-flight-2026',(3*0.070).toFixed(2)+' 米')
contains('psyche-electric-cruise-2026',grouped(0.250*0.90*86400)+' 牛·秒')
const exposureTimes = ['00:41:07','00:58:53','01:16:39'].map(hms=>'2026-09-17T'+hms+'Z')
const spacing = seconds(exposureTimes[0], exposureTimes[1])
assert.equal(spacing,seconds(exposureTimes[1],exposureTimes[2]))
contains('euclid-comet-detection-2026',grouped(spacing)+' 秒',(560.52/spacing*100).toFixed(1) + '%')
contains('griffin-environmental-tests-2026',Math.round(1100*0.45359237)+' 千克')
contains('artemis-ii-science-data-2026','11:53:25 UTC','23:53:25 UTC','相差 12 小时')
contains('esa-space-environment-2026',grouped(29175-25060)+' 个')
contains('mfem-410-2026',grouped(10*(310-300)/0.02)+' 瓦/平方米')
contains('openfoam14-2026',(Math.PI*(0.5/2)**2).toFixed(5)+' 平方米')
contains('esa-amat-2026','Advanced Mission Analysis Tools','MARTA','GODOT')
contains('artemis-ii-return-2026', grouped(Math.round(4067*1.609344))+' 千米','9 天 1 小时 32 分钟')
assert.equal(seconds('2026-04-01T22:35Z','2026-04-10T17:07-07:00'),9*86400+3600+32*60)
assert.equal(seconds('2026-07-27T22:03:25Z','2026-08-10T00:55:27Z'),13*86400+2*3600+52*60+2)
contains('nisar-science-phase-2025','13 天 2 小时 52 分 2 秒','P05023','P05036')
contains('ariane64-debut-2026',(21.6/10.3).toFixed(2))
contains('proba3-eclipse-2025',(150e3*Math.PI/(180*3600)).toFixed(2)+' 毫米')
contains('blue-ghost-landing-2025',(1/8).toFixed(3)+' 秒')
contains('spadex-docking-2025','3 米','15 米','6 小时 48 分钟')
contains('change6-return-2024','约 20 千米','约 10 千米','1,935.3 克')
contains('h3-tf2-2024',new Date(Date.UTC(2024,1,17,9,22+16,55+43)).toISOString().slice(11,19),'18:52')
contains('bennu-sample-ledger','121.6 克','OREX-803022-0','OREX-800107-109',(72+15)+' 颗')
contains('slim-landing-analysis-2024','3 至 4 米','约 55 米','约 55%')

console.log('PASS briefing review:',covered.size,'briefings,',sections,'technical notes,',urls.size,
  'cited URLs,',notesOnly,'note-only URLs exported,',checks,'key readings and statements.')
