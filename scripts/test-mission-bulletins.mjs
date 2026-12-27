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
assert.deepEqual([...ids],['bepicolombo','hera','terra','voyager','artemis2','nisar','change6-nils']);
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
 const id=swath.stream==='nrt'?'G4433983519-LANCEMODIS':'G4433869102-LAADS';
 assert.equal(swath.file,id+'.json');
 assert.equal(swath.url,'https://cmr.earthdata.nasa.gov/search/concepts/'+id+'/1.umm_json');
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
// Historical access can change. Validate both snapshots offline, with the
// precise revision and original address retained even for the LANCE 404.
const revisit=read(folder+'comparison-2026-12-26.json');
assert.equal(revisit.queriedOn,'2026-12-26');
assert.deepEqual(revisit.point,manifest.point);
assert.deepEqual(revisit.interval,manifest.interval);
for(const q of revisit.queries){
 const prior=manifest.queries.find(x=>x.platform===q.platform);
 assert.equal(q.url,prior.url);
 assert.equal(sha(q.file),q.sha256);
 const oldIds=new Set(read(folder+prior.file).feed.entry.map(x=>x.id));
 const all=read(folder+q.file).feed.entry;
 assert.equal(all.length,q.hits);
 const additions=all.filter(x=>!oldIds.has(x.id));
 assert.deepEqual(additions.map(x=>x.time_start.slice(0,10)),['2026-11-30','2026-12-01']);
 const tile=revisit.tiles.find(t=>t.platform===q.platform);
 assert.equal(tile.file,additions[1].id+'.json');
 assert.equal(sha(tile.file),tile.sha256);
 const record=read(folder+tile.file);
 assert.equal(record.DataGranule.ProductionDateTime,q.platform==='Terra'?'2026-12-07T12:38:34.000Z':'2026-12-03T03:19:35.000Z');
}
const lunar=bulletin.missions.find(m=>m.id==='change6-nils');
const lunarBrief=briefs.find(b=>b.id===lunar.briefing);
assert.equal(lunarBrief.publishedOn,'2025-06-10');
assert.equal(lunarBrief.eventDate,'2024-06-02');
assert.deepEqual(lunar.entries.map(e=>e.date),['2024-06-02','2024-08-05','2024-10-03','2025-03-17','2025-06-10','2026-12-02']);
const nilsBase='public/data/change6-nils/';
const nilsMeta=read(nilsBase+'source.json');
const matrix=bytes(nilsBase+'nils_exm_matrix_surface.csv');
assert.equal(createHash('sha256').update(matrix).digest('hex'),nilsMeta.sha256);
const [header,...records]=matrix.toString().trim().split(/\r?\n/).map(line=>line.trim().split(/\s+/));
assert.equal(header[0],'Energy(eV)');
assert.equal(header[2],'M01');
assert.equal(header.at(-1),'M63');
assert.equal(records.length,nilsMeta.rows);
const counts=records.map(row=>row.slice(1).map(Number));
assert.ok(counts.every(row=>row.length===64&&row.every(v=>Number.isInteger(v)&&v>=0)));
const row=counts[46];
assert.equal(Number(records[46][0]),8.5);
assert.equal(row.reduce((a,b)=>a+b,0),8517);
assert.equal(row[1],2619);
assert.equal(counts.flat().reduce((a,b)=>a+b,0),58510);
assert.equal(nilsMeta.version,3);
assert.equal(nilsMeta.dataLicense,'CC BY-NC-SA 4.0');
console.log('PASS: seven mission histories, NILS source bytes and raw energy/mass counts, cited claims and flight/model configurations, ESA image metadata, two frozen CMR catalogs and both 1 December radiance swaths.');
