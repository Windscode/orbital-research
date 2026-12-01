import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,statSync} from 'node:fs';
import sharp from 'sharp';

const root=new URL('../',import.meta.url);
const bytes=file=>readFileSync(new URL(file,root));
const read=file=>JSON.parse(bytes(file));
const bulletin=read('research/mission-bulletins-v20.json');
const briefs=read('research/briefings.json');
const knownKinds=['confirmed','published','checked','planned'];
const ids=new Set(bulletin.missions.map(m=>m.id));
assert.equal(ids.size,bulletin.missions.length);
assert.deepEqual([...ids],['bepicolombo','hera','terra','voyager','artemis2','nisar']);
for(const m of bulletin.missions){
 const b=briefs.find(b=>b.id===m.briefing);
 assert.ok(b&&b.verifiedOn===bulletin.reviewedOn);
 assert.deepEqual(m.entries.map(e=>e.date),m.entries.map(e=>e.date).sort());
 for(const e of m.entries){
  assert.ok(knownKinds.includes(e.kind)&&e.sources.length>0);
  if(e.kind!=='planned')assert.ok(e.date<=bulletin.reviewedOn);
  for(const k of e.sources)assert.equal(new URL(bulletin.sources[k].url).protocol,'https:');
 }
 for(const r of m.measures)assert.ok(bulletin.sources[r.source]&&r.value.length);
}
const [bepi,hera,terra,voyager,artemis,nisar]=bulletin.missions;
const vehicle=read('research/vehicles.json').find(v=>v.id==='bepicolombo');
assert.deepEqual(bepi.measures.map(m=>m.value),['58 小时','75 小时']);
assert.equal(bepi.entries.find(e=>e.kind==='planned').date,'2026-12-09');
assert.equal(bepi.related.href,'#/vehicles?read=vehicle%2Fbepicolombo');
assert.equal(voyager.related.href,'#/lab?experiment=light-time');
assert.match(vehicle.status,/水星轨道/);
assert.match(vehicle.model.review.configuration,/MTM 分离前/);
const model=read('public/models/bepicolombo.json');
assert.deepEqual(model.review,vehicle.model.review);
const idx=read('public/models/index.json').models.find(m=>m.id===vehicle.id);
const glb=bytes('public/models/bepicolombo.glb');
assert.equal(idx.bytes,glb.length);assert.deepEqual(idx.sources,vehicle.sources);
const gltf=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)).toString('utf8'));
const rootNode=gltf.nodes.find(node=>node.extras?.vehicleId===vehicle.id);
assert.deepEqual(rootNode.extras.modelMetadata.review,vehicle.model.review);
assert.ok(rootNode.extras.provenance.some(s=>s.url===bulletin.sources.jaxaResult.url));
assert.equal(hera.entries.find(e=>e.kind==='confirmed').date,'2026-11-09');
const picture=await sharp(bytes('public'+hera.image.src)).metadata();
assert.equal(picture.width,hera.image.width);assert.equal(picture.height,hera.image.height);
assert.equal(hera.image.credit,'ESA');assert.ok(hera.image.rights.startsWith('https://www.esa.int/'));
assert.match(artemis.measures[1].value,/33/);
assert.deepEqual(nisar.measures.map(m=>m.value),['P05023','P05036']);
assert.ok(terra.entries.some(e=>e.kind==='checked'&&e.sources.includes('nsidc')));

const folder='public/data/terra-snow/';
const manifest=read(folder+'collection-check-2026-12-02.json');
const sha=file=>createHash('sha256').update(bytes(folder+file)).digest('hex');
assert.equal(new Intl.DateTimeFormat('sv-SE',{timeZone:manifest.timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(manifest.fetchedAt)),bulletin.reviewedOn);
for(const query of manifest.queries){
 assert.equal(sha(query.file),query.sha256);
 const href=new URL(query.url);
 assert.equal(href.searchParams.get('temporal'),[manifest.interval.from,manifest.interval.through].join(','));
 assert.equal(href.searchParams.get('point'),[manifest.point.lon,manifest.point.lat].join(','));
 const rows=read(folder+query.file).feed.entry;
 assert.equal(rows.length,query.hits);
 assert.deepEqual(rows.map(g=>g.time_start.slice(0,10)),['24','25','26','27','28','29'].map(d=>'2026-11-'+d));
 const prefix=query.platform==='Terra'?'MOD10A1':'MYD10A1';
 for(const row of rows){
  assert.ok(row.producer_granule_id.startsWith(prefix+'.'));
  assert.ok(row.producer_granule_id.includes('.h25v05.061.'));
  assert.equal(row.collection_concept_id,href.searchParams.get('collection_concept_id'));
 }
}
for(const swath of manifest.swaths){
 const r=read(folder+swath.file),t=r.TemporalExtent.RangeDateTime,p=r.DataGranule;
 assert.equal(sha(swath.file),swath.sha256);
 assert.equal(r.CollectionReference.ShortName,'MOD021KM');
 assert.equal(r.CollectionReference.Version,swath.stream==='nrt'?'6.1NRT':'6.1');
 const start=swath.stream==='nrt'?'15:30':'05:55';
 assert.equal(t.BeginningDateTime,'2026-12-01T'+start+':00.000Z');
 assert.equal(Date.parse(t.EndingDateTime)-Date.parse(t.BeginningDateTime),300000);
 assert.ok(Date.parse(p.ProductionDateTime)>=Date.parse(t.EndingDateTime));
 assert.ok(Date.parse(p.ProductionDateTime)<=Date.parse(manifest.fetchedAt));
 assert.ok(p.Identifiers.some(id=>id.IdentifierType==='ProducerGranuleId'&&id.Identifier.includes('.A2026335.')));
 assert.ok(statSync(new URL(folder+swath.file,root)).size>0);
}
console.log('PASS: six mission histories, cited claims and flight/model configurations, ESA image metadata, two frozen CMR catalogs and both 1 December radiance swaths.');
