import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {loadTypeScript} from './load-typescript.mjs'

const read=file=>JSON.parse(readFileSync(file,'utf8'))
const {journalDate, journalWindow, readClock}=loadTypeScript('src/journalDates.ts')
const {missions,missionSources,briefingMissions,hasSupersedingEvent}=loadTypeScript('src/missionChronology.ts')
const briefs=read('research/briefings.json')
const byID=new Map(briefs.map(b=>[b.id,b]))
assert.equal(readClock('no-clock'),'published')
for(const c of ['published','checked','event']){
  const {entries,days,unknown}=journalWindow(briefs,c)
  assert.equal(days.length+unknown,briefs.length)
  assert.deepEqual(entries.map(b=>journalDate(b,c)),days.map(b=>journalDate(b,c)).sort().reverse())
  for(const period of new Set(days.flatMap(b=>[journalDate(b,c).slice(0,4),journalDate(b,c).slice(0,7)]))){
    const expected=days.filter(b=>journalDate(b,c).startsWith(period))
    assert.deepEqual(new Set(journalWindow(briefs,c,period).entries),new Set(expected))
  }
}
assert.equal(journalDate(byID.get('moonfall-field'),'event'),'')
assert.equal(journalDate(byID.get('odyssey-final-frames'),'event'),'2026-11-06')
assert.equal(journalDate(byID.get('odyssey-final-frames'),'published'),'2026-12-21')
assert.equal(journalDate(byID.get('odyssey-final-frames'),'checked'),'2026-12-26')
assert.equal(journalDate(byID.get('orekit-14-jvm'),'event'),'2026-12-09')
assert.equal(journalDate(byID.get('orekit-14-jvm'),'published'),'2026-12-12')
const seen=new Set()
for(const m of missions){
 assert.ok(!seen.has(m.id));seen.add(m.id)
 assert.ok(m.briefings.length>0)
 for(const id of m.briefings){
  assert.equal(briefingMissions.get(id),m.id)
  assert.ok(byID.get(id).verifiedOn<=m.reviewedOn)
 }
 const dates=m.entries.map(e=>e.date)
 assert.deepEqual(dates,dates.slice().sort())
 for(const [i,e] of m.entries.entries()){
  assert.ok(e.sources.length)
  for(const key of e.sources)assert.equal(new URL(missionSources[key].url).protocol,'https:')
  if(e.kind!=='planned')assert.ok(e.date<=m.reviewedOn)
  else if(e.date<=m.reviewedOn)assert.ok(hasSupersedingEvent(m,i))
 }
 for(const r of m.measures)assert.ok(missionSources[r.source])
}
assert.equal(new Date('2026-12-10T07:47:00+09:00').toISOString(),new Date('2026-12-09T23:47:00+01:00').toISOString())
assert.equal(briefingMissions.get('bepi-mosif'),'bepicolombo')
assert.equal(briefingMissions.get('modis-last-day'),'terra')
assert.match(read('research/vehicles.json').find(v=>v.id==='bepicolombo').status,/MOSIF/)

const home='public/data/terra-snow/'
const compare=read(home+'comparison-2026-12-26.json'),base=read(home+compare.base)
assert.deepEqual(compare.point,base.point)
assert.deepEqual(compare.interval,base.interval)
function verified(ref){
 const raw=readFileSync(home+ref.file)
 assert.equal(createHash('sha256').update(raw).digest('hex'),ref.sha256)
 return JSON.parse(raw)
}
for(const query of compare.queries){
 const first=base.queries.find(q=>q.platform===query.platform)
 assert.equal(query.url,first.url)
 const previous=verified(first).feed.entry
 const current=verified(query).feed.entry
 assert.equal(query.hits,current.length)
 assert.equal(current.length,8)
 assert.ok(current.length<Number(new URL(query.url).searchParams.get('page_size')))
 assert.deepEqual(current.slice(0,6).map(g=>g.id),previous.map(g=>g.id))
 assert.deepEqual(current.slice(6).map(g=>g.time_start.slice(0,10)),['2026-11-30','2026-12-01'])
 assert.ok(current.every(g=>g.producer_granule_id.includes('.h25v05.061.')))
 const tile=compare.tiles.find(f=>f.platform===query.platform)
 const product=verified(tile)
 assert.ok(tile.url.endsWith('/'+current.at(-1).id+'/1.umm_json'))
 assert.equal(product.GranuleUR,current.at(-1).title)
 assert.equal(product.TemporalExtent.RangeDateTime.BeginningDateTime,current.at(-1).time_start)
 assert.equal(product.DataGranule.ProductionDateTime,query.platform==='Terra'?'2026-12-07T12:38:34.000Z':'2026-12-03T03:19:35.000Z')
}
const jar=read('research/orekit-build-v26.json')
assert.deepEqual(jar.builds.map(b=>b.classes),[3508,3888])
for(const b of jar.builds){
 const h=Buffer.from(b.header.replaceAll(' ',''),'hex')
 assert.equal(h.readUInt32BE(0),0xcafebabe)
 assert.equal(h.readUInt16BE(6),b.major)
 assert.equal(b.java+44,b.major)
 assert.equal(Number(b.target.replace(/^1\./,'')),b.java)
 for(const r of Object.values(b.sources)){
  assert.ok(readFileSync('public/repro/orekit_build.py','utf8').includes(r.sha256))
  assert.ok(byID.get('orekit-14-jvm').additionalSources.some(s=>s.url===b.sources.pom.url))
 }
}
console.log('PASS: three independent journal clocks, '+missions.length+' mission timelines, exact CMR comparison queries and UMM-G records, Orekit class headers.')
