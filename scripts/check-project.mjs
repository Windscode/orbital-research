import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const report=JSON.parse(await readFile(new URL('../research/project-deep-dive.json',import.meta.url),'utf8'));
const statuses=new Set(['implemented','test-code','recorded','planned','not-found']);
assert.equal(report.schemaVersion,1);
const ids=new Set(report.evidence.map(e=>e.id));
assert.equal(ids.size,report.evidence.length,'Evidence IDs must be unique');
for(const e of report.evidence){
 assert.ok(statuses.has(e.status),`${e.id}: unlabelled evidence status`);
 assert.ok(e.title&&e.detail,`${e.id}: missing public implementation description`);
 for(const s of e.sources||[])assert.ok(!('path' in s)&&!('line' in s)&&!('endLine' in s),`${e.id}: private source locations must not ship`);
}
let references=0;
function walk(value){if(!value||typeof value!=='object')return;if('evidenceIds' in value){for(const id of value.evidenceIds){assert.ok(ids.has(id),`Missing cited evidence ${id}`);references++;}}for(const v of Object.values(value))walk(v);}
walk(report);
for(const section of ['architecture','pipeline','deepTopics','scenarios','validation','limitations','nextExperiments']){assert.ok(report[section].length);assert.equal(new Set(report[section].map(x=>x.id)).size,report[section].length);}
for(const [i,step] of report.pipeline.entries())assert.equal(step.order,i+1,'Pipeline order must match navigation');
for(const v of report.validation){
 assert.ok(['recorded','test-code'].includes(v.status),'Do not relabel historical records as newly run verification');
 assert.ok(v.method&&v.result&&v.scope&&v.sourceIdentity);
 if(v.chart){const c=v.chart;assert.equal(v.status,'recorded');assert.ok(c.xLabel&&c.yLabel);assert.ok(c.reference===undefined||Number.isFinite(c.reference));for(const s of c.series){assert.ok(s.points.length>=2);assert.ok(s.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));assert.ok(Math.max(...s.points.map(p=>p.x))>Math.min(...s.points.map(p=>p.x)));}}
}
assert.match(report.overview.scope,/没有运行|未运行/,'State that this audit is read-only, not a new UE test run');
console.log(`PASS: project review — ${report.deepTopics.length} topics, ${ids.size} evidence entries, ${references} valid citations, ${report.validation.length} scoped validation records.`);

// Hash the distributed bytes: a ZIP substituted for its JSON member must fail
// the same check that a reader can perform in the file-identity case.
const current=JSON.parse(await readFile(new URL('../research/project-review-v17.json',import.meta.url),'utf8'));
const {member,container}=current.archive.fixture;
for(const file of [member,container]){
 const raw=await readFile(new URL('../public/data/project-format/'+file.file,import.meta.url));
 assert.equal(raw.byteLength,file.bytes);
 assert.equal(createHash('sha256').update(raw).digest('hex'),file.sha256);
}
assert.notEqual(container.sha256,member.sha256,'The reader must distinguish ZIP and native JSON bytes');
assert.ok(current.thermal.runs.every(run=>run.result!=='完成'||run.exit===0));
assert.ok(current.thermal.runs.find(run=>run.id==='complete')?.peakPrivateBytes<current.thermal.input.processCommitLimitBytes);
console.log('PASS: published project teaching files match their independent digests and bounded historical run.');

