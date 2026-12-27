import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {inflateRawSync} from 'node:zlib';
import {loadTypeScript} from './load-typescript.mjs';

const {readMarsMiniSeed,shortPeriodCounts,nearestTime,timeWindow}=loadTypeScript('src/marsSeis.ts');
const {directoryDefaults,readToolRoute,toolDirectoryHash,taskDirectoryHash}=loadTypeScript('src/toolDirectoryRoute.ts');
const base=new URL('../public/data/mars-seis/',import.meta.url);
const read=name=>readFile(new URL(name,base));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const arrayBuffer=bytes=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
const [original,station,quake,photo,reference,library,tasks]=await Promise.all([
  ...['s0173a.mseed','elyse.station.xml','s0173a.quakeml.xml','pia23177.webp','reference.json'].map(read),
  ...['library','tool-tasks-v16'].map(name=>readFile(new URL('../research/'+name+'.json',import.meta.url)))
]);
const report=JSON.parse(reference);
for(const [name,bytes] of [['s0173a.mseed',original],['elyse.station.xml',station],['s0173a.quakeml.xml',quake]])assert.equal(sha(bytes),report.source_sha256[name]);
assert.equal(photo.toString('ascii',8,12),'WEBP');
// The downloadable kit must hold the exact published files, including the independent script.
const kit=await read('s0173a-files.zip'), packed=[];
for(let pos=0;kit.readUInt32LE(pos)===0x04034b50;){
  assert.equal(kit.readUInt16LE(pos+6),0);assert.equal(kit.readUInt16LE(pos+8),8);
  const size=kit.readUInt32LE(pos+18),nameEnd=pos+30+kit.readUInt16LE(pos+26);
  const body=nameEnd+kit.readUInt16LE(pos+28),name=kit.toString('utf8',pos+30,nameEnd);
  assert.deepEqual(inflateRawSync(kit.subarray(body,body+size)),await read(name));
  packed.push(name);pos=body+size;
}
assert.deepEqual(packed.sort(),['SOURCES.txt','elyse.station.xml','reference.json','s0173a.mseed','s0173a.quakeml.xml','verify_seis.py']);
assert.equal(report.reader,'EarthScope pymseed 1.1.0 / libmseed 3.6.0');
const traces=readMarsMiniSeed(arrayBuffer(original));
for(const [axis,trace] of Object.entries(traces)){
  const ref=report.channels[axis],counts=Buffer.alloc(4*trace.counts.length),times=Buffer.alloc(8*trace.times.length);
  trace.counts.forEach((value,i)=>counts.writeInt32LE(value,i*4));
  trace.times.forEach((value,i)=>times.writeBigInt64LE(BigInt(value),i*8));
  assert.equal(trace.counts.length,9600);
  assert.equal(trace.recordCount,ref.records);
  assert.equal(sha(counts),ref.counts_i32le_sha256);
  assert.equal(sha(times),ref.utc_milliseconds_i64le_sha256);
  const channel=station.toString().match(new RegExp('<Channel[^>]+code="'+axis+'"[^>]*>[\\s\\S]*?<\\/Channel>'))?.[0];
  assert.ok(channel,axis);
  for(const [key,expected] of [['Azimuth',ref.azimuth_deg],['Dip',ref.dip_deg],['SampleRate',ref.rate_hz]])assert.equal(Number(channel.match(new RegExp('<'+key+'[^>]*>([^<]+)'))[1]),expected);
  const residual=shortPeriodCounts(trace.counts);
  assert.equal(residual.filter(x=>x==null).length,100);
  for(const pick of report.picks){
    const start=Math.floor(Date.parse(pick.utc)/1000)*1000-30_000,end=start+60_000;
    const {lo,hi}=timeWindow(trace.times,start,end);
    assert.equal(hi-lo+1,1200);
    assert.ok(trace.times[lo-1]<start&&trace.times[lo]>=start);
    assert.ok(trace.times[hi]<end&&trace.times[hi+1]>=end);
  }
  for(const i of [50,320,3241,9549]){
    const expected=trace.counts[i]-trace.counts.slice(i-50,i+51).reduce((sum,v)=>sum+v,0)/101;
    assert.ok(Math.abs(expected-residual[i])<1e-9);
    assert.equal(nearestTime(trace.times,trace.times[i]+1),i);
  }
}
assert.equal(Object.values(traces).reduce((n,t)=>n+t.recordCount,0),195);
assert.deepEqual(report.picks.map(p=>[p.phase,p.utc,p.upper_seconds,p.channel]),[['P','2019-05-23T02:22:59.069095Z',1,'BHZ'],['S','2019-05-23T02:25:53.764513Z',2,'BHZ']]);
assert.ok(quake.toString().includes('<preferredOriginID>'+report.preferred_origin+'</preferredOriginID>'));
const catalogPicks=quake.toString().match(/<pick\b[^>]*>[\s\S]*?<\/pick>/g);
for(const pick of report.picks){
 const match=catalogPicks.find(entry=>entry.includes('<value>'+pick.utc+'</value>'));
 assert.ok(match?.includes('<phaseHint>'+pick.phase+'</phaseHint>'));
 assert.ok(match.includes('<evaluationMode>manual</evaluationMode>'));
 assert.ok(match.includes('stationCode="ELYSE"')&&match.includes('channelCode="BHZ"'));
}
assert.ok(quake.toString().match(/<phaseHint>P<\/phaseHint>/g).length>1,'catalogue contains alternate picks');
const corrupt=Buffer.from(original);
corrupt.writeInt32BE(45,corrupt.readUInt16BE(44)+8);
assert.throws(()=>readMarsMiniSeed(arrayBuffer(corrupt)),/末样值/);
assert.throws(()=>readMarsMiniSeed(arrayBuffer(Buffer.concat([original.subarray(0,512),original.subarray(1024)]))),/连续性/);
assert.throws(()=>readMarsMiniSeed(arrayBuffer(original.subarray(0,original.length-1))),/长度/);

