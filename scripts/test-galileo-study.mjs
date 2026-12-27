import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {loadTypeScript} from './load-typescript.mjs';
const {validateGalileo,validateGalileoProvenance,observations,summarizeObservations,observationCSV}=loadTypeScript('src/galileoData.ts');
const {materialReference,ur304l}=loadTypeScript('src/materialReference.ts');
const {filterStudies}=loadTypeScript('src/studyCatalog.ts');
const near=(a,b,tol=2e-9)=>assert.ok(Math.abs(a-b)<=tol,`${a} != ${b}`);
const root='public/data/galileo-asi/',data=validateGalileo(JSON.parse(await readFile(root+'dataset.json','utf8'))),manifest=JSON.parse(await readFile(root+'manifest.json','utf8'));
validateGalileoProvenance(manifest);
assert.throws(()=>validateGalileoProvenance({}));assert.throws(()=>validateGalileoProvenance({...manifest,rawFiles:manifest.rawFiles.slice(2)}));assert.throws(()=>validateGalileoProvenance({...manifest,rawFiles:[...manifest.rawFiles,manifest.rawFiles[1]]}));
for(const f of manifest.rawFiles){const bytes=await readFile(root+f.name);assert.equal(bytes.length,f.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),f.sha256);}
for(const [channel,file] of [['pressure','d04p1.tab'],['temperature','d05t1.tab']]){
 const raw=(await readFile(root+file,'ascii')).trim().split(/\r?\n/).map(l=>l.trim().split(/\s+/).map(Number)),rows=observations(data,channel);
 assert.equal(raw.length,rows.length);
 rows.forEach((r,i)=>{near(r.time,raw[i][0],0);near(r.value,raw[i][1]*(channel==='pressure'?100:1),0);if(channel==='pressure')near(r.sensorC,raw[i][2],0);});
 for(const [start,end] of [[1,rows.length],[2,4],...(channel==='temperature'?[[15,16],[100,400],[810,821]]:[])]){
  for(const si of [true,false]){
   const got=summarizeObservations(observations(data,channel,si).slice(start-1,end));
   const args=['public/repro/galileo_asi_reference.py',root+file,'--channel',channel,'--start',String(start),'--end',String(end),...(si?[]:['--alternate-unit'])];
   const reference=JSON.parse(execFileSync(process.env.PYTHON||(process.platform==='win32'?'python':'python3'),args,{encoding:'utf8'}));
   for(const key of ['count','duration','delta','endpointRate','timeMean','sampleMean','min','max','minInterval','maxInterval'])near(got[key],reference.summary[key]);
   assert.deepEqual(got.first,reference.summary.first);assert.deepEqual(got.last,reference.summary.last);
  }
 }
}
const pressure=observations(data,'pressure'),temperature=observations(data,'temperature');
near(summarizeObservations(pressure).endpointRate,11930/28);
assert.equal(temperature.filter((r,i)=>i&&Math.abs(r.time-temperature[i-1].time-8)<1e-8).length,54);
assert.equal(temperature.filter((r,i)=>i&&Math.abs(r.time-temperature[i-1].time-4)<1e-8).length,766);
near(summarizeObservations(temperature).min,129.62);assert.equal(temperature[3].time,16.2);
assert.ok(observationCSV(pressure,'pressure',true).startsWith('archive_row,time_relative_s,pressure_Pa,sensor_temperature_C\n'));
near(summarizeObservations([{row:1,time:0,value:0},{row:2,time:1,value:2},{row:3,time:4,value:8}]).timeMean,4);
for(const mutate of [d=>d.pressure.pop(),d=>d.temperature[1].time=d.temperature[0].time,d=>d.pressure[0].sensorC=NaN,d=>d.temperature[0].temperatureK=0,d=>d.pressure[0]=null]){const d=structuredClone(data);mutate(d);assert.throws(()=>validateGalileo(d));}
assert.throws(()=>summarizeObservations(pressure.slice(0,1)));assert.throws(()=>summarizeObservations([...pressure].reverse()));
const review=JSON.parse(await readFile('research/project-review-v15.json','utf8'));
for(const r of review.publishableTopic.workedExample.checksForWebsiteCalculator){const got=materialReference(r.temperatureC,r.referenceLengthM);near(got.ratio,r.expectedRelativeLength,2e-15);near(got.expansionMm,r.expectedExpansionMm,1e-10);if(r.expectedCpJPerKgK)near(got.cp,r.expectedCpJPerKgK);if(r.expectedKWPerMK)near(got.k,r.expectedKWPerMK);}
for(const row of ur304l){const got=materialReference(row.temperatureC,1);near(got.cp,row.cp);near(got.k,row.k);near(got.ratio,row.ratio);}
for(const t of [19,501,NaN,Infinity])assert.throws(()=>materialReference(t,1));assert.throws(()=>materialReference(20,0));
for(const query of ['Python','CSV','能量残差','步长求精','Ｐｙｔｈｏｎ','温度 Python'])assert.ok(filterStudies('全部',query).length,query);
assert.ok(filterStudies('公开数据','温度 Python').some(s=>s.id==='galileo'));assert.equal(filterStudies('解析基准','Galileo').length,0);
console.log('PASS v15: 7 frozen-file hashes, 829 raw rows, irregular sampling, 14 independent Python comparisons, malformed data, material endpoints and interpolation, research search.');