const boardReview=JSON.parse(await readFile(new URL('../research/project-review-v18.json',import.meta.url),'utf8'));
const boardRoot=new URL('../public/data/project-board-thermal/',import.meta.url);
for(const [file,digest] of Object.entries(boardReview.files)){
  assert.equal(createHash('sha256').update(await readFile(new URL(file,boardRoot))).digest('hex'),digest,file);
}
const board=JSON.parse(await readFile(new URL('observations.json',boardRoot),'utf8'));
assert.deepEqual([board.probeDomainSha256,board.contactDomainSha256,board.stageDomainSha256],boardReview.caseIdentity.map(c=>c.domain));
assert.equal(new Set(boardReview.caseIdentity.map(c=>c.domain)).size,3);
async function table(file){
  const [header,...rows]=(await readFile(new URL(file,boardRoot),'utf8')).trimEnd().split(/\r?\n/).map(line=>line.split(','));
  return rows.map(row=>{
    assert.equal(row.length,header.length,file);
    return Object.fromEntries(header.map((key,i)=>[key,row[i]]));
  });
}
const probes=await table('probes.csv');
assert.equal(probes.length,22);
assert.equal(new Set(board.probes.map(p=>p.id)).size,11);
for(const p of board.probes){
  const rows=probes.filter(r=>r.probe===p.id);
  assert.deepEqual(rows.map(r=>r.temperature_K),p.valuesK,p.id);
  assert.deepEqual(rows.map(r=>r.producer_elapsed_s),board.sampleTimesS);
  for(const r of rows){
    assert.deepEqual([r.pcb_x_m,r.pcb_y_m,r.pcb_z_m].map(Number),p.positionM);
    assert.equal(r.material,p.material);
    assert.equal(r.domain_sha256,board.probeDomainSha256);
  }
  const [x,y]=p.positionM.map(v=>v*1000);
  assert.ok(121<x && x<139 && 57< -y && -y<70,'Point must be visible in the published KiCad crop');
  assert.ok(p.tetrahedra>0 && p.topTriangles>0);
}
const contacts=await table('contacts.csv'), common=await table('common-endpoints.csv');
assert.equal(contacts.length,64);
assert.equal(common.length,432);
assert.equal(new Set(common.map(r=>r.kind+'/'+r.location+'/'+r.end_us)).size,432);
const frames=Map.groupBy(common,r=>Number(r.end_us));
assert.equal(frames.size,16);
const coarseSum=new Map(),fineSum=new Map(),largest=[],supportFailures=[],intervalFlags=[];
for(let i=0;i<16;i++){
  const end=(i+1)*board.coarseStepUs;
  const rows=frames.get(end);
  assert.equal(rows.length,27);
  for(const r of rows){
    const [coarse,first,second]=[r.coarse,r.first_fine,r.second_fine].map(Number);
    assert.equal(Number(r.start_us),end-board.coarseStepUs);
    assert.ok([coarse,first,second].every(Number.isFinite));
    if(r.kind==='temperature'){
      assert.equal(r.unit,'K');
      assert.deepEqual(board.endpointTemperaturesK[r.location][i],[r.coarse,r.second_fine]);
      largest.push({probe:r.location,time:end,difference:Math.abs(coarse-second)});
      continue;
    }
    assert.equal(r.kind,'support_heat');
    assert.equal(r.unit,'J');
    coarseSum.set(r.location,(coarseSum.get(r.location) || 0)+coarse);
    fineSum.set(r.location,(fineSum.get(r.location) || 0)+first+second);
    const a=coarseSum.get(r.location),b=fineSum.get(r.location);
    const budget=(x,y)=>board.cumulativeAbsoluteBudgetJ+board.cumulativeRelativeBudget*Math.max(Math.abs(x),Math.abs(y));
    if(Math.abs(a-b)>budget(a,b)) supportFailures.push([end,r.location]);
    if(!r.location.endsWith('.board')) continue;
    const joint=r.location.split('.')[0];
    const csv=contacts.find(row=>row.joint===joint && Number(row.end_us)===end);
    const interval=board.contacts.find(c=>c.id===joint).windows[i];
    assert.equal(csv.domain_sha256,board.contactDomainSha256);
    assert.deepEqual([csv.coarse_J,csv.fine_first_J,csv.fine_second_J],[interval.coarseJ,interval.fineFirstJ,interval.fineSecondJ]);
    assert.deepEqual([csv.coarse_J,csv.fine_first_J,csv.fine_second_J],[r.coarse,r.first_fine,r.second_fine]);
    if(Math.abs(coarse-(first+second))>budget(coarse,first+second)) intervalFlags.push([end,joint]);
    if(i<2){
      const side=board.stageContributions.find(s=>s.joint===joint && s.window===i+1);
      assert.ok(Math.abs((coarse-first-second)*1e12-side.adhesivePj-side.copperPj)<1e-6,'Independent 12.5 µs run contribution');
    }
  }
}
const limits=boardReview.checks,pointsSorted=largest.sort((a,b)=>b.difference-a.difference);
assert.equal(largest.length,limits.pointComparisons);
assert.equal(16*coarseSum.size,limits.supportComparisons);
assert.ok(pointsSorted.every(p=>p.difference<limits.pointLimitK));
assert.deepEqual(pointsSorted[0],{probe:limits.maxDifferenceProbe,time:limits.maxDifferenceTimeUs,difference:limits.maxDifferenceK});
const first=pointsSorted.find(r=>r.time===6.25);
assert.equal(first.difference,limits.firstEndpointMaxDifferenceK);
assert.equal(first.probe,limits.firstEndpointProbe);
assert.deepEqual(supportFailures.sort(),board.contacts.map(c=>[6.25,c.id+'.board']).sort());
assert.equal(supportFailures.length,limits.supportFailures);
assert.deepEqual(intervalFlags.sort(),board.contacts.flatMap(c=>[[6.25,c.id],[12.5,c.id]]).sort());
console.log('PASS: 11 mapped probes, 22 original readings, 176 paired endpoint temperatures, 256 cumulative heat comparisons and four independent two-window side contributions.');
