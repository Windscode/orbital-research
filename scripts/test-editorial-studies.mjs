import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=async name=>JSON.parse(await readFile(new URL('../research/'+name+'.json',import.meta.url),'utf8'));
const [mission,media,tasks,resources,vehicles,briefings,intelligence]=await Promise.all(['clipper-review-v16','media-missions-v16','tool-tasks-v16','library','vehicles','briefings','intelligence-depth-v16'].map(read));
const sourceIds=new Set(mission.sources.map(s=>s.id)),instrumentIds=new Set(mission.instruments.map(i=>i.id)),resourceIds=new Set(resources.map(r=>r.id)),vehicleIds=new Set(vehicles.map(v=>v.id));
assert.equal(sourceIds.size,mission.sources.length);assert.equal(instrumentIds.size,9);
for(const s of mission.sources){assert.ok(s.url.startsWith('https://'));assert.ok(['page-read','search-result-conflict-only','directory-read'].includes(s.verification));assert.ok(s.accessedOn<=mission.reviewedOn);}
for(const key of ['context','questions','instruments','supportingInvestigations','engineeringTradeoffs','timeline','relatedMissions','dataProducts'])for(const entry of mission[key]){
 assert.ok(entry.sourceIds.length>0,entry.id||entry.title);for(const id of entry.sourceIds)assert.ok(sourceIds.has(id),'Unknown mission source: '+id);
 for(const id of entry.instrumentIds||[])assert.ok(instrumentIds.has(id),'Unknown instrument: '+id);
 if(entry.vehicleId)assert.ok(vehicleIds.has(entry.vehicleId));
}
for(const e of mission.timeline){assert.ok(['completed','planned','planned-baseline'].includes(e.status));if(e.status==='completed')assert.ok(e.date<=mission.reviewedOn,'Future event incorrectly completed');}
const earth=mission.timeline.find(e=>e.id==='earth');
assert.equal(earth.status,'completed');
assert.equal(earth.date,'2026-12-03');
assert.equal(earth.datePrecision,'day');
assert.ok(earth.sourceIds.includes('earth-completed'));
assert.ok(!earth.sourceIds.includes('schedule-conflict'));
const completion=mission.sources.find(s=>s.id==='earth-completed');
assert.ok(completion.url.includes('/2026/12/03/'));
assert.ok(completion.accessedOn>=earth.date);
const estFlyby=new Date('2026-12-03T15:14:00-05:00');
assert.ok(earth.detail.includes(estFlyby.toISOString().slice(11,16)+' UTC'));
assert.ok(earth.detail.includes('3,228 km'));
for(const [id,plate] of [['earth-infrared','PIA26821'],['earth-tracker','PIA26822']]){
 assert.ok(earth.sourceIds.includes(id));
 assert.ok(mission.sources.find(s=>s.id===id).title.includes(plate));
}
assert.equal(mission.maintenance.earthFlybyReview.previousStatus,'planned');
assert.ok(mission.maintenance.earthFlybyReview.previousReview<earth.date);
assert.equal(mission.timeline.find(e=>e.id==='jupiter').status,'planned');
for(const m of media){assert.deepEqual(m.missionIds,['europa-clipper']);assert.equal(m.fit,'contain');assert.ok(m.sourceUrl.startsWith('https://'));assert.ok(!m.vehicleIds?.includes('europa-clipper'),'No unbuilt model association');}
assert.equal(new Set(tasks.map(t=>t.id)).size,tasks.length);
for(const t of tasks){assert.ok(t.tools.length>0);for(const id of t.tools)assert.ok(resourceIds.has(id),'Unknown task resource: '+id);}
const observation=await read('swift-observation-v17');
const swift=briefings.find(b=>b.id===intelligence.replaceBriefingId),known=new Set([...intelligence.sources.map(s=>s.url),...Object.values(observation.sources).map(s=>s.url),observation.archive]);
assert.equal(swift.eventDate,'2026-10-20');assert.equal(swift.publishedOn,'2026-10-23');assert.equal(swift.verifiedOn,observation.reviewedOn);
assert.ok(swift.analysis.includes('12:39 UTC'));assert.equal(intelligence.replacement.updates[0].eventDate,'2026-11-04');
for(const section of swift.technicalNotes){assert.ok(section.sources.length);for(const s of section.sources)assert.ok(known.has(s.url),'Unreviewed Swift citation');}
for(const id of swift.relatedResources)assert.ok(resourceIds.has(id));
console.log('PASS editorial studies: instrument/source relationships, mission time status, media provenance, tool workflow links and dated Swift archive citations.');
