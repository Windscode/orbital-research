import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {bearingSelection,branches,crossings,opticalStats,runs} from '../src/ProjectBearingData.ts';

const dir=new URL('../public/data/project-bearing/',import.meta.url);
const read=name=>readFile(new URL(name,dir));
const data=JSON.parse(await read('histories.json')),optics=JSON.parse(await read('optical.json'));
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} vs ${b}`);
const up=rows=>crossings(rows,120,'pre_peak');
const down=rows=>crossings(rows,120,'post_peak');
const measured=data.curves.experiment;
assert.equal(measured.length,4695);
assert.equal(data.curves.abaqus.length,117);
near(up(measured)[0].x,6.272);
near(down(measured)[0].x,20.383);
assert.deepEqual(down(measured).map(hit=>hit.hi),[4162,4172,4177]);
assert.equal(up(measured)[0].lo,1328);
near(up(data.curves.abaqus)[0].x,7.0075641798465975);
near(down(data.curves.abaqus)[0].x,18.700449629476065);
assert.deepEqual(measured.find(r=>r[2]===127.8),[2544,12.293,127.8]);
for(const run of runs){
 const curve=data.curves[run],info=data.runs[run];
 assert.equal(curve.length,run.endsWith('coarse')?213:263);
 assert.equal(Math.max(...curve.map(p=>p[2])),info.peak_kN);
 near(up(curve)[0].x,info.pre_peak_travel_mm);near(down(curve)[0].x,info.post_peak_travel_mm);
 assert.equal(crossings(curve,130,'pre_peak').length,0);
 assert.equal(crossings(curve,110,'post_peak').length,0);
 for(const branch of branches){
  assert.equal(optics[branch].length,218);
  for(const face of [0,1]){
   const stats=opticalStats(optics[branch],run,face);
   assert.equal(stats.valid,branch==='pre_peak'?218:140);
   const key=face?'ccx_plus_z_strain_rms_error_percentage_points':'ccx_minus_z_strain_rms_error_percentage_points';
   near(stats.rms,info.optical_comparison[branch][key]);
  }
 }
}
assert.equal(optics.post_peak[73].observed,null);
assert.deepEqual(optics.post_peak[73].frame,[167,168]);
near(optics.pre_peak[73].observed*100,.785885343503756);
assert.deepEqual(bearingSelection(new URLSearchParams('gauge=0&face=xyz&run=none&load=-1')),{gauge:73,face:0,run:'a_coarse',load:120,branch:'pre_peak'});
assert.deepEqual(bearingSelection(new URLSearchParams('gauge=218&face=plus&run=b_fine&branch=post_peak&load=130')),{gauge:217,face:1,run:'b_fine',load:130,branch:'post_peak'});
for(const file of ['instrument','fixture','mesh'])assert.equal((await read(file+'.webp')).subarray(8,12).toString(),'WEBP');
console.log('PASS: ETH force histories, 4 CalculiX runs, 218 DIC spans on two surfaces, branch limits and missing observations.');
