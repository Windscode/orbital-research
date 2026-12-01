import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {loadTypeScript} from './load-typescript.mjs';

const {readWeatherCsv,dayKp,fluxAt,kpLabel,timeLabel,weatherSelection,weatherHref}=loadTypeScript('src/spaceWeather.ts');
const local=new URL('../public/data/space-weather/',import.meta.url);
const bytes=name=>readFileSync(new URL(name,local));
const digest=file=>createHash('sha256').update(bytes(file)).digest('hex');
const manifest=JSON.parse(bytes('manifest.json')),gfz=JSON.parse(bytes('gfz-kp.json'));
assert.equal(gfz.datetime.length,40);
assert.ok(gfz.status.every(s=>s==='def'));
assert.equal(digest(manifest.geomagnetic.file),manifest.geomagnetic.sha256);
const expected={
 '2024-05-10':{peak:414,full:1425,kp:['3−','3−','2+','2o','4−','8−','9−','9−']},
 '2024-05-11':{peak:83,full:1431,kp:['9o','8+','8+','9o','9−','8+','8−','8−']},
 '2024-05-14':{peak:1011,full:1431,kp:['1+','1+','1+','2+','2+','2−','2o','1−']}
};
assert.deepEqual(manifest.days.map(d=>d.date),Object.keys(expected));
for(const day of manifest.days){
 const check=expected[day.date],rows=readWeatherCsv(bytes(day.csv).toString('ascii'),day.date);
 assert.equal(digest(day.file),day.sha256);
 assert.equal(bytes(day.file).subarray(1,4).toString('ascii'),'HDF');
 assert.equal(digest(day.csv),day.csvSha256);
 assert.equal(digest(day.paired),day.pairedSha256);
 const good=rows.filter(r=>fluxAt(r,'b')!==null);
 assert.equal(good.length,1440);assert.equal(good.filter(r=>r.bn===60).length,check.full);
 assert.equal(good.reduce((best,row)=>best.b>=row.b?best:row).minute,check.peak);
 assert.equal(Math.fround(rows[check.peak].b),day.peakB);
 const bins=dayKp(gfz,day.date);
 assert.deepEqual(bins.map(kpLabel),check.kp);
 const joined=bytes(day.paired).toString('ascii').trimEnd().split('\n').slice(1);
 assert.equal(joined.length,rows.length);
 for(const [i,line] of joined.entries()){
  const fields=line.split(','),t=Date.parse(day.date+'T'+timeLabel(i)+':00Z');
  assert.equal(Date.parse(fields[9]),Math.floor(t/10800000)*10800000);
  assert.equal(Date.parse(fields[10]),Math.floor(t/10800000)*10800000+10800000);
  assert.equal(Number(fields[11]),bins[Math.floor(i/180)]);assert.equal(fields[12],'def');
 }
 if(day.date==='2024-05-10')assert.deepEqual([rows[1255].bn,rows[1255].bf,rows[1255].bx],[38,0,384]);
 if(day.date==='2024-05-14')assert.equal(rows[1011].b,0.000856525789);
 for(const invalid of [{bf:4},{bf:255},{bn:0},{bn:255},{b:-9999},{b:0.201}])assert.equal(fluxAt({...rows[0],...invalid},'b'),null);
 assert.deepEqual(weatherSelection(weatherHref(day.date,0)),{date:day.date,minute:0});
}
assert.deepEqual(weatherSelection('#/research?view=space-weather&day=unknown&minute=-1'),{date:'2024-05-14',minute:1011});
assert.equal(weatherSelection(weatherHref('2024-05-10',1440)).minute,1260);
assert.deepEqual(dayKp({...gfz,status:gfz.status.map(()=>'now')},'2024-05-11'),Array(8).fill(null));
assert.throws(()=>readWeatherCsv('invalid','2024-05-14'));

const root=new URL('../',import.meta.url);
const read=rel=>JSON.parse(readFileSync(new URL(rel,root)));
const sources=read('research/intelligence-sources-v9.json'),report=read('research/source-access-v19.json');
assert.deepEqual(new Set(report.entries.map(e=>e.id)),new Set(sources.map(s=>s.id)));
for(const source of sources)assert.equal(report.entries.find(e=>e.id===source.id).url,source.url);
const terra=read('research/briefings.json').find(x=>x.id==='terra-data-transition');
assert.equal(terra.eventDate,undefined);assert.equal(terra.scheduled.date,'2026-12-01');
assert.ok(terra.scheduled.date<terra.verifiedOn);
assert.ok(terra.sourceIds.includes('nasa-cmr'));
assert.ok(terra.additionalSources.some(s=>s.url.includes('G4433983519-LANCEMODIS/1.umm_json')));
for(const [id,platform,count] of [['G3245037744-NSIDC_CPRD','MOD10A1',11011719],['G3334314410-NSIDC_CPRD','MYD10A1',8836742]]){
 const record=read('public/data/terra-snow/'+id+'.json');
 assert.ok(record.GranuleUR.startsWith(platform+'.A2024135.h25v05.061.'));
 assert.equal(record.DataGranule.ArchiveAndDistributionInformation[0].SizeInBytes,count);
 assert.equal(record.TemporalExtent.RangeDateTime.BeginningDateTime,'2024-05-14T00:00:00.000Z');
}
console.log('PASS: 4,320 XRS minutes and Kp joins, peak and sample quality, source access catalog and Terra/Aqua granule identities.');