const entries=JSON.parse(library),ids=entries.map(r=>r.id),taskIds=JSON.parse(tasks).map(t=>t.id);
assert.ok(ids.includes('pymseed')&&taskIds.includes('mars-seis'));
assert.ok(!entries.some(r=>r.usageEvidence.some(e=>e.context.startsWith('官方产品或项目文档用于核实能力与适用边界'))));
const route='#/resources?task=od&area=mission&access=commercial&evidence=application&q=JWST&depth=steps&compare=ansys-odtk,freeflyer&view=compare';
const parsed=readToolRoute(route,taskIds,ids);
assert.deepEqual(parsed.filters,{category:'轨道与任务',access:'商业软件',applications:true,query:'JWST',depth:'含操作步骤'});
assert.deepEqual(parsed.compare,['ansys-odtk','freeflyer']);assert.equal(parsed.showCompare,true);
assert.deepEqual(readToolRoute(toolDirectoryHash(route,parsed.filters,parsed.compare,true),taskIds,ids),parsed);
assert.equal(toolDirectoryHash(route,directoryDefaults,[],false),'#/resources?task=od');
assert.equal(readToolRoute(taskDirectoryHash(route,'mars-seis'),taskIds,ids).task,'mars-seis');
const invalid=readToolRoute('#/resources?task=unknown&area=invalid&access=constructor&depth=bad&compare=abc,freeflyer,freeflyer&view=compare',taskIds,ids);
assert.deepEqual(invalid.filters,directoryDefaults);assert.equal(invalid.task,'all');assert.equal(invalid.showCompare,false);assert.deepEqual(invalid.compare,['freeflyer']);
console.log('PASS InSight S0173a: 195 miniSEED records, 28,800 counts and UTC tags matched libmseed; XML, phase picks, display/export windows and directory URL state checked.');
